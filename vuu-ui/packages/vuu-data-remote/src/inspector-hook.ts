/**
 * Where an inspector, such as the Vuu Explorer's message log, attaches to the
 * Vuu worker to see the messages on its WebSocket: in development builds, and
 * in any build that imports "@vuu-ui/vuu-data-remote/inspector".
 *
 * 1. The page posts InspectorAvailable to its own window for each worker.
 * 2. The inspector posts InspectorConnect to the window, when it sees that
 *    message or when it opens later.
 * 3. The page posts InspectorPort for each worker, with a port that is
 *    connected straight to that worker. Everything after this goes over the
 *    port and does not touch the page's main thread.
 */
import type {
  VuuClientMessage,
  VuuServerMessage,
} from "@vuu-ui/vuu-protocol-types";
import type { ConnectionStatus } from "./WebSocketConnection";

export type InspectorAvailable = {
  type: "vuu-inspector-available";
  workerId: number;
};

export type InspectorConnect = {
  type: "vuu-inspector-connect";
  /** The worker to connect to, every worker when undefined. */
  workerId?: number;
};

export type InspectorPort = { type: "vuu-inspector-port"; workerId: number };

/** Page to worker, handled by the inspector script and not seen by Vuu. */
export type InspectorConnectWorker = {
  type: "vuu-inspector-connect-worker";
  port: MessagePort;
};

/** What WebSocketConnection reports to the inspector, when there is one. */
export interface ConnectionInspector {
  connectionStatus: (url: string, status: ConnectionStatus) => void;
  /** message is undefined when the text is a login error, which is not JSON. */
  received: (text: string, message?: VuuServerMessage) => void;
  sent: (text: string, message: VuuClientMessage) => void;
}

let nextWorkerId = 1;
let enabledInspector: string | undefined;

/** Adds the inspector to the Vuu workers started from now on, in any build. */
export const enableInspector = (inspectorSourceCode: string) => {
  enabledInspector = inspectorSourceCode;
};

export const getEnabledInspector = () => enabledInspector;

/**
 * Lets an inspector in the page connect to the worker. Returns a function
 * that stops offering the worker.
 */
export const offerWorkerToInspector = (worker: Worker) => {
  const workerId = nextWorkerId++;

  const connect = (evt: MessageEvent) => {
    const { data } = evt;
    // only from this page: an inspector is the page itself, or an extension
    // content script, which posts as the page
    if (
      evt.origin === window.location.origin &&
      evt.source === window &&
      data?.type === "vuu-inspector-connect" &&
      (data.workerId === undefined || data.workerId === workerId)
    ) {
      const { port1, port2 } = new MessageChannel();
      worker.postMessage(
        {
          type: "vuu-inspector-connect-worker",
          port: port1,
        } satisfies InspectorConnectWorker,
        [port1],
      );
      window.postMessage(
        { type: "vuu-inspector-port", workerId } satisfies InspectorPort,
        "/",
        [port2],
      );
    }
  };

  window.addEventListener("message", connect);
  window.postMessage(
    { type: "vuu-inspector-available", workerId } satisfies InspectorAvailable,
    "/",
  );

  return () => window.removeEventListener("message", connect);
};
