import type {
  CaptureState,
  InspectedConnection,
  InspectedMessage,
  MessageToInspector,
} from "@vuu-ui/vuu-data-remote";
import {
  type Category,
  getCategory,
  getError,
  type MessageBody,
  summarise,
} from "./describeMessage";
import { plural } from "./format";
import { TrafficSeries } from "./TrafficSeries";
import { ViewportHistory } from "./ViewportHistory";

/** A captured message, with what other messages say about it. */
export type StoredMessage = InspectedMessage & {
  category: Category;
  error?: string;
  /** Counts up by one across every worker, see MessageStore.get. */
  key: number;
  /** On a request, how long its reply took and which message that was. */
  replyKey?: number;
  replyMs?: number;
  /** On a reply, the message it answers. */
  requestKey?: number;
  summary: string;
  viewportHistories: ViewportHistory[];
  workerId: number;
};

export type Reply = { category: Category; ms: number; time: number };

/** How many viewports have a colour of their own. */
export const COLOUR_COUNT = 5;

const MAX_MESSAGES = 100_000;
/** Messages are removed this many at a time, as removing costs the same. */
const TRIM_SIZE = 10_000;
const MAX_REPLIES = 10_000;
const MAX_CLOSED_VIEWPORTS = 50;
const NOTIFY_INTERVAL = 250;

const parseBody = (message: InspectedMessage): MessageBody | undefined => {
  if (message.text !== undefined) {
    try {
      return JSON.parse(message.text).body;
    } catch {
      // a login error is plain text
      return { type: message.type, msg: message.text };
    }
  }
};

type Worker = {
  connection?: InspectedConnection;
  lastMessageId: number;
  /** Keys of requests with no reply yet, by request id. */
  requests: Map<string, number>;
  viewports: Map<string, ViewportHistory>;
};

/**
 * What the inspector knows: the messages it was sent, newest last, the
 * viewports they are about, and traffic over time. Tells listeners about
 * changes a few times a second, however many messages arrive.
 */
export class MessageStore {
  capture: CaptureState = { level: "metrics" };
  readonly categoryCounts = new Map<Category, number>();
  connection?: InspectedConnection;
  /** Time the inspector has used in the worker since capture last changed. */
  cost = { messages: 0, ms: 0, since: Date.now() };
  readonly counts = new Map<string, number>();
  /** Messages the inspector was too far behind to be sent. */
  missed = 0;
  readonly messages: StoredMessage[] = [];
  reconnects = 0;
  readonly replies: Reply[] = [];
  readonly series = new TrafficSeries();
  /** When the inspector connected, or the last messages were cleared. */
  startedAt = Date.now();
  /** Messages that came without their text, for the same reason. */
  textDropped = 0;
  textSize = 0;
  /** Changes with every notification, for useSyncExternalStore. */
  version = 0;
  /** In the order they opened, closed ones included. */
  viewports: ViewportHistory[] = [];

  #firstKey = 0;
  #listeners = new Set<() => void>();
  #maxTextSize: number;
  #nextKey = 0;
  /** Key of the oldest message that may still have its text. */
  #oldestText = 0;
  #timer?: ReturnType<typeof setTimeout>;
  #workers = new Map<number, Worker>();

  constructor(maxTextSize = 64_000_000) {
    this.#maxTextSize = maxTextSize;
  }

  subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  getVersion = () => this.version;

  get(key: number): StoredMessage | undefined {
    return this.messages[key - this.#firstKey];
  }

  get maxTextSize() {
    return this.#maxTextSize;
  }

  set maxTextSize(maxTextSize: number) {
    this.#maxTextSize = maxTextSize;
    this.#trim();
    this.#changed();
  }

  /** Forgets the messages, but not the open viewports. */
  clearMessages() {
    this.messages.length = 0;
    this.counts.clear();
    this.categoryCounts.clear();
    this.#firstKey = this.#oldestText = this.#nextKey;
    this.textSize = this.missed = this.textDropped = 0;
    this.viewports = this.viewports.filter(({ closed }) => !closed);
    this.startedAt = Date.now();
    this.#changed();
  }

  /** Starts again, for a page that has loaded again. */
  reset() {
    this.clearMessages();
    this.viewports = [];
    this.replies.length = 0;
    this.connection = undefined;
    this.reconnects = 0;
    this.#workers.clear();
  }

  handleMessage(workerId: number, message: MessageToInspector) {
    switch (message.type) {
      case "hello": {
        const worker: Worker = {
          lastMessageId: 0,
          requests: new Map(),
          viewports: new Map(),
        };
        this.#workers.set(workerId, worker);
        if (this.messages.length === 0) this.startedAt = Date.now();
        this.#setCapture(message.capture);
        if (message.connection) {
          this.#setConnection(worker, message.connection);
        }
        for (const viewport of message.viewports) {
          const history = new ViewportHistory(
            viewport.id,
            viewport.table,
            Date.now(),
            viewport,
          );
          history.clientViewportId = viewport.clientViewportId;
          this.#addViewport(worker, history);
        }
        break;
      }
      case "capture":
        this.#setCapture(message.capture);
        break;
      case "connection": {
        const worker = this.#workers.get(workerId);
        if (worker) {
          this.#setConnection(worker, message.connection);
        }
        break;
      }
      case "messages": {
        const worker = this.#workers.get(workerId);
        if (worker) {
          this.cost.ms += message.cost;
          this.cost.messages += message.messages.length;
          for (const inspected of message.messages) {
            this.#add(workerId, worker, inspected);
          }
          this.#trim();
        }
        break;
      }
    }
    this.#changed();
  }

  #add(workerId: number, worker: Worker, inspected: InspectedMessage) {
    const { direction, id, requestId, size, textDropped, time, type } =
      inspected;
    this.missed += id - worker.lastMessageId - 1;
    worker.lastMessageId = id;
    if (textDropped) this.textDropped += 1;

    const isRows = type === "TABLE_ROW";
    const body = isRows ? undefined : parseBody(inspected);
    const key = this.#nextKey++;
    const message: StoredMessage = {
      ...inspected,
      category: getCategory(type),
      key,
      summary: body ? summarise(body) : "",
      viewportHistories: [],
      workerId,
    };

    if (direction === "in" && !isRows) {
      this.#matchRequest(worker, message, body);
    }
    // Vuu's messages that expect no reply have NA for a request id
    if (direction === "out" && requestId && requestId !== "NA") {
      worker.requests.set(requestId, key);
    }

    if (type === "CREATE_VP_SUCCESS" && body) {
      this.#openViewport(worker, message, body);
    }
    this.#findViewports(worker, message);
    if (isRows) {
      this.#applyRows(message);
    } else if (body && !message.error) {
      // a visual link changes the child, which is named first
      const [viewport] = message.viewportHistories;
      const summary = viewport?.apply(body, message);
      if (summary) message.summary = summary;
    }

    this.messages.push(message);
    this.textSize += message.text?.length ?? 0;
    const { category } = message;
    this.counts.set(type, (this.counts.get(type) ?? 0) + 1);
    this.categoryCounts.set(
      category,
      (this.categoryCounts.get(category) ?? 0) + 1,
    );
    const rows =
      message.viewports?.reduce((sum, { rows = 0 }) => sum + rows, 0) ?? 0;
    this.series.add(time, { messages: 1, rows, size });
    message.viewportHistories.forEach((viewport, i) => {
      const viewportRows = message.viewports?.[i]?.rows ?? 0;
      viewport.messageCount += 1;
      if (isRows) viewport.rowMessageCount += 1;
      viewport.series.add(time, {
        messages: 1,
        rows: viewportRows,
        // a message for several viewports is shared out by its rows
        size: rows > 0 ? (size * viewportRows) / rows : size,
      });
    });
  }

  /** Links a reply to its request, when it is one. */
  #matchRequest(worker: Worker, message: StoredMessage, body?: MessageBody) {
    const { requestId, time } = message;
    const error = body && getError(body);
    const requestKey =
      requestId === undefined ? undefined : worker.requests.get(requestId);
    const request = requestKey === undefined ? undefined : this.get(requestKey);
    if (error) {
      message.error = error;
      message.category = "Errors";
    }
    if (requestId === undefined || !request) return;
    worker.requests.delete(requestId);
    message.requestKey = request.key;
    request.replyKey = message.key;
    request.replyMs = time - request.time;
    this.replies.push({
      category: request.category,
      ms: request.replyMs,
      time,
    });
    if (message.viewports === undefined) {
      message.viewports = request.viewports;
    }
    if (error) {
      request.error = error;
      for (const viewport of request.viewportHistories) {
        viewport.refuse(request.key, error);
      }
    }
  }

  #openViewport(worker: Worker, message: StoredMessage, body: MessageBody) {
    const request =
      message.requestKey === undefined
        ? undefined
        : this.get(message.requestKey);
    const { key, time, type } = request ?? message;
    const { table, viewPortId } = body as unknown as {
      table: string;
      viewPortId: string;
    };
    const viewport = new ViewportHistory(viewPortId, table, time, body, {
      key,
      time,
      type,
    });
    // ServerProxy uses its client viewport id as the request id
    viewport.clientViewportId = message.requestId;
    this.#addViewport(worker, viewport);
    if (request) {
      request.viewports = [{ id: viewPortId }];
      request.viewportHistories = [viewport];
    }
  }

  #addViewport(worker: Worker, viewport: ViewportHistory) {
    const open = this.viewports.filter(({ closed }) => !closed);
    for (let colour = 0; colour < COLOUR_COUNT; colour++) {
      if (!open.some((other) => other.colour === colour)) {
        viewport.colour = colour;
        break;
      }
    }
    worker.viewports.set(viewport.id, viewport);
    this.viewports.push(viewport);
    const excess =
      this.viewports.length - open.length - 1 - MAX_CLOSED_VIEWPORTS;
    if (excess > 0) {
      const oldest = this.viewports
        .filter(({ closed }) => closed)
        .slice(0, excess);
      this.viewports = this.viewports.filter((v) => !oldest.includes(v));
    }
  }

  #findViewports(worker: Worker, message: StoredMessage) {
    const { viewports = [] } = message;
    // a viewport that is not known, because of a missed message, is left out
    const known = viewports.filter(({ id }) => worker.viewports.has(id));
    if (known.length > 0) {
      message.viewports = known;
      message.viewportHistories = known.map(
        ({ id }) => worker.viewports.get(id) as ViewportHistory,
      );
    }
  }

  #applyRows(message: StoredMessage) {
    const { viewports = [] } = message;
    let rowTotal = 0;
    viewports.forEach(({ rowCount, rows = 0 }, i) => {
      rowTotal += rows;
      if (rowCount !== undefined) {
        message.viewportHistories[i]?.setRowCount(rowCount, message);
      }
    });
    message.summary =
      rowTotal === 0
        ? `Size only: ${plural(viewports[0]?.rowCount ?? 0, "row")}`
        : plural(rowTotal, "row");
  }

  #setCapture(capture: CaptureState) {
    this.capture = capture;
    this.cost = { messages: 0, ms: 0, since: Date.now() };
  }

  #setConnection(worker: Worker, connection: InspectedConnection) {
    const { status, time } = connection;
    if (status === "reconnected") this.reconnects += 1;
    if (status === "disconnected" || status === "closed") {
      for (const viewport of worker.viewports.values()) {
        viewport.disconnect(time);
      }
      worker.viewports.clear();
      worker.requests.clear();
    }
    worker.connection = connection;
    this.connection = connection;
  }

  #trim() {
    while (
      this.textSize > this.#maxTextSize &&
      this.#oldestText < this.#nextKey
    ) {
      const message = this.get(this.#oldestText++);
      if (message?.text !== undefined) {
        this.textSize -= message.text.length;
        message.text = undefined;
      }
    }
    if (this.messages.length > MAX_MESSAGES) {
      for (const { text } of this.messages.splice(0, TRIM_SIZE)) {
        this.textSize -= text?.length ?? 0;
      }
      this.#firstKey += TRIM_SIZE;
      this.#oldestText = Math.max(this.#oldestText, this.#firstKey);
    }
    if (this.replies.length > MAX_REPLIES) {
      this.replies.splice(0, MAX_REPLIES / 10);
    }
  }

  #changed() {
    this.#timer ??= setTimeout(() => {
      this.#timer = undefined;
      this.version += 1;
      for (const listener of this.#listeners) listener();
    }, NOTIFY_INTERVAL);
  }
}
