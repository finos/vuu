import type {
  ConnectOptions,
  DataSourceCallbackMessage,
  ServerAPI,
  ServerProxySubscribeMessage,
  TableSchema,
  VuuUIMessageIn,
  PostMessageToClientCallback,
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
  VuuLoginSuccessResponse,
} from "@vuu-ui/vuu-protocol-types";
import {
  DeferredPromise,
  EventEmitter,
  isConnectionQualityMetrics,
  hasRpcResponseNotification,
  isRequestResponse,
  isTableSchemaMessage,
  messageHasResult,
  uuid,
} from "@vuu-ui/vuu-utils";
import type { ConnectionQualityMetrics } from "@vuu-ui/vuu-data-types";
import type {
  ConnectionStatus,
  WebSocketConnectionEvents,
} from "./WebSocketConnection";
import { isWebSocketConnectionStatus } from "./WebSocketConnection";
import { DedicatedWorker } from "./DedicatedWorker";
import { shouldMessageBeRoutedToDataSource } from "./data-source";

/**
 * The connection used by the methods that take no connection id, e.g.
 * `connect` and `serverAPI`, and by a VuuDataSource created without one.
 */
export const DEFAULT_CONNECTION_ID = "default";

export type { PostMessageToClientCallback };

export type ConnectionEvents = WebSocketConnectionEvents & {
  "connection-metrics": (message: ConnectionQualityMetrics) => void;
  /**
   * A notification the server attached to an RPC response, on any
   * connection. The caller gets only the response's result, so the
   * notification is emitted here.
   */
  "server-notification": (action: ShowNotificationAction) => void;
};
export type ConnectionStatusListener = (status: ConnectionStatus) => void;

export interface ConnectionStatusSource {
  readonly connected: boolean;
  on(event: "connection-status", listener: ConnectionStatusListener): void;
  removeListener(
    event: "connection-status",
    listener: ConnectionStatusListener,
  ): void;
}
export type VuuConnectionResult =
  | {
      loginResponse: VuuLoginSuccessResponse & { sessionId: string };
      status: "connected" | "reconnected";
    }
  | { status: "rejected" };

/**
 * How many recently closed viewport ids are remembered, so that messages
 * already in flight for them can be dropped silently.
 */
const MAX_CLOSED_VIEWPORTS = 500;

type RegisteredViewport = {
  postMessageToClientDataSource: PostMessageToClientCallback;
  request: ServerProxySubscribeMessage;
  status: "subscribing";
};

/**
 * Owns the worker, request state, and viewport subscriptions for one VUU server
 * connection. `ConnectionManager` creates one channel per connection ID and
 * delegates connection-scoped operations to it; consumers do not instantiate or
 * access channels directly.
 *
 * A channel exposes its `ServerAPI` only after the worker connects, routes
 * worker responses back to the originating request or viewport, and is
 * terminated when the manager is destroyed.
 */
class ConnectionChannel {
  #connectionStatus: ConnectionStatus = "closed";
  #deferredServerAPI = new DeferredPromise<ServerAPI>();
  #pendingRequests = new Map<
    string,
    { resolve: (value: unknown) => void; reject: (reason: Error) => void }
  >();
  #viewports = new Map<string, RegisteredViewport>();
  /** Ids of viewports which have been unsubscribed, oldest first. */
  #closedViewports = new Set<string>();
  #dedicatedWorker: DedicatedWorker | undefined;
  readonly #serverAPI: ServerAPI;

  constructor(
    private readonly onConnectionStatus: (status: ConnectionStatus) => void,
    private readonly onConnectionMetrics: (
      message: ConnectionQualityMetrics,
    ) => void,
    private readonly onServerNotification: (
      action: ShowNotificationAction,
    ) => void,
  ) {
    this.#serverAPI = {
      subscribe: (message, callback) => {
        if (this.#viewports.get(message.viewport)) {
          throw Error(
            "ConnectionManager attempting to subscribe with an existing viewport id",
          );
        }
        this.#closedViewports.delete(message.viewport);
        this.#viewports.set(message.viewport, {
          status: "subscribing",
          request: message,
          postMessageToClientDataSource: callback,
        });
        this.#worker.send({ type: "subscribe", ...message });
      },

      unsubscribe: (viewport) => {
        this.#markClosed(viewport);
        this.#worker.send({ type: "unsubscribe", viewport });
      },

      send: (message) => {
        this.#worker.send(message);
      },

      destroy: (viewportId?: string) => {
        if (viewportId && this.#viewports.has(viewportId)) {
          this.#viewports.delete(viewportId);
          this.#markClosed(viewportId);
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
  }

  /**
   * The worker is created on first use, so importing this module (e.g. in
   * tests, or on a page that never connects) doesn't start one.
   */
  get #worker() {
    this.#dedicatedWorker ??= new DedicatedWorker(this.handleMessageFromWorker);
    return this.#dedicatedWorker;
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

  get serverAPI() {
    return this.#deferredServerAPI.promise;
  }

  async connect(options: ConnectOptions, throwOnRejected = false) {
    try {
      const result = await this.#worker.connect(options);
      if (result.status === "connected" || result.status === "reconnected") {
        this.#deferredServerAPI.resolve(this.#serverAPI);
      }
      return result;
    } catch (err: unknown) {
      if (throwOnRejected) {
        throw err;
      }
      return { status: "rejected" } as const;
    }
  }

  disableActiveSubscriptions() {
    this.#worker.send({ type: "disable-all-active" });
  }

  enableActiveSubscriptions() {
    this.#worker.send({ type: "enable-all-active" });
  }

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
    } catch {
      return "rejected";
    }
  }

  destroy() {
    this.#dedicatedWorker?.terminate();
    this.#dedicatedWorker = undefined;
  }

  #markClosed(viewportId: string) {
    this.#closedViewports.delete(viewportId);
    this.#closedViewports.add(viewportId);
    if (this.#closedViewports.size > MAX_CLOSED_VIEWPORTS) {
      const [oldest] = this.#closedViewports;
      this.#closedViewports.delete(oldest);
    }
  }

  private handleMessageFromWorker = (
    message: VuuUIMessageIn | DataSourceCallbackMessage | ConnectionStatus,
  ) => {
    if (shouldMessageBeRoutedToDataSource(message)) {
      const viewport = this.#viewports.get(message.clientViewportId);
      if (viewport) {
        viewport.postMessageToClientDataSource(message);
      } else if (this.#closedViewports.has(message.clientViewportId)) {
        // Messages may still be in flight for a viewport which has just been
        // unsubscribed, e.g. when its component unmounts. They are expected.
      } else if (message.type !== "viewport-clear") {
        // Not viewport-clear: the worker sends it after disconnect too, for
        // viewports already forgotten.
        console.error(
          "[ConnectionManager] %s message received, viewport not found",
          message.type,
        );
      }
    } else if (isWebSocketConnectionStatus(message)) {
      this.#connectionStatus = message;
      this.onConnectionStatus(message);
    } else if (isConnectionQualityMetrics(message)) {
      this.onConnectionMetrics(message);
    } else if (isRequestResponse(message)) {
      if (hasRpcResponseNotification(message)) {
        this.onServerNotification(message.action);
      }
      const { requestId } = message;
      const pendingRequest = this.#pendingRequests.get(requestId);
      if (pendingRequest) {
        const { resolve } = pendingRequest;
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
    return new Promise<T>((resolve, reject) => {
      this.#pendingRequests.set(requestId, {
        reject,
        resolve: (value) => resolve(value as T),
      });
    });
  };
}

/**
 * Process-wide registry for VUU server connections.
 *
 * Consumers use the exported singleton to connect, obtain a deferred
 * `ServerAPI`, and control subscriptions. The methods that take no connection
 * id operate on the default connection, while the `*To` and `*For` methods
 * select an independent connection by id. Each connection has its own worker,
 * authentication and viewport subscriptions, so an application can be
 * connected to more than one Vuu server at once.
 *
 * The `connection-status` and `connection-metrics` events are emitted for the
 * default connection only. Use `onConnectionStatus` for any other connection.
 */
class ConnectionManager extends EventEmitter<ConnectionEvents> {
  static #instance: ConnectionManager;
  #connections = new Map<string, ConnectionChannel>();
  #connectionStatusListeners = new Map<string, Set<ConnectionStatusListener>>();
  #connectionStatusSources = new Map<string, ConnectionStatusSource>();

  private constructor() {
    super();
  }

  public static get instance(): ConnectionManager {
    if (!ConnectionManager.#instance) {
      ConnectionManager.#instance = new ConnectionManager();
    }
    return ConnectionManager.#instance;
  }

  private getConnection(connectionId = DEFAULT_CONNECTION_ID) {
    const existing = this.#connections.get(connectionId);
    if (existing) {
      return existing;
    }

    const connection = new ConnectionChannel(
      (status) => {
        for (const listener of this.#connectionStatusListeners.get(
          connectionId,
        ) ?? []) {
          listener(status);
        }
        if (connectionId === DEFAULT_CONNECTION_ID) {
          this.emit("connection-status", status);
        }
      },
      (metrics) => {
        if (connectionId === DEFAULT_CONNECTION_ID) {
          this.emit("connection-metrics", metrics);
        }
      },
      (action) => this.emit("server-notification", action),
    );

    this.#connections.set(connectionId, connection);
    return connection;
  }

  get connectionStatus() {
    return this.connectionStatusFor(DEFAULT_CONNECTION_ID);
  }

  get connected() {
    return this.connectedFor(DEFAULT_CONNECTION_ID);
  }

  connectionStatusFor(connectionId: string) {
    return this.getConnection(connectionId).connectionStatus;
  }

  connectedFor(connectionId: string) {
    return this.getConnection(connectionId).connected;
  }

  onConnectionStatus(connectionId: string, listener: ConnectionStatusListener) {
    const listeners =
      this.#connectionStatusListeners.get(connectionId) ??
      new Set<ConnectionStatusListener>();
    listeners.add(listener);
    this.#connectionStatusListeners.set(connectionId, listeners);
    return () => this.#removeConnectionStatusListener(connectionId, listener);
  }

  /**
   * The status of one connection, in the form `useLostConnection` takes. The
   * same object is returned for each call with the same id.
   */
  connectionStatusSourceFor(connectionId: string): ConnectionStatusSource {
    let source = this.#connectionStatusSources.get(connectionId);
    if (source === undefined) {
      const isConnected = () => this.connectedFor(connectionId);
      source = {
        get connected() {
          return isConnected();
        },
        on: (_, listener) => {
          this.onConnectionStatus(connectionId, listener);
        },
        removeListener: (_, listener) => {
          this.#removeConnectionStatusListener(connectionId, listener);
        },
      };
      this.#connectionStatusSources.set(connectionId, source);
    }
    return source;
  }

  #removeConnectionStatusListener(
    connectionId: string,
    listener: ConnectionStatusListener,
  ) {
    const listeners = this.#connectionStatusListeners.get(connectionId);
    listeners?.delete(listener);
    if (listeners?.size === 0) {
      this.#connectionStatusListeners.delete(connectionId);
    }
  }

  async connect(options: ConnectOptions, throwOnRejected = false) {
    return this.connectTo(DEFAULT_CONNECTION_ID, options, throwOnRejected);
  }

  async connectTo(
    connectionId: string,
    options: ConnectOptions,
    throwOnRejected = false,
  ) {
    const result = await this.connectWithLoginResponseTo(
      connectionId,
      options,
      throwOnRejected,
    );
    return result.status === "rejected" ? "connection-failed" : result.status;
  }

  async connectWithLoginResponseTo(
    connectionId: string,
    options: ConnectOptions,
    throwOnRejected = false,
  ) {
    return this.getConnection(connectionId).connect(options, throwOnRejected);
  }

  disableActiveSubscriptions() {
    for (const connection of this.#connections.values()) {
      connection.disableActiveSubscriptions();
    }
  }

  enableActiveSubscriptions() {
    for (const connection of this.#connections.values()) {
      connection.enableActiveSubscriptions();
    }
  }

  disableActiveSubscriptionsFor(connectionId: string) {
    this.getConnection(connectionId).disableActiveSubscriptions();
  }

  enableActiveSubscriptionsFor(connectionId: string) {
    this.getConnection(connectionId).enableActiveSubscriptions();
  }

  get serverAPI() {
    return this.serverAPIFor(DEFAULT_CONNECTION_ID);
  }

  serverAPIFor(connectionId: string) {
    return this.getConnection(connectionId).serverAPI;
  }

  async disconnect() {
    return this.disconnectFrom(DEFAULT_CONNECTION_ID);
  }

  async disconnectFrom(connectionId: string) {
    return this.getConnection(connectionId).disconnect();
  }

  async destroyConnection(connectionId: string) {
    const connection = this.#connections.get(connectionId);
    if (connection) {
      await connection.disconnect();
      connection.destroy();
      this.#connections.delete(connectionId);
    }
    this.#connectionStatusListeners.delete(connectionId);
  }

  destroy() {
    for (const connection of this.#connections.values()) {
      connection.destroy();
    }
    this.#connections.clear();
    this.#connectionStatusListeners.clear();
  }
}

export default ConnectionManager.instance;
