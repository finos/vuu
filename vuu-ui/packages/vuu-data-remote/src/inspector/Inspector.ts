import type {
  VuuClientMessage,
  VuuServerMessage,
} from "@vuu-ui/vuu-protocol-types";
import type { ConnectionInspector } from "../inspector-hook";
import type { ConnectionStatus } from "../WebSocketConnection";
import {
  type CaptureState,
  INSPECTOR_VERSION,
  type InspectedConnection,
  type InspectedMessage,
  type InspectedViewport,
  type MessageFromInspector,
  type MessageToInspector,
  type MessageViewport,
} from "./inspector-messages";

const FLUSH_INTERVAL = 100;
const DEFAULT_FULL_CAPTURE_DURATION = 10 * 60 * 1000;
/**
 * How far the inspector can fall behind, in characters sent and not yet
 * confirmed. Past the first limit message texts are dropped, past the second
 * whole messages are.
 */
const MAX_BACKLOG_WITH_TEXT = 8_000_000;
const MAX_BACKLOG = 16_000_000;
/** What a message counts towards the backlog, on top of its text. */
const MESSAGE_OVERHEAD = 200;

const now = () => performance.timeOrigin + performance.now();

const textWithoutSecrets = (text: string, message: VuuClientMessage) => {
  const { body } = message;
  switch (body.type) {
    case "LOGIN":
      return JSON.stringify({
        ...message,
        body: { ...body, token: "[redacted]" },
      });
    case "AUTH":
      return JSON.stringify({
        ...message,
        body: { ...body, password: "[redacted]" },
      });
    default:
      return text;
  }
};

/** The viewport ids a message names, whichever of their names it uses. */
const getViewports = (
  body: VuuClientMessage["body"] | VuuServerMessage["body"],
): InspectedMessage["viewports"] => {
  if (body.type === "TABLE_ROW") {
    const viewports = new Map<string, MessageViewport>();
    for (const { updateType, viewPortId: id, vpSize } of body.rows) {
      const rows = updateType === "SIZE" ? 0 : 1;
      const viewport = viewports.get(id);
      if (viewport) {
        viewport.rows = (viewport.rows ?? 0) + rows;
        viewport.rowCount = vpSize;
      } else {
        viewports.set(id, { id, rows, rowCount: vpSize });
      }
    }
    return Array.from(viewports.values());
  }
  const { childVpId, context, parentVpId, viewPortId, vpId } = body as {
    childVpId?: string;
    context?: { viewPortId?: string };
    parentVpId?: string;
    viewPortId?: string;
    vpId?: string;
  };
  const ids = [
    viewPortId ?? vpId ?? context?.viewPortId,
    childVpId,
    parentVpId,
  ].filter((id) => id !== undefined);
  return ids.length > 0 ? ids.map((id) => ({ id })) : undefined;
};

/** One connected inspector: what to capture for it and what it is owed. */
class InspectorSession {
  #backlog = 0;
  #batch = 0;
  #batchSizes = new Map<number, number>();
  #capture: CaptureState = { level: "metrics" };
  #cost = 0;
  #messages: InspectedMessage[] = [];
  #messagesSize = 0;
  #nextId = 1;
  #port: MessagePort;
  #tableOf: (viewportId: string) => string | undefined;
  #timer: ReturnType<typeof setInterval>;

  constructor(
    port: MessagePort,
    onClose: () => void,
    connection: InspectedConnection | undefined,
    viewports: InspectedViewport[],
    tableOf: (viewportId: string) => string | undefined,
  ) {
    this.#port = port;
    this.#tableOf = tableOf;
    port.onmessage = ({ data }: MessageEvent<MessageFromInspector>) =>
      this.#handleMessage(data);
    port.addEventListener("close", onClose);
    this.post({
      type: "hello",
      capture: this.#capture,
      connection,
      version: INSPECTOR_VERSION,
      viewports,
    });
    this.#timer = setInterval(this.#flush, FLUSH_INTERVAL);
  }

  close() {
    clearInterval(this.#timer);
    this.#port.close();
  }

  post(message: MessageToInspector) {
    this.#port.postMessage(message);
  }

  get active() {
    return this.#capture.level !== "off";
  }

  addCost(ms: number) {
    this.#cost += ms;
  }

  add(description: Omit<InspectedMessage, "id">, text: string) {
    const message: InspectedMessage = { id: this.#nextId++, ...description };
    const backlog = this.#backlog + this.#messagesSize;
    if (backlog > MAX_BACKLOG) {
      return;
    }
    if (this.#wantsText(message)) {
      if (backlog > MAX_BACKLOG_WITH_TEXT) {
        message.textDropped = true;
      } else {
        message.text = text;
        this.#messagesSize += text.length;
      }
    }
    this.#messagesSize += MESSAGE_OVERHEAD;
    this.#messages.push(message);
  }

  #wantsText({ type, viewports }: InspectedMessage) {
    if (type !== "TABLE_ROW") {
      return true;
    }
    const { level, tables, viewports: selected } = this.#capture;
    if (level !== "full") return false;
    if (tables === undefined && selected === undefined) return true;
    return (
      viewports?.some(({ id }) => {
        const table = this.#tableOf(id);
        return (
          selected?.includes(id) === true ||
          (table !== undefined && tables?.includes(table) === true)
        );
      }) === true
    );
  }

  #handleMessage(message: MessageFromInspector) {
    if (message.type === "received") {
      this.#backlog -= this.#batchSizes.get(message.batch) ?? 0;
      this.#batchSizes.delete(message.batch);
    } else if (message.type === "capture") {
      const {
        duration = DEFAULT_FULL_CAPTURE_DURATION,
        level,
        tables,
        viewports,
      } = message;
      this.#setCapture(
        level === "full"
          ? { level, tables, until: now() + duration, viewports }
          : { level },
      );
    }
  }

  #setCapture(capture: CaptureState) {
    this.#capture = capture;
    this.post({ type: "capture", capture });
  }

  #flush = () => {
    const start = performance.now();
    const { until } = this.#capture;
    if (until !== undefined && now() >= until) {
      this.#setCapture({ level: "metrics" });
    }
    if (this.#messages.length > 0) {
      const batch = ++this.#batch;
      this.#batchSizes.set(batch, this.#messagesSize);
      this.#backlog += this.#messagesSize;
      this.post({
        type: "messages",
        batch,
        cost: this.#cost,
        messages: this.#messages,
      });
      this.#messages = [];
      this.#messagesSize = 0;
      // the post is counted in the next batch
      this.#cost = performance.now() - start;
    }
  };
}

/**
 * Copies the messages on Vuu's WebSocket to a connected inspector. Runs in
 * the worker, next to the WebSocketConnection that reports to it.
 *
 * It never holds up the connection: an error here disconnects the inspector
 * and an inspector that falls behind misses messages.
 */
export class Inspector implements ConnectionInspector {
  #connection?: InspectedConnection;
  #session?: InspectorSession;
  /** Kept up to date with no inspector connected, for the one that connects. */
  #viewports = new Map<string, InspectedViewport>();

  /** Starts a session on the port, in place of any current one. */
  connect(port: MessagePort) {
    this.#session?.close();
    const session = new InspectorSession(
      port,
      () => {
        if (this.#session === session) {
          this.#disconnect();
        }
      },
      this.#connection,
      Array.from(this.#viewports.values()),
      (viewportId) => this.#viewports.get(viewportId)?.table,
    );
    this.#session = session;
  }

  connectionStatus = (url: string, status: ConnectionStatus) => {
    this.#connection = { status, time: now(), url };
    if (status === "disconnected" || status === "closed") {
      this.#viewports.clear();
    }
    this.#session?.post({ type: "connection", connection: this.#connection });
  };

  received = (text: string, message?: VuuServerMessage) => {
    this.#guard(() => {
      if (message) {
        this.#updateViewports(message);
      }
      if (!this.#session?.active) {
        return;
      }
      this.#session.add(
        {
          direction: "in",
          requestId: message?.requestId,
          size: text.length,
          time: now(),
          type: message?.body.type ?? "LOGIN_REJECTED",
          viewports: message && getViewports(message.body),
        },
        text,
      );
    });
  };

  sent = (text: string, message: VuuClientMessage) => {
    this.#guard(() => {
      if (!this.#session?.active) {
        return;
      }
      this.#session.add(
        {
          direction: "out",
          requestId: message.requestId,
          size: text.length,
          time: now(),
          type: message.body.type,
          viewports: getViewports(message.body),
        },
        textWithoutSecrets(text, message),
      );
    });
  };

  #disconnect() {
    this.#session?.close();
    this.#session = undefined;
  }

  #guard(inspect: () => void) {
    try {
      const start = performance.now();
      inspect();
      this.#session?.addCost(performance.now() - start);
    } catch (err) {
      console.warn("[Inspector] disconnected because of an error", err);
      this.#disconnect();
    }
  }

  #updateViewports({ body, requestId }: VuuServerMessage) {
    switch (body.type) {
      case "CREATE_VP_SUCCESS": {
        const { columns, filterSpec, groupBy, range, sort, table } = body;
        this.#viewports.set(body.viewPortId, {
          // ServerProxy uses its client viewport id as the request id
          clientViewportId: requestId,
          columns,
          enabled: true,
          filterSpec,
          groupBy,
          id: body.viewPortId,
          range,
          sort,
          table,
        });
        break;
      }
      case "CHANGE_VP_SUCCESS": {
        const { columns, filterSpec, groupBy, sort } = body;
        this.#updateViewport(body.viewPortId, {
          columns,
          filterSpec,
          groupBy,
          sort,
        });
        break;
      }
      case "CHANGE_VP_RANGE_SUCCESS":
        this.#updateViewport(body.viewPortId, {
          range: { from: body.from, to: body.to },
        });
        break;
      case "DISABLE_VP_SUCCESS":
        this.#updateViewport(body.viewPortId, { enabled: false });
        break;
      case "ENABLE_VP_SUCCESS":
        this.#updateViewport(body.viewPortId, { enabled: true });
        break;
      case "REMOVE_VP_SUCCESS":
        this.#viewports.delete(body.viewPortId);
        break;
    }
  }

  #updateViewport(id: string, changes: Partial<InspectedViewport>) {
    const viewport = this.#viewports.get(id);
    if (viewport) {
      this.#viewports.set(id, { ...viewport, ...changes });
    }
  }
}
