import type {
  CopyOption,
  DataSource,
  DataSourceBase,
  SessionType,
  DataSourceCallbackMessage,
  DataSourceConstructorProps,
  DataSourceStatus,
  DataSourceSubscribeCallback,
  DataSourceSubscribeProps,
  DataSourceVisualLinkCreatedMessage,
  DataSourceFilter,
  DeleteRowMode,
  EditSessionMode,
  OptimizeStrategy,
  ServerAPI,
  SessionDataSourceOverrides,
  TableSchema,
  WithBaseFilter,
  WithFullConfig,
  EditValue,
} from "@vuu-ui/vuu-data-types";
import type { MenuRpcResponse } from "@vuu-ui/vuu-data-types";
import type {
  LinkDescriptorWithLabel,
  RpcResult,
  RpcResultError,
  RpcResultSuccess,
  SelectRequest,
  VuuCreateVisualLink,
  VuuGroupBy,
  VuuMenu,
  VuuRange,
  VuuRowDataItemType,
  VuuRpcMenuRequest,
  VuuRpcResponse,
  VuuRpcServiceRequest,
  VuuTable,
} from "@vuu-ui/vuu-protocol-types";
import {
  assertExpectedSessionTable,
  BaseDataSource,
  combineFilters,
  constrainRange,
  createSessionTableParams,
  debounce,
  getDataSourceFilterColumnNames,
  isConfigChanged,
  isRpcSuccess,
  isSelectSuccessWithRowCount,
  isViewportMenusAction,
  isVisualLinksAction,
  itemsOrOrderChanged,
  logger,
  Range,
  sessionDataSourceConfig,
  StaleUpdateError,
  throttle,
  uuid,
} from "@vuu-ui/vuu-utils";
import ConnectionManager, { DEFAULT_CONNECTION_ID } from "./ConnectionManager";
import { isDataSourceConfigMessage } from "./data-source";

type RangeRequest = (range: VuuRange) => void;

const { info, infoEnabled } = logger("VuuDataSource");

/**
 * Autosubscribe columns, and the columns referenced by the filter and base
 * filter, are always included in a subscription. The same columns may or may
 * not be included in the columns requested by client and client may change
 * column list over lifetime of dataSource. Always make sure we include these
 * columns, after the requested columns, but never repeat them.
 */
const getSubscribedColumns = (
  requestedColumns: string[],
  autosubscribeColumns: string[] = [],
  filterSpec?: DataSourceFilter,
  baseFilterSpec?: DataSourceFilter,
) => {
  const additionalColumns = autosubscribeColumns.concat(
    getDataSourceFilterColumnNames(baseFilterSpec),
    getDataSourceFilterColumnNames(filterSpec),
  );
  if (additionalColumns.length === 0) {
    return requestedColumns;
  } else {
    return Array.from(new Set([...requestedColumns, ...additionalColumns]));
  }
};

/*---------------------------------------------------------------------
 A VuuDataSource manages a single subscription via the ServerProxy
  ---------------------------------------------------------------------*/
export class VuuDataSource extends BaseDataSource implements DataSourceBase {
  private bufferSize: number;
  private server: ServerAPI | null = null;
  rangeRequest: RangeRequest;
  #connectionId: string;

  #autosubscribeColumns: string[] = [];
  /**
   * The columns requested by the client. The subscribed columns, returned by
   * the columns getter, also include autosubscribe and filter columns.
   */
  #requestedColumns: string[] = [];
  #pendingVisualLink?: LinkDescriptorWithLabel;
  #links: LinkDescriptorWithLabel[] | undefined;
  #maxRangeEnd = Number.MAX_SAFE_INTEGER;
  #maxRangeWidth = Number.MAX_SAFE_INTEGER;
  #menu: VuuMenu | undefined;
  #optimize: OptimizeStrategy = "throttle";
  /**
   * A suspend requested while subscribing, applied once subscribed unless
   * resume is called first.
   */
  #pendingSuspend:
    | { escalateDelay?: number; escalateToDisable?: boolean }
    | undefined;
  #selectedRowsCount = 0;
  #session: SessionDataSourceOverrides | undefined;
  #sessionTableMessageColumn: string | undefined = undefined;
  #sourceTableDataSource: DataSource | undefined;
  #status: DataSourceStatus = "initialising";
  #tableSchema: TableSchema | undefined;

  public readonly isRemote = true;
  public table: VuuTable;

  constructor({
    autosubscribeColumns,
    columns,
    session,
    connectionId = DEFAULT_CONNECTION_ID,
    sessionTableMessageColumn,
    ...props
  }: DataSourceConstructorProps) {
    super({
      ...props,
      columns:
        columns || autosubscribeColumns || props.filterSpec
          ? getSubscribedColumns(
              columns ?? [],
              autosubscribeColumns,
              props.filterSpec,
              props.baseFilterSpec,
            )
          : columns,
    });

    const { bufferSize = 100, table, visualLink } = props;

    if (!table)
      throw Error("RemoteDataSource constructor called without table");

    this.bufferSize = bufferSize;
    this.table = table;
    this.#connectionId = connectionId;

    this.#pendingVisualLink = visualLink;
    this.#session = session;
    this.#sessionTableMessageColumn = sessionTableMessageColumn;
    // this.rangeRequest = this.throttleRangeRequest;
    this.rangeRequest = this.rawRangeRequest;

    if (autosubscribeColumns) {
      this.#autosubscribeColumns = autosubscribeColumns;
    }
    this.#requestedColumns = columns ?? [];
  }

  async subscribe(
    subscribeProps: DataSourceSubscribeProps,
    callback: DataSourceSubscribeCallback,
  ) {
    // super.subscribe(subscribeProps, this.handleMessageFromServer);
    if (subscribeProps.columns) {
      this.#requestedColumns = subscribeProps.columns;
    }
    super.subscribe(
      {
        ...subscribeProps,
        columns: getSubscribedColumns(
          this.#requestedColumns,
          this.#autosubscribeColumns,
          subscribeProps.filterSpec ?? this.filter,
          subscribeProps.baseFilterSpec ?? this.baseFilter,
        ),
      },
      callback,
    );
    // biome-ignore lint/suspicious/noAssignInExpressions: <ignore>
    const { viewport = this.viewport || (this.viewport = uuid()) } =
      subscribeProps;

    if (
      this.#status === "disabled" ||
      this.#status === "disabling" ||
      this.#status === "enabling"
    ) {
      // We can subscribe to a disabled dataSource. No request will be
      // sent to server to create a new VP, just to enable the existing one.
      // The current subscribing client becomes the subscription owner
      this.enable(callback);
      return;
    }

    if (this.#status !== "initialising" && this.#status !== "unsubscribed") {
      throw Error(
        `[VuuDataSource] invalid status ${this.#status} for subscribe`,
      );
    }

    this.#status = "subscribing";

    this.server = await ConnectionManager.serverAPIFor(this.#connectionId);

    const { bufferSize } = this;

    const { columns, ...dataSourceConfig } = combineFilters(this.config);

    // TODO and await response here
    this.server?.subscribe(
      {
        ...dataSourceConfig,
        bufferSize,
        columns: this.columns,
        range: this._range.withBuffer,
        table: this.table,
        title: this._title,
        viewport,
      },
      this.handleMessageFromServer,
    );
  }

  handleMessageFromServer = (message: DataSourceCallbackMessage) => {
    if (message.type === "subscribed") {
      this.#status = "subscribed";
      this.tableSchema = message.tableSchema;
      if (message.tableSchema.rangeLimits) {
        this.#maxRangeEnd = message.tableSchema.rangeLimits.maxRangeEnd;
        this.#maxRangeWidth = message.tableSchema.rangeLimits.maxRangeWidth;
      }
      this._clientCallback?.(message);
      if (this.#pendingVisualLink) {
        this.visualLink = this.#pendingVisualLink;
        this.#pendingVisualLink = undefined;
      }
      this.emit("subscribed", message);
      if (this.#pendingSuspend) {
        const { escalateDelay, escalateToDisable } = this.#pendingSuspend;
        this.#pendingSuspend = undefined;
        this.suspend(escalateToDisable, escalateDelay);
      }
    } else if (message.type === "disabled") {
      this.#status = "disabled";
    } else if (message.type === "enabled") {
      this.#status = "subscribed";
      this.emit("enabled", this.viewport);
    } else if (isDataSourceConfigMessage(message)) {
      // This is an ACK for a CHANGE_VP message. Nothing to do here. We need
      // to wait for data to be returned before we can consider the change
      // to be in effect.
      return;
    } else if (message.type === "debounce-begin") {
      this.optimize = "debounce";
    } else {
      if (message.type === "viewport-update") {
        if (message.size !== undefined && message.size !== this.size) {
          this.size = message.size;
          this.emit("resize", message.size, this.#maxRangeEnd);
        }
      } else if (message.type === "viewport-clear") {
        this.size = 0;
        this.emit("resize", 0);
      }
      // This is used to remove any progress indication from the UI. We wait for actual data rather than
      // just the CHANGE_VP_SUCCESS ack as there is often a delay between receiving the ack and the data.
      // It may be a SIZE only message, eg in the case of removing a groupBy column from a multi-column
      // groupby, where no tree nodes are expanded.
      if (this.isAwaitingConfirmationOfConfigChange) {
        this.confirmConfigChange();
      }

      if (isViewportMenusAction(message)) {
        this.#menu = message.menu;
      } else if (isVisualLinksAction(message)) {
        this.#links = message.links as LinkDescriptorWithLabel[];
      } else {
        if (infoEnabled && message.type === "viewport-update") {
          info(
            `handleMessageFromServer<viewport-update> range (${message.range?.from}:${message.range?.to}) rows ${message.rows?.at(0)?.[0]} - ${message.rows?.at(-1)?.[0]}`,
          );
        }
        this._clientCallback?.(message);
        if (
          message.type === "subscribe-failed" &&
          this.#sourceTableDataSource
        ) {
          this.unsubscribe(false);
        }
      }

      if (this.optimize === "debounce") {
        this.revertDebounce();
      }
    }
  };

  handleSessionMessageFromServer = (msg: DataSourceCallbackMessage) => {
    if (msg.type === "subscribed") {
      console.log("[VuuDataSource subscribed to session table]");
    } else if (msg.type === "viewport-update") {
      if (msg.size !== undefined && msg.size !== this.size) {
        this.size = msg.size;
        this.emit("resize", msg.size);
      }
      this._clientCallback?.(msg);
    }
  };

  unsubscribe(notifyServer = true) {
    this.#pendingSuspend = undefined;
    if (this.#status !== "unsubscribed") {
      info?.(`unsubscribe #${this.viewport}`);
      const viewport = this.viewport;
      this.#status = "unsubscribed";
      if (viewport) {
        if (notifyServer) {
          this.server?.unsubscribe(viewport);
        }
        this.emit("unsubscribed", viewport);
      }
      this.server?.destroy(viewport);
      this.server = null;
      this.removeAllListeners();
      this.viewport = "";
      this.range = Range(0, 0);
    }
  }

  suspend(
    escalateToDisable = this._defaultSuspenseProps.escalateToDisable,
    escalateDelay = this._defaultSuspenseProps.escalateDelay,
  ) {
    if (this.#status === "subscribing") {
      info?.(`suspend #${this.viewport} deferred until subscribed`);
      this.#pendingSuspend = { escalateDelay, escalateToDisable };
    } else if (this.#status !== "unsubscribed") {
      info?.(`suspend #${this.viewport}, current status ${this.#status}`);
      if (this.viewport) {
        this.#status = "suspended";
        this.server?.send({
          escalateDelay,
          escalateToDisable,
          type: "suspend",
          viewport: this.viewport,
        });
        this.emit("suspended", this.viewport);
      }
    }
  }

  /**
   * Tell the server we wish to resume receiving messages. Server will send a
   * snapshot of rows currently in cache. This can be used to update with
   * latest data, e.g after an edit session during which we might have ignored
   * some updates.
   */
  private sendResumeMessage() {
    this.server?.send({
      type: "resume",
      viewport: this.viewport,
    });
  }

  isSessionDataSourceOf(dataSource: DataSource): boolean {
    return this.#sourceTableDataSource === dataSource;
  }

  resume(callback?: DataSourceSubscribeCallback) {
    const isDisabled = this.#status.startsWith("disabl");
    const isSuspended = this.#status === "suspended";
    info?.(`resume #${this.viewport}, current status ${this.#status}`);
    if (callback) {
      this._clientCallback = callback;
    }
    if (this.#status === "subscribing") {
      this.#pendingSuspend = undefined;
    } else if (this.viewport) {
      if (isDisabled) {
        this.enable();
      } else if (isSuspended) {
        this.sendResumeMessage();
        this.#status = "subscribed";
        this.emit("resumed", this.viewport);

        if (this.#selectedRowsCount > 0) {
          this.emit("row-selection", this.#selectedRowsCount);
        }
      }
    }
  }

  freeze() {
    super.freeze();
    if (this.viewport) {
      this.server?.send({
        viewport: this.viewport,
        type: "FREEZE_VP",
      });
    }
  }

  unfreeze() {
    super.unfreeze();
    if (this.viewport) {
      this.server?.send({
        viewport: this.viewport,
        type: "UNFREEZE_VP",
      });
    }
  }

  disable() {
    info?.(`disable #${this.viewport}, current status ${this.#status}`);
    if (this.viewport) {
      this.#status = "disabling";
      this.server?.send({
        viewport: this.viewport,
        type: "disable",
      });
      this.emit("disabled", this.viewport);
    }
  }

  enable(callback?: DataSourceSubscribeCallback) {
    info?.(`enable #${this.viewport}, current status ${this.#status}`);
    if (
      this.viewport &&
      (this.#status === "disabled" || this.#status === "disabling")
    ) {
      this.#status = "enabling";
      if (callback) {
        this._clientCallback = callback;
      }
      this.server?.send({
        viewport: this.viewport,
        type: "enable",
      });
      // TODO is this a bit premature ?
      this.emit("enabled", this.viewport);
    }
  }

  async select(selectRequest: Omit<SelectRequest, "vpId">) {
    if (this.viewport && this.server) {
      const response = await this.server.select({
        ...selectRequest,
        vpId: this.viewport,
      } as SelectRequest);
      if (isSelectSuccessWithRowCount(response)) {
        this.#selectedRowsCount = response.selectedRowCount;
        this.emit("row-selection", response.selectedRowCount);
      } else {
        console.warn("select error");
      }
    }
  }

  openTreeNode(keyOrIndex: string | number) {
    if (this.viewport) {
      const [key, index] =
        typeof keyOrIndex === "string" ? [keyOrIndex] : [undefined, keyOrIndex];
      this.server?.send({
        index,
        key,
        type: "openTreeNode",
        viewport: this.viewport,
      });
    }
  }

  closeTreeNode(keyOrIndex: string | number) {
    if (this.viewport) {
      const [key, index] =
        typeof keyOrIndex === "string" ? [keyOrIndex] : [undefined, keyOrIndex];
      this.server?.send({
        index,
        key,
        type: "closeTreeNode",
        viewport: this.viewport,
      });
    }
  }

  get columns() {
    return super.columns;
  }

  /**
   * The subscribed columns: the columns requested by the client, plus any
   * autosubscribe columns and columns referenced by the filter which the
   * client has not requested. A Table renders the columns in its own config,
   * so these additional columns are never displayed.
   */
  set columns(columns: string[]) {
    // the config setter separates the requested columns
    super.columns = columns;
  }

  get tableSchema() {
    return this.#tableSchema;
  }

  set tableSchema(tableSchema: TableSchema | undefined) {
    this.#tableSchema = tableSchema;
    // TOSO emit an event
  }

  get links() {
    return this.#links;
  }

  get maxRangeEnd() {
    return this.#maxRangeEnd;
  }

  get menu() {
    return this.#menu;
  }

  get status() {
    return this.#status;
  }

  get optimize() {
    return this.#optimize;
  }

  set optimize(optimize: OptimizeStrategy) {
    if (optimize !== this.#optimize) {
      this.#optimize = optimize;
      switch (optimize) {
        case "none":
          this.rangeRequest = this.rawRangeRequest;
          break;
        case "debounce":
          this.rangeRequest = this.debounceRangeRequest;
          break;
        case "throttle":
          this.rangeRequest = this.throttleRangeRequest;
          break;
      }
      this.emit("optimize", optimize);
    }
  }

  private revertDebounce = debounce(() => {
    this.optimize = "throttle";
  }, 100);

  get selectedRowsCount() {
    return this.#selectedRowsCount;
  }

  get session() {
    return this.#session;
  }

  private rawRangeRequest: RangeRequest = (range) => {
    if (this.viewport && this.server) {
      this.server.send({
        viewport: this.viewport,
        type: "setViewRange",
        range: constrainRange(range, this.#maxRangeEnd, this.#maxRangeWidth),
      });
    }
  };

  private debounceRangeRequest: RangeRequest = debounce((range: VuuRange) => {
    if (this.viewport && this.server) {
      this.server.send({
        viewport: this.viewport,
        type: "setViewRange",
        range: constrainRange(range, this.#maxRangeEnd, this.#maxRangeWidth),
      });
    }
  }, 50);

  private throttleRangeRequest: RangeRequest = throttle((range: VuuRange) => {
    if (this.viewport && this.server) {
      this.server.send({
        viewport: this.viewport,
        type: "setViewRange",
        range: constrainRange(range, this.#maxRangeEnd, this.#maxRangeWidth),
      });
    }
  }, 80);

  get config() {
    return super.config;
  }

  set config(config: WithBaseFilter<WithFullConfig>) {
    // Columns unchanged from the subscribed columns, e.g when only the
    // filter is changing, leave the requested columns as they are.
    if (itemsOrOrderChanged(this.columns, config.columns)) {
      this.#requestedColumns = config.columns;
    }
    const columns = getSubscribedColumns(
      this.#requestedColumns,
      this.#autosubscribeColumns,
      config.filterSpec,
      config.baseFilterSpec,
    );
    const nextConfig = itemsOrOrderChanged(columns, config.columns)
      ? { ...config, columns }
      : config;
    const { noChanges } = isConfigChanged(this.config, nextConfig);
    if (!noChanges) {
      super.config = nextConfig;

      this.server?.send({
        viewport: this.viewport,
        type: "config",
        config: combineFilters(this.config),
      });
    }
  }

  set impendingConfig(config: WithBaseFilter<WithFullConfig>) {
    if (config !== this.config) {
      super.impendingConfig = config;
      this.server?.send({
        viewport: this.viewport,
        type: "config",
        config: combineFilters(this.config),
      });
    }
  }

  get groupBy() {
    return this._configWithVisualLink.groupBy;
  }

  set groupBy(groupBy: VuuGroupBy) {
    if (itemsOrOrderChanged(this.groupBy, groupBy)) {
      const wasGrouped = this.groupBy.length > 0;

      this.impendingConfig = {
        ...this._configWithVisualLink,
        groupBy,
      };

      if (!wasGrouped && groupBy.length > 0 && this.viewport) {
        // clear data from table whilst we wait for grouped data from server
        this._clientCallback?.({
          clientViewportId: this.viewport,
          mode: "batch",
          type: "viewport-update",
          size: 0,
          rows: [],
        });
      }
    }
  }

  get range() {
    return super.range;
  }

  set range(range: Range) {
    super.range = range;
  }

  get title() {
    return super.title || `${this.table.module} ${this.table.table}`;
  }

  set title(title: string) {
    super.title = title;
    if (this.viewport && title) {
      // This message doesn't actually trigger a message to Vuu server
      // it will be used to recompute visual link labels
      this.server?.send({
        type: "setTitle",
        title,
        viewport: this.viewport,
      });
    }
  }

  get visualLink() {
    return this._configWithVisualLink.visualLink;
  }

  set visualLink(visualLink: LinkDescriptorWithLabel | undefined) {
    this._configWithVisualLink = {
      ...this._configWithVisualLink,
      visualLink,
    };

    if (visualLink) {
      const {
        parentClientVpId,
        link: { fromColumn, toColumn },
      } = visualLink;

      if (this.viewport) {
        this.server
          ?.rpcCall<DataSourceVisualLinkCreatedMessage>({
            childColumnName: fromColumn,
            childVpId: this.viewport,
            parentColumnName: toColumn,
            parentVpId: parentClientVpId,
            type: "CREATE_VISUAL_LINK",
          } as VuuCreateVisualLink)
          .then((response) => {
            this.emit("visual-link-created", response);
          });
      }
    } else {
      if (this.viewport) {
        this.server
          ?.rpcCall({
            type: "REMOVE_VISUAL_LINK",
            childVpId: this.viewport,
          })
          .then(() => {
            this.emit("visual-link-removed");
          });
      }
    }

    this.emit("config", this._configWithVisualLink, this.range);
  }

  async remoteProcedureCall<T extends VuuRpcResponse = VuuRpcResponse>() {
    return Promise.reject<T>();
  }

  async createSessionDataSource(
    copyOption: CopyOption,
    sessionType: SessionType = "edit",
    overrides?: SessionDataSourceOverrides,
    copyFrom: DataSource = this,
  ): Promise<VuuDataSource | undefined> {
    // A call-time override always wins; otherwise fall back to the session
    // config this datasource was constructed with.
    const effectiveOverrides = overrides ?? this.#session;
    const rpcResponse = await copyFrom.rpcRequest?.({
      type: "RPC_REQUEST",
      rpcName: "createSessionTable",
      params: createSessionTableParams(
        copyOption,
        sessionType,
        effectiveOverrides,
      ),
    });
    if (isRpcSuccess(rpcResponse)) {
      const { table: sessionTable } = rpcResponse.data as { table: VuuTable };
      assertExpectedSessionTable(sessionTable, effectiveOverrides?.table);
      const sessionDataSource = new VuuDataSource({
        ...sessionDataSourceConfig(this.config, effectiveOverrides?.columns),
        connectionId: this.#connectionId,
        table: sessionTable,
        viewport: sessionTable.table,
      });
      sessionDataSource.#sourceTableDataSource = this;
      return sessionDataSource;
    } else {
      throw Error(
        `[VuuDataSource] createSessionDataSource ${rpcResponse?.errorMessage}`,
      );
    }
  }

  async beginEditSession(
    _editSessionMode?: EditSessionMode,
    _overrides?: SessionDataSourceOverrides,
    copyFrom: DataSource = this,
  ) {
    const rpcResponse = await copyFrom.rpcRequest?.({
      type: "RPC_REQUEST",
      rpcName: "beginEditSession",
      params: {
        editSessionMode: "all-rows",
      },
    });

    if (isRpcSuccess(rpcResponse)) {
      const { table: sessionTable } = rpcResponse.data as { table: VuuTable };

      const columns = this.#sessionTableMessageColumn
        ? this.columns.concat(this.#sessionTableMessageColumn)
        : this.columns;
      const sessionDataSource = new VuuDataSource({
        ...this.config,
        columns,
        table: sessionTable,
        viewport: sessionTable.table,
      });

      sessionDataSource.#sourceTableDataSource = this;
      return sessionDataSource;

      // we need to route messages from the session datasource to listening
      // client whilst still monitoring responses on the source table to which
      // we are currently subscribed.
    } else {
      throw Error(
        `[VuuDataSource] beginEditSession ${rpcResponse?.errorMessage}`,
      );
      ///
    }
  }
  /**
   * The Vuu server does not handle null cell values, so a null edit, which
   * clears a cell, is sent as an empty string.
   */
  async editCell(key: string, column: string, data: EditValue) {
    return this.rpcRequest?.({
      type: "RPC_REQUEST",
      rpcName: "editCell",
      params: {
        column,
        data: data ?? "",
        key,
      },
    });
  }

  async endEditSession(saveChanges = false, force = false) {
    if (this.#status === "unsubscribed" || !this.server || !this.viewport) {
      if (!saveChanges) {
        return;
      }
      throw Error("Cannot save changes: server or viewport are undefined");
    }
    const type = "RPC_REQUEST";
    const rpcName = "endEditSession";
    const rpcResponse = await this.rpcRequest(
      saveChanges
        ? { type, rpcName, params: { save: true, force } }
        : { type, rpcName, params: {} },
    );

    if (isRpcSuccess(rpcResponse)) {
      const sourceTableDataSource = this.#sourceTableDataSource;
      if (sourceTableDataSource) {
        this.#sourceTableDataSource = undefined;
        this.unsubscribe();
      } else {
        this.sendResumeMessage();
      }
    } else {
      if (rpcResponse?.errorMessage === "stale update") {
        throw new StaleUpdateError(rpcResponse.errorMessage);
      } else {
        throw Error(rpcResponse?.errorMessage ?? "endEditSession failed");
      }
    }
  }

  /**
   * The server only knows the viewport once it has acknowledged the
   * subscription, so a request made before then, e.g. before the Table has
   * subscribed, waits until the DataSource is subscribed.
   */
  async rpcRequest(rpcRequest: Omit<VuuRpcServiceRequest, "context">) {
    if (this.#status === "initialising" || this.#status === "subscribing") {
      await new Promise<void>((resolve) =>
        this.once("subscribed", () => resolve()),
      );
    }
    if (this.viewport && this.server) {
      return this.server?.rpcCall<RpcResultSuccess | RpcResultError>({
        ...rpcRequest,
        context: { type: "VIEWPORT_CONTEXT", viewPortId: this.viewport },
      } as VuuRpcServiceRequest);
    } else {
      throw Error("rpcCall server or viewport are undefined");
    }
  }

  async menuRpcCall(rpcRequest: Omit<VuuRpcMenuRequest, "vpId">) {
    if (this.viewport) {
      return this.server?.rpcCall<MenuRpcResponse>({
        ...rpcRequest,
        vpId: this.viewport,
      } as VuuRpcMenuRequest);
    }
  }

  insertRow() {
    return Promise.resolve("not supported");
  }

  async deleteRow(
    key: string,
    mode: DeleteRowMode = "hard",
  ): Promise<true | string> {
    const response = await this.rpcRequest?.({
      type: "RPC_REQUEST",
      rpcName: "deleteRow",
      params: { key, mode },
    });
    if (isRpcSuccess(response)) {
      return true;
    }
    return response?.errorMessage ?? "deleteRow failed";
  }

  async deleteSelectedRows(
    mode: DeleteRowMode = "soft",
  ): Promise<RpcResultSuccess | RpcResultError> {
    const response = await this.rpcRequest?.({
      type: "RPC_REQUEST",
      rpcName: "deleteSelectedRows",
      params: { mode },
    });
    return (
      response ?? {
        type: "ERROR_RESULT",
        errorMessage: "deleteSelectedRows failed",
      }
    );
  }

  async addRow(
    rowData: Record<string, VuuRowDataItemType> = {},
  ): Promise<RpcResult> {
    const response = await this.rpcRequest?.({
      type: "RPC_REQUEST",
      rpcName: "addRow",
      params: { data: rowData },
    });
    return (
      response ?? {
        type: "ERROR_RESULT",
        errorMessage: "addRow failed",
      }
    );
  }

  async undoRowChange(key: string): Promise<RpcResultSuccess | RpcResultError> {
    const response = await this.rpcRequest?.({
      type: "RPC_REQUEST",
      rpcName: "undoRowChange",
      params: { key },
    });
    return (
      response ?? { type: "ERROR_RESULT", errorMessage: "undoRowChange failed" }
    );
  }
}
