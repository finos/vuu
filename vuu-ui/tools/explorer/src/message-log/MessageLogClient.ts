import {
  INSPECTOR_VERSION,
  type InspectorAvailable,
  type InspectorConnect,
  type InspectorPort,
  type MessageFromInspector,
  type MessageToInspector,
} from "@vuu-ui/vuu-data-remote";
import { MessageStore } from "./model/MessageStore";

/** Row values, once turned on for a table, are kept until turned off. */
const ROW_VALUES_DURATION = 7 * 24 * 60 * 60 * 1000;

/** The tables Row values is on for, kept in the browser. */
const ROW_VALUES_KEY = "vuu-explorer:row-values";

const loadRowValueTables = (): string[] => {
  try {
    const tables = JSON.parse(localStorage.getItem(ROW_VALUES_KEY) ?? "[]");
    return Array.isArray(tables)
      ? tables.filter((table) => typeof table === "string")
      : [];
  } catch {
    return [];
  }
};

/**
 * Connects to the Vuu workers in this page, through the vuu-data-remote
 * inspector hook, and puts the messages they report into the store. It is
 * started before the app connects, so the log has every message from then on.
 */
export class MessageLogClient {
  readonly store: MessageStore;
  /** False when the worker speaks a version of the protocol this does not. */
  compatible = true;

  #ports = new Map<number, MessagePort>();
  /** Workers asked for a port, so each is asked once. */
  #requested = new Set<number>();
  /**
   * When keeping row values began, by table name. Tables kept from an
   * earlier session begin when this client was made.
   */
  #rowValueTables = new Map<string, number>();
  #started = false;

  constructor(store = new MessageStore()) {
    this.store = store;
    const now = Date.now();
    for (const table of loadRowValueTables()) {
      this.#rowValueTables.set(table, now);
    }
  }

  start() {
    if (this.#started) return;
    this.#started = true;
    window.addEventListener("message", this.#handleWindowMessage);
    // for workers started before the client, which have offered themselves
    // already; a worker that starts later says so and is asked then
    this.#post({ type: "vuu-inspector-connect" });
  }

  stop() {
    window.removeEventListener("message", this.#handleWindowMessage);
    for (const port of this.#ports.values()) port.close();
    this.#ports.clear();
    this.#requested.clear();
    this.#started = false;
  }

  /**
   * When keeping the row values of a table began, or undefined when they are
   * not kept. The table is named as the server names it in CREATE_VP_SUCCESS.
   */
  rowValuesSince(table: string) {
    return this.#rowValueTables.get(table);
  }

  /**
   * Keeps, or stops keeping, the row values of a table, from now on and in
   * later sessions. The worker keeps them from the first rows of each of the
   * table's viewports.
   */
  setRowValues(table: string, on: boolean) {
    if (on) {
      if (!this.#rowValueTables.has(table)) {
        this.#rowValueTables.set(table, Date.now());
      }
    } else {
      this.#rowValueTables.delete(table);
    }
    try {
      localStorage.setItem(
        ROW_VALUES_KEY,
        JSON.stringify(Array.from(this.#rowValueTables.keys())),
      );
    } catch {
      // not kept for later sessions
    }
    for (const port of this.#ports.values()) this.#sendCapture(port);
  }

  #post(message: InspectorConnect) {
    window.postMessage(message, "/");
  }

  #handleWindowMessage = (
    evt: MessageEvent<InspectorAvailable | InspectorPort | { type?: string }>,
  ) => {
    const { data, ports } = evt;
    // only from this page
    if (evt.origin === window.location.origin && evt.source === window) {
      if (data?.type === "vuu-inspector-available") {
        const { workerId } = data as InspectorAvailable;
        if (!this.#requested.has(workerId)) {
          this.#requested.add(workerId);
          this.#post({ type: "vuu-inspector-connect", workerId });
        }
      } else if (data?.type === "vuu-inspector-port" && ports[0]) {
        const { workerId } = data as InspectorPort;
        this.#requested.add(workerId);
        this.#connect(workerId, ports[0]);
      }
    }
  };

  /** A worker keeps one session, for the port it gave last. */
  #connect(workerId: number, port: MessagePort) {
    this.#ports.get(workerId)?.close();
    this.#ports.set(workerId, port);
    port.onmessage = ({ data }: MessageEvent<MessageToInspector>) => {
      if (data.type === "hello") {
        this.compatible = data.version === INSPECTOR_VERSION;
        if (!this.compatible) {
          console.warn(
            `[MessageLog] the Vuu worker speaks version ${data.version}, the message log ${INSPECTOR_VERSION}`,
          );
          port.close();
          this.#ports.delete(workerId);
          return;
        }
        this.store.handleMessage(workerId, data);
        if (this.#rowValueTables.size > 0) this.#sendCapture(port);
      } else {
        this.store.handleMessage(workerId, data);
        if (data.type === "messages") {
          this.#send(port, { type: "received", batch: data.batch });
        }
      }
    };
  }

  #send(port: MessagePort, message: MessageFromInspector) {
    port.postMessage(message);
  }

  #sendCapture(port: MessagePort) {
    const tables = Array.from(this.#rowValueTables.keys());
    this.#send(
      port,
      tables.length > 0
        ? {
            type: "capture",
            duration: ROW_VALUES_DURATION,
            level: "full",
            tables,
          }
        : { type: "capture", level: "metrics" },
    );
  }
}

/** The Explorer's one client, started in main.tsx. */
export const messageLog = new MessageLogClient();
