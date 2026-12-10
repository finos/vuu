import type {
  ConnectOptions,
  DataSourceCallbackMessage,
  ServerAPI,
  ServerProxySubscribeMessage,
  TableSchema,
  VuuUIMessageIn,
} from "@vuu-ui/vuu-data-types";
import type {
  SelectRequest,
  SelectResponse,
  VuuCreateVisualLink,
  VuuRemoveVisualLink,
  VuuRpcMenuRequest,
  VuuRpcServiceRequest,
  VuuTableList,
  VuuTableListRequest,
  VuuTableMetaRequest,
  ShowNotificationAction,
} from "@vuu-ui/vuu-protocol-types";
import {
  DeferredPromise,
  EventEmitter,
  hasRpcResponseNotification,
  isConnectionQualityMetrics,
  isRequestResponse,
  isTableSchemaMessage,
  messageHasResult,
  uuid,
} from "@vuu-ui/vuu-utils";
import {
  type ConnectionStatus,
  type WebSocketConnectionEvents,
  isWebSocketConnectionStatus,
} from "./WebSocketConnection";
import { DedicatedWorker } from "./DedicatedWorker";
import { shouldMessageBeRoutedToDataSource } from "./data-source";

import type { ConnectionQualityMetrics } from "@vuu-ui/vuu-data-types";

export type PostMessageToClientCallback = (
  msg: DataSourceCallbackMessage,
) => void;

export type ConnectionEvents = WebSocketConnectionEvents & {
  "connection-metrics": (message: ConnectionQualityMetrics) => void;
  /**
   * A notification the server attached to an RPC response. The caller gets
   * only the response's result, so the notification is emitted here.
   */
  "server-notification": (action: ShowNotificationAction) => void;
};

type RegisteredViewport = {
  postMessageToClientDataSource: PostMessageToClientCallback;
  request: ServerProxySubscribeMessage;
  status: "subscribing";
};

class ConnectionManager extends EventEmitter<ConnectionEvents> {
  static #instance: ConnectionManager;
  #connectionStatus: ConnectionStatus = "closed";
  #deferredServerAPI = new DeferredPromise<ServerAPI>();
  #pendingRequests = new Map();
  #viewports = new Map<string, RegisteredViewport>();
  #dedicatedWorker: DedicatedWorker | undefined;

  private constructor() {
    super();
  }

  /**
   * The worker is created on first use, so importing this module (e.g. in
   * tests, or on a page that never connects) doesn't start one.
   */
  get #worker() {
    this.#dedicatedWorker ??= new DedicatedWorker(this.handleMessageFromWorker);
    return this.#dedicatedWorker;
  }

  public static get instance(): ConnectionManager {
    if (!ConnectionManager.#instance) {
      ConnectionManager.#instance = new ConnectionManager();
    }
    return ConnectionManager.#instance;
  }

  get connectionStatus() {
    return this.#connectionStatus;
  }

  get connected() {
    return (
      this.#connectionStatus === "connected" ||
      this.#connectionStatus === "reconnected"
    );
  }

  /**
   * Open a connection to the VuuServer. This method opens the websocket connection
   * and logs in. It can be called from whichever client code has access to the auth
   * token (eg. the login page, or just a hardcoded login script in a sample).
   * This will unblock any DataSources which may have already tried to subscribe to data,
   * but lacked access to the auth token.
   *
   * @param serverUrl
   * @param token
   */
  async connect(options: ConnectOptions, throwOnRejected = false) {
    try {
      const result = await this.#worker.connect(options);
      if (result === "connected") {
        this.#deferredServerAPI.resolve(this.connectedServerAPI);
      }
      return result;
    } catch (err: unknown) {
      if (throwOnRejected) {
        throw err;
      } else {
        return "connection-failed";
      }
    }
  }

  disableActiveSubscriptions() {
    console.log("[ConnectionManager] disableActiveSubscriptions");
    this.#worker.send({ type: "disable-all-active" });
  }

  enableActiveSubscriptions() {
    console.log("[ConnectionManager] enableActiveSubscriptions");
    this.#worker.send({ type: "enable-all-active" });
  }

  private handleMessageFromWorker = (
    message: VuuUIMessageIn | DataSourceCallbackMessage | ConnectionStatus,
  ) => {
    if (shouldMessageBeRoutedToDataSource(message)) {
      const viewport = this.#viewports.get(message.clientViewportId);
      if (viewport) {
        viewport.postMessageToClientDataSource(message);
      } else if (message.type !== "viewport-clear") {
        // Not viewport-clear: the worker sends it after disconnect too, for
        // viewports already forgotten.
        console.error(
          `[ConnectionManager] ${message.type} message received, viewport not found`,
        );
      }
    } else if (isWebSocketConnectionStatus(message)) {
      this.#connectionStatus = message;
      this.emit("connection-status", message);
    } else if (isConnectionQualityMetrics(message)) {
      this.emit("connection-metrics", message);
    } else if (isRequestResponse(message)) {
      if (hasRpcResponseNotification(message)) {
        this.emit("server-notification", message.action);
      }
      const { requestId } = message;
      if (this.#pendingRequests.has(requestId)) {
        const { resolve } = this.#pendingRequests.get(requestId);
        this.#pendingRequests.delete(requestId);
        const { requestId: _, ...messageWithoutRequestId } = message;

        if (messageHasResult(message)) {
          resolve(message.result);
        } else if (isTableSchemaMessage(message)) {
          resolve(message.tableSchema);
        } else {
          resolve(messageWithoutRequestId);
        }
      } else {
        console.warn(
          "%cConnectionManager Unexpected message from the worker",
          "color:red;font-weight:bold;",
        );
      }
    }
  };

  get serverAPI() {
    return this.#deferredServerAPI.promise;
  }

  private connectedServerAPI: ServerAPI = {
    subscribe: (message, callback) => {
      if (this.#viewports.get(message.viewport)) {
        throw Error(
          "ConnectionManager attempting to subscribe with an existing viewport id",
        );
      }
      // TODO we never use this status
      this.#viewports.set(message.viewport, {
        status: "subscribing",
        request: message,
        postMessageToClientDataSource: callback,
      });
      this.#worker.send({ type: "subscribe", ...message });
    },

    unsubscribe: (viewport) => {
      this.#worker.send({ type: "unsubscribe", viewport });
    },

    send: (message) => {
      this.#worker.send(message);
    },

    destroy: (viewportId?: string) => {
      if (viewportId && this.#viewports.has(viewportId)) {
        this.#viewports.delete(viewportId);
      }
    },

    rpcCall: async <T = unknown>(
      message:
        | VuuRpcServiceRequest
        | VuuRpcMenuRequest
        | VuuCreateVisualLink
        | VuuRemoveVisualLink,
    ) => this.asyncRequest<T>(message),

    select: async (selectRequest: SelectRequest) =>
      this.asyncRequest<SelectResponse>(selectRequest),

    getTableList: async () =>
      this.asyncRequest<VuuTableList>({ type: "GET_TABLE_LIST" }),

    getTableSchema: async (table) =>
      this.asyncRequest<TableSchema>({
        type: "GET_TABLE_META",
        table,
      }),
  };

  private asyncRequest = <T = unknown>(
    msg:
      | VuuRpcServiceRequest
      | VuuRpcMenuRequest
      | VuuTableListRequest
      | VuuTableMetaRequest
      | VuuCreateVisualLink
      | VuuRemoveVisualLink
      | SelectRequest,
  ): Promise<T> => {
    const requestId = uuid();
    this.#worker.send({
      requestId,
      ...msg,
    });
    return new Promise((resolve, reject) => {
      this.#pendingRequests.set(requestId, { resolve, reject });
    });
  };

  /**
   * Closes the connection to the Vuu server and forgets its viewports and
   * pending requests, which are rejected. connect can then open a
   * connection to any server, the same or another.
   */
  async disconnect() {
    try {
      this.#worker.send({ type: "disconnect" });
      this.#deferredServerAPI = new DeferredPromise<ServerAPI>();
      this.#viewports.clear();
      for (const { reject } of this.#pendingRequests.values()) {
        reject(Error("Disconnected from the Vuu server"));
      }
      this.#pendingRequests.clear();
      return "disconnected";
    } catch (err: unknown) {
      return "rejected";
    }
  }

  destroy() {
    this.#dedicatedWorker?.terminate();
    this.#dedicatedWorker = undefined;
  }
}

export default ConnectionManager.instance;
