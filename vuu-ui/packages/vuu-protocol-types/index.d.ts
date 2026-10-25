export type InvalidSessionReason =
  | "Invalid session"
  | "User session limit exceeded";
export type InvalidTokenReason = "Invalid token" | "Token has expired";

export declare type LoginErrorMessage =
  | InvalidSessionReason
  | InvalidTokenReason;

/**
 * Vuu Protocol Message Envelope.
 *
 * All messages, in both directions (client to server and server to client) carry
 * a set of common properties. All variation is found within the message.body.
 */
export interface VuuClientMessage<
  TBody extends ClientMessageBody = ClientMessageBody,
> {
  body: TBody;
  module: string;
  requestId: string;
  sessionId: string;
}

export interface VuuServerMessage<
  TBody extends ServerMessageBody = ServerMessageBody,
> {
  body: TBody;
  module: string;
  requestId: string;
  sessionId?: string;
}

export interface ClientToServerAuth {
  type: "AUTH";
  username: string;
  password: string;
}

export interface VuuLoginRequest {
  token: string;
  type: "LOGIN";
}

/**
 * How a module can be added to a workspace. A module is listed in the
 * workspace palette only if its descriptor includes this.
 */
export interface VuuModuleWorkspaceDescriptor {
  /** Heading of the palette group the module is listed under. */
  paletteGroup: string;
  /** Palette icon as a data URL. Defaults to `navIconUrl`. */
  iconUrl?: string;
  /** Initial size, in grid tracks, of an item added to a workspace. */
  defaultSize?: { cols?: number; rows?: number };
}

export interface VuuModuleDescriptor {
  clientIdentifier: string;
  description: string;
  enabled?: boolean;
  id: number | string;
  /**
   * Identifier for an icon that must be provided through CSS.
   */
  navIconName?: string;
  /**
   * Full icon encapsulated in a data URL, represented as SVG or base64-encoded SVG.
   */
  navIconUrl?: string;
  /**
   * Key of a live badge source, e.g. `"workingOrders"`. The application maps
   * it to a value; the portal does not interpret it.
   */
  navBadge?: string;
  /**
   * Where the module appears in the navigation. Optional for a palette-only
   * module, i.e. one with `workspace` metadata that is only added to
   * workspaces from the Panels palette.
   */
  navLocation?: string;
  /**
   * Order within the module's navigation section, lowest first. Modules
   * without a value follow those with one, in registration order.
   */
  navOrder?: number;
  /**
   * Notification topics the module claims, e.g. `["orders"]`.
   */
  notificationTopics?: string[];
  accessRole: string;
  mfComponent: string;
  mfScope: string;
  mfUrl: string;
  name: string;
  /**
   * The module's route. Optional for a palette-only module, which has no
   * route and no navigation entry.
   */
  path?: string;
  title: string;
  version: number;
  /** Set to make the module available in the workspace palette. */
  workspace?: VuuModuleWorkspaceDescriptor;
}

export interface VuuModuleRecord extends VuuModuleDescriptor {
  enabled: boolean;
  id: number;
}

export interface VuuModuleRegistry {
  modules: VuuModuleRecord[];
}

// There is no LOGIN_FAIL
export interface VuuLoginSuccessResponse {
  moduleRegistry?: VuuModuleRegistry;
  type: "LOGIN_SUCCESS";
  vuuServerId: string;
}

/**
 * Metadata messages
 *
 * There are four metadata requests
 * - retrieve a list of all available tables.
 * - retrieve schema information for a given table.
 * - retrieve any menu defined on a given table
 * - retrieve any available Visual Links for a specific viewport
 *
 * Visual Links differ in one important regard from the other three
 * forms of metadata in that they are not static. The take into
 * account existing active subscriptions within the users session
 * and can therefore change from one call to another.
 */
export interface VuuTableListRequest {
  type: "GET_TABLE_LIST";
}

export interface VuuTableListResponse {
  type: "TABLE_LIST_RESP";
  tables: VuuTable[];
}

export interface VuuTableMetaRequest {
  type: "GET_TABLE_META";
  table: VuuTable;
}

export interface VuuTableMetaResponse {
  columns: VuuColumns;
  dataTypes: VuuColumnDataType[];
  editableColumns: string[];
  maxRangeEnd: number;
  maxRangeWidth: number;
  key: string;
  table: VuuTable;
  type: "TABLE_META_RESP";
}
export interface VuuViewportMenusRequest {
  type: "GET_VIEW_PORT_MENUS";
  vpId: string;
}

export interface VuuViewportMenusResponse {
  type: "VIEW_PORT_MENUS_RESP";
  menu: VuuMenu;
  vpId: string;
}

export interface VuuViewportVisualLinksRequest {
  type: "GET_VP_VISUAL_LINKS";
  vpId: string;
}

export interface VuuViewportVisualLinksResponse {
  type: "VP_VISUAL_LINKS_RESP";
  links: VuuLinkDescriptor[];
  vpId: string;
}

export interface VuuCreateVisualLink {
  childColumnName: string;
  childVpId: string;
  parentColumnName: string;
  parentVpId: string;
  type: "CREATE_VISUAL_LINK";
}

export interface VuuCreateVisualLinkResponse {
  childVpId: string;
  childColumnName: string;
  parentVpId: string;
  parentColumnName: string;
  type: "CREATE_VISUAL_LINK_SUCCESS";
}

export interface VuuRemoveVisualLink {
  childVpId: string;
  type: "REMOVE_VISUAL_LINK";
}

export interface VuuRemoveVisualLinkResponse {
  childVpId: string;
  type: "REMOVE_VISUAL_LINK_SUCCESS";
}

/**
 * Viewport manipulation messages
 *
 */

/**
 * Shows a viewport's rows as a tree, built from a column that holds the key
 * of each row's parent. Every node is a real data row, addressed by its
 * table key. Exclusive with groupBy and aggregations.
 *
 * Experimental, local only: only local data sources (ArrayDataSource) build
 * a tree. The Vuu server does not support tree yet.
 */
export interface VuuTree {
  /** The column that holds the key of the row's parent. */
  parentColumn: string;
  /**
   * Rows at this depth and above start expanded. Roots are depth 1, so 1
   * expands the roots. Default 0: everything collapsed.
   */
  openDepth?: number;
}

export interface VuuViewportCreateRequest {
  aggregations: VuuAggregation[];
  columns: VuuColumns;
  filterSpec: VuuFilter;
  groupBy: string[];
  /** Experimental, local only: the Vuu server does not support tree yet. */
  tree?: VuuTree;
  type: "CREATE_VP";
  range: VuuRange;
  sort: VuuSort;
  table: VuuTable;
}

export declare type VuuViewportCreateResponse =
  | VuuViewportCreateSuccessResponse
  | VuuViewportCreateFailResponse;
export interface VuuViewportCreateSuccessResponse {
  aggregations: VuuAggregation[];
  columns: VuuColumns;
  filterSpec: VuuFilter;
  groupBy: VuuGroupBy;
  range: VuuRange;
  sort: VuuSort;
  /** Experimental, local only: the Vuu server does not support tree yet. */
  tree?: VuuTree;
  type: "CREATE_VP_SUCCESS";
  table: string;
  viewPortId: string;
}
export interface VuuViewportCreateFailResponse {
  msg: string;
  type: "CREATE_VP_REJECT";
  table: VuuTable;
}
export interface VuuViewportChangeRequest {
  aggregations: VuuAggregation[];
  columns: VuuColumns;
  filterSpec: VuuFilter;
  groupBy: string[];
  sort: VuuSort;
  /** Experimental, local only: the Vuu server does not support tree yet. */
  tree?: VuuTree;
  type: "CHANGE_VP";
  viewPortId: string;
}

export interface VuuViewportChangeResponse {
  aggregations: VuuAggregation[];
  columns: VuuColumns;
  filterSpec: VuuFilter;
  groupBy: VuuGroupBy;
  sort: VuuSort;
  /** Experimental, local only: the Vuu server does not support tree yet. */
  tree?: VuuTree;
  type: "CHANGE_VP_SUCCESS";
  viewPortId: string;
}

export interface VuuViewportRangeRequest {
  from: number;
  to: number;
  type: "CHANGE_VP_RANGE";
  viewPortId: string;
}

export interface VuuViewportRangeSuccess {
  from: number;
  to: number;
  type: "CHANGE_VP_RANGE_SUCCESS";
  viewPortId: string;
}
export interface VuuViewportRangeReject {
  msg: string;
  type: "CHANGE_VP_RANGE_REJECT";
  viewPortId: string;
}

export type VuuViewportRangeResponse =
  | VuuViewportRangeSuccess
  | VuuViewportRangeReject;

export interface VuuViewportDisableRequest {
  type: "DISABLE_VP";
  viewPortId: string;
}
export interface VuuViewportDisableResponse {
  type: "DISABLE_VP_SUCCESS";
  viewPortId: string;
}

export interface VuuViewportEnableRequest {
  type: "ENABLE_VP";
  viewPortId: string;
}

export interface VuuViewportEnableResponse {
  type: "ENABLE_VP_SUCCESS";
  viewPortId: string;
}

export interface VuuViewportRemoveRequest {
  type: "REMOVE_VP";
  viewPortId: string;
}

export interface VuuViewportRemoveResponse {
  type: "REMOVE_VP_SUCCESS";
  viewPortId: string;
}

export interface FreezeViewportRequest {
  type: "FREEZE_VP";
  viewPortId: string;
}

export declare type FreezeViewportResponse =
  | FreezeViewportSuccess
  | FreezeViewportReject;
export interface FreezeViewportSuccess {
  type: "FREEZE_VP_SUCCESS";
  viewPortId: string;
}
export interface FreezeViewportReject {
  type: "FREEZE_VP_REJECT";
  viewPortId: string;
}
export declare type UnfreezeViewportResponse =
  | UnfreezeViewportSuccess
  | UnfreezeViewportReject;

export interface UnfreezeViewportRequest {
  type: "UNFREEZE_VP";
  viewPortId: string;
}

export interface UnfreezeViewportSuccess {
  type: "UNFREEZE_VP_SUCCESS";
  viewPortId: string;
}
export interface UnfreezeViewportReject {
  type: "UNFREEZE_VP_REJECT";
  viewPortId: string;
}

export declare type SelectRequest =
  | SelectRowRequest
  | DeselectRowRequest
  | SelectRowRangeRequest
  | SelectAllRequest
  | DeselectAllRequest;

export declare type SelectResponse =
  | SelectRowResponse
  | DeselectRowResponse
  | SelectRowRangeResponse
  | SelectAllResponse
  | DeselectAllResponse;

export declare type SuccessfulSelectResponse =
  | SelectRowSuccess
  | DeselectRowSuccess
  | SelectRowRangeSuccess
  | SelectAllSuccess
  | DeselectAllSuccess;
export interface SelectRowRequest {
  preserveExistingSelection: boolean;
  rowKey: string;
  type: "SELECT_ROW";
  vpId: string;
}

export declare type SelectRowResponse = SelectRowSuccess | SelectRowReject;

export declare interface SelectSuccessWithRowCount {
  selectedRowCount: number;
  type:
    | "SELECT_ROW_SUCCESS"
    | "DESELECT_ROW_SUCCESS"
    | "SELECT_ROW_RANGE_SUCCESS"
    | "SELECT_ALL_SUCCESS"
    | "DESELECT_ALL_SUCCESS";
}

export interface SelectRowSuccess extends SelectSuccessWithRowCount {
  type: "SELECT_ROW_SUCCESS";
  vpId: string;
}
export interface SelectRowReject {
  errorMsg: string;
  type: "SELECT_ROW_REJECT";
  vpId: string;
}

export interface DeselectRowRequest {
  preserveExistingSelection: boolean;
  rowKey: string;
  type: "DESELECT_ROW";
  vpId: string;
}

export declare type DeselectRowResponse =
  | DeselectRowSuccess
  | DeselectRowReject;
export interface DeselectRowSuccess extends SelectSuccessWithRowCount {
  type: "DESELECT_ROW_SUCCESS";
  vpId: string;
}
export interface DeselectRowReject {
  errorMsg: string;
  type: "DESELECT_ROW_REJECT";
  vpId: string;
}

export interface SelectRowRangeRequest {
  preserveExistingSelection: boolean;
  fromRowKey: string;
  toRowKey: string;
  type: "SELECT_ROW_RANGE";
  vpId: string;
}
export declare type SelectRowRangeResponse =
  | SelectRowRangeSuccess
  | SelectRowRangeReject;
export interface SelectRowRangeSuccess extends SelectSuccessWithRowCount {
  type: "SELECT_ROW_RANGE_SUCCESS";
  vpId: string;
}
export interface SelectRowRangeReject {
  errorMsg: string;
  type: "SELECT_ROW_RANGE_REJECT";
  vpId: string;
}

export interface SelectAllRequest {
  type: "SELECT_ALL";
  vpId: string;
}
export declare type SelectAllResponse = SelectAllSuccess | SelectAllReject;
export interface SelectAllSuccess extends SelectSuccessWithRowCount {
  type: "SELECT_ALL_SUCCESS";
  vpId: string;
}
export interface SelectAllReject {
  errorMsg: string;
  type: "SELECT_ALL_REJECT";
  vpId: string;
}

export interface DeselectAllRequest {
  type: "DESELECT_ALL";
  vpId: string;
}

export declare type DeselectAllResponse =
  | DeselectAllSuccess
  | DeselectAllReject;
export interface DeselectAllSuccess {
  type: "DESELECT_ALL_SUCCESS";
  vpId: string;
}
export interface DeselectAllReject {
  errorMsg: string;
  type: "DESELECT_ALL_REJECT";
  vpId: string;
}

export interface ServerToClientOpenTreeNodeSuccess {
  type: "OPEN_TREE_SUCCESS";
}
export interface ServerToClientCloseTreeNodeSuccess {
  type: "CLOSE_TREE_SUCCESS";
}
export interface ServerToClientError {
  msg: string;
  type: "ERROR";
}
export interface ServerToClientTableRows {
  batch: string;
  isLast: boolean;
  rows: VuuRow[];
  timeStamp: number;
  type: "TABLE_ROW";
}
export declare type ServerMessageBody =
  | ServerToClientHeartBeat
  | VuuLoginSuccessResponse
  | VuuViewportCreateResponse
  | VuuViewportChangeResponse
  | VuuViewportRangeResponse
  | VuuViewportDisableResponse
  | VuuViewportEnableResponse
  | VuuViewportRemoveResponse
  | VuuTableMetaResponse
  | VuuTableListResponse
  | ServerToClientTableRows
  | VuuViewportMenusResponse
  | VuuRpcMenuSuccess
  | VuuRpcMenuError
  | VuuRpcServiceResponse
  | SelectResponse
  | VuuViewportVisualLinksResponse
  | ServerToClientOpenTreeNodeSuccess
  | ServerToClientCloseTreeNodeSuccess
  | VuuCreateVisualLinkResponse
  | VuuRemoveVisualLinkResponse
  | ServerToClientError
  | FreezeViewportResponse
  | UnfreezeViewportResponse;
export interface ClientToServerHeartBeat {
  type: "HB_RESP";
  ts: number;
}
export interface ClientToServerOpenTreeNode {
  type: "OPEN_TREE_NODE";
  vpId: string;
  treeKey: string;
}
export interface ClientToServerCloseTreeNode {
  type: "CLOSE_TREE_NODE";
  vpId: string;
  treeKey: string;
}

export declare type RpcService = "TypeAheadRpcHandler" | "OrderEntryRpcHandler";

export declare type TypeaheadParams =
  | [VuuTable, string]
  | [VuuTable, string, string];

export declare type TypeAheadMethod =
  | "getUniqueFieldValues"
  | "getUniqueFieldValuesStartingWith";

export declare type RpcMethod = TypeAheadMethod | "addRowsFromInstruments";

export declare type ClientToServerMenuRPCType =
  | "VIEW_PORT_MENUS_SELECT_RPC"
  | "VIEW_PORT_MENU_TABLE_RPC"
  | "VIEW_PORT_MENU_ROW_RPC"
  | "VIEW_PORT_MENU_CELL_RPC";

export declare type VuuRpcMessagesOut = ClientToServerMenuSelectRPC;

export declare type ClientMessageBody =
  | ClientToServerAuth
  | VuuLoginRequest
  | ClientToServerHeartBeat
  | VuuViewportDisableRequest
  | VuuViewportEnableRequest
  | VuuTableListRequest
  | VuuTableMetaRequest
  | VuuViewportCreateRequest
  | VuuViewportChangeRequest
  | VuuViewportRemoveRequest
  | VuuViewportRangeRequest
  | VuuViewportVisualLinksRequest
  | VuuViewportMenusRequest
  | SelectRequest
  | ClientToServerOpenTreeNode
  | ClientToServerCloseTreeNode
  | VuuCreateVisualLink
  | VuuRemoveVisualLink
  | VuuRpcMenuRequest
  | VuuRpcRequest
  | FreezeViewportRequest
  | UnfreezeViewportRequest;

/**
 * RPC type messages
 *
 * Vuu supports two types of RPC message
 *
 * 1) VuuRpcServiceRequest
 *
 *    There are no generic messages in this category, they will tend to be specific to a
 *    business module. Examples found in the Vuu project include rpcNames "createBasket",
 *    "addConstituent", "sendToMarket" etc in the BASKET module.
 *
 * 2) VuuRpcMenuRequest
 *
 *    These are RPC calls submitted when user clicks a menu item from the menu structure
 *    defined on the server (see VIEW_PORT_MENUS_RESP above). There are 4 categories of
 *    Menu RPC calls, corresponding to the four values of the menu 'context' property
 *      - grid
 *      - row
 *      - cell
 *      - selected-rows
 *
 */

// RPC

export declare type GlobalRpcContext = {
  type: "GLOBAL_CONTEXT";
};
export declare type ViewportRpcContext = {
  type: "VIEWPORT_CONTEXT";
  viewPortId: string;
};
export declare type ViewportRowRpcContext = {
  type: "VIEWPORT_ROW_CONTEXT";
  viewPortId: string;
  rowKey: string;
};

export declare type RpcContext =
  | GlobalRpcContext
  | ViewportRpcContext
  | ViewportRowRpcContext;

export declare type VuuRpcRequest = VuuRpcServiceRequest | VuuRpcMenuRequest;

export declare type VuuRpcResponse = VuuRpcServiceResponse | VuuRpcMenuResponse;

export declare type VuuRpcServiceRequest<T extends RpcContext = RpcContext> = {
  context: T;
  type: "RPC_REQUEST";
  params: Record<string, VuuEditValue> | AddRowParams;
  rpcName: TypeAheadMethod | string;
};

export declare type AddRowParams = {
  /** Omitted for remote datasources — the server generates the key. */
  key?: string;
  data: Record<string, VuuRowDataItemType>;
};
export declare type AddRowRpcServiceRequest = {
  context: ViewportRpcContext;
  type: "RPC_REQUEST";
  params: AddRowParams;
  rpcName: "addRow";
};

export declare type EditCellParams = {
  column: string;
  data: VuuEditValue;
  key: string;
};
export declare type EditCellRpcServiceRequest = {
  context: ViewportRpcContext;
  type: "RPC_REQUEST";
  params: EditCellParams;
  rpcName: "editCell";
};

export declare type BeginEditSessionParams = {
  editSessionMode?:
    | "inline-all-rows"
    | "all-rows"
    | "selected-rows"
    | "empty-session-table";
};
export declare type BeginEditSessionRpcServiceRequest = {
  context: ViewportRpcContext;
  type: "RPC_REQUEST";
  params: BeginEditSessionParams;
  rpcName: "beginEditSession";
};
export declare type EndEditSessionParams = {
  save?: boolean;
  force?: boolean;
  timestamp?: number;
};
export declare type EndEditSessionRpcServiceRequest = {
  context: ViewportRpcContext;
  type: "RPC_REQUEST";
  params: EndEditSessionParams;
  rpcName: "endEditSession";
};
export declare type UndoRowChangeParams = {
  key: string;
};
export declare type UndoRowChangeRpcServiceRequest = {
  context: ViewportRpcContext;
  type: "RPC_REQUEST";
  params: UndoRowChangeParams;
  rpcName: "undoRowChange";
};
export declare type DeleteSelectedRowsParams = {
  mode?: "soft" | "hard";
};
export declare type DeleteSelectedRowsRpcServiceRequest = {
  context: ViewportRpcContext;
  type: "RPC_REQUEST";
  params: DeleteSelectedRowsParams;
  rpcName: "deleteSelectedRows";
};
/**
 * copyOption mirrors EditSessionModeAlias from vuu-data-types.
 * Using string literals here to avoid a cross-package circular import.
 */
export declare type CreateSessionTableParams = {
  copyOption: "All" | "Empty" | "Selected";
  sessionType?: "edit" | "import" | "export";
  /**
   * Name of the session table blueprint, registered by the server module,
   * from which the session table is created. When omitted, the server uses
   * `<sessionType>-<sourceTable>`, e.g. `edit-instruments`.
   */
  sessionTableName?: string;
  /**
   * Source columns to copy into the session table: a comma-separated list of
   * column names, or `"*"` for all columns. When omitted, the server copies
   * all source columns except vuuCreatedTimestamp, vuuUpdatedTimestamp and
   * vuuMsg.
   */
  columnsToCopy?: string;
};
export declare type CreateSessionTableRpcServiceRequest = {
  context: ViewportRpcContext;
  type: "RPC_REQUEST";
  params: CreateSessionTableParams;
  rpcName: "createSessionTable";
};

export declare type AddRowRpcRequest = {
  context: ViewportRpcContext;
  type: "RPC_REQUEST";
  params: Record<string, VuuEditValue> | AddRowParams;
  rpcName: TypeAheadMethod | string;
};

export declare type RpcResultSuccess = {
  type: "SUCCESS_RESULT";
  data: unknown;
};
export declare type RpcResultError = {
  type: "ERROR_RESULT";
  errorMessage: string;
};

export declare type RpcResult = RpcResultSuccess | RpcResultError;
export interface VuuRpcServiceResponse {
  action: unknown;
  error: null | unknown;
  rpcName: TypeAheadMethod;
  type: "RPC_RESPONSE";
  result: RpcResult;
}

export interface VuuViewportRpcTypeaheadRequest extends VuuRpcServiceRequest {
  rpcName: TypeAheadMethod;
  params: {
    column: string;
    module: string;
    starts?: string;
    table: string;
  };
}

// MenuRPC
export declare type VuuRpcMenuRequest =
  | ClientToServerMenuRowRPC
  | ClientToServerMenuCellRPC
  | ClientToServerMenuSelectRPC
  | ClientToServerMenuGridRPC;

export declare type VuuRpcMenuResponse = VuuRpcMenuSuccess | VuuRpcMenuError;

export interface ClientToServerMenuSelectRPC {
  rpcName: string;
  type: "VIEW_PORT_MENUS_SELECT_RPC";
  vpId: string;
}
export interface ClientToServerMenuGridRPC {
  rpcName: string;
  type: "VIEW_PORT_MENU_TABLE_RPC";
  vpId: string;
}

export interface ClientToServerMenuRowRPC {
  row: VuuDataRowDto;
  rowKey: string;
  rpcName: string;
  type: "VIEW_PORT_MENU_ROW_RPC";
  vpId: string;
}
export interface ClientToServerMenuCellRPC {
  field: string;
  rpcName: string;
  rowKey: string;
  type: "VIEW_PORT_MENU_CELL_RPC";
  value: VuuColumnDataType;
  vpId: string;
}

export interface VuuRpcMenuSuccess<
  T extends VuuRpcMenuAction = VuuRpcMenuAction,
> {
  action: T;
  rpcName: string;
  type: "VIEW_PORT_MENU_RESP";
  vpId: string;
}

export interface VuuRpcMenuError {
  error: string;
  rpcName: string;
  type: "VIEW_PORT_MENU_REJ";
  vpId: string;
}

export declare type VuuDataRowDto = { [key: string]: VuuRowDataItemType };

export declare type VuuRpcAction = VuuRpcViewportAction | VuuRpcMenuAction;

export declare type VuuRpcViewportAction = {
  key?: string;
  msg?: string;
  type: "VP_RPC_FAILURE" | "VP_RPC_SUCCESS" | "VP_CREATE_SUCCESS";
};

export declare type VuuRpcMenuAction =
  | OpenDialogAction
  | CloseDialogAction
  | NoAction
  | ShowNotificationAction;

export declare type RawNumericType = "int" | "double";

export declare type StringNumericType =
  | "long"
  | "scaleddecimal2"
  | "scaleddecimal4"
  | "scaleddecimal6"
  | "scaleddecimal8";

export declare type VuuNumericType = RawNumericType | StringNumericType;

export declare type VuuColumnDataType =
  | VuuNumericType
  | "string"
  | "char"
  | "boolean"
  | "epochtimestamp"
  | "epochtimestampnano";

export declare type VuuMenuContext = "cell" | "row" | "grid" | "selected-rows";
export declare type VuuTable = {
  table: string;
  module: string;
};
export declare type VuuRange = {
  from: number;
  to: number;
};

export declare type VuuSortType = "A" | "D";

export declare type VuuSortCol = {
  column: string;
  sortType: VuuSortType;
};
export declare type VuuSort = {
  sortDefs: VuuSortCol[];
};
export declare type VuuFilter = {
  filter: string;
};
export interface VuuMenuItem {
  context: VuuMenuContext;
  filter: string;
  name: string;
  rpcName: string;
}

export interface VuuMenu {
  name: string;
  menus: (VuuMenuItem | VuuMenu)[];
}

export declare type VuuRowDataItemType = string | number | boolean;

/**
 * A value set by an edit. null clears the cell, which is allowed only in a
 * column that is not required.
 */
export declare type VuuEditValue = VuuRowDataItemType | null;

export declare type VuuGroupDepth = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
export declare type VuuGroupExpanded = true | false;
export declare type VuuGroupPath = string;
export declare type VuuGroupLeaf = true | false;
export declare type VuuGroupLabel = string;
export declare type VuuGroupCount = number;

export declare type VuuGroupDataRow = [
  VuuGroupDepth,
  VuuGroupExpanded,
  VuuGroupPath,
  VuuGroupLeaf,
  VuuGroupLabel,
  VuuGroupCount,
  ...data: VuuRowDataItemType[],
];

export declare type VuuDataRow = VuuRowDataItemType[];

export declare type VuuRow<
  T extends VuuDataRow | VuuGroupDataRow = VuuDataRow | VuuGroupDataRow,
> = {
  data: T;
  rowIndex: number;
  rowKey: string;
  sel: 0 | 1;
  ts: number;
  updateType: "U" | "D" | "SIZE";
  viewPortId: string;
  vpSize: number;
  vpVersion: string;
};
export declare type AggTypeSum = 1;
export declare type AggTypeAverage = 2;
export declare type AggTypeCount = 3;
export declare type AggTypeHigh = 4;
export declare type AggTypeLow = 5;
export declare type AggTypeDistinct = 6;
export declare type VuuAggType =
  | AggTypeSum
  | AggTypeAverage
  | AggTypeCount
  | AggTypeHigh
  | AggTypeLow
  | AggTypeDistinct;
export declare type VuuAggregation = {
  column: string;
  aggType: VuuAggType;
};

export interface VuuLink {
  fromColumn: string;
  toTable: string;
  toColumn: string;
}

export declare type VuuLinkDescriptor = {
  parentVpId: string;
  link: VuuLink;
};

/**
 * LinkDescriptor with label is not strictly part of the Vuu Protocol
 *
 * The Label is added by client code, if user has assigned a custom
 * Title to component bound to viewport.
 * The parentClientVpId is also added by client. This is needed as the
 * client vpId persists across sessions, whereas the server vpId does
 * not.
 */
export declare type LinkDescriptorWithLabel = VuuLinkDescriptor & {
  label?: string;
  parentClientVpId: string;
};

export declare type VuuColumns = string[];
export declare type VuuGroupBy = string[];
export interface ServerToClientHeartBeat {
  type: "HB";
  ts: number;
}

export declare type VuuTableList = Pick<VuuTableListResponse, "tables">;

// Menu Response Actions
/** The level of a notification sent by the server. */
export declare type ServerNotificationType = "Error" | "Warning" | "Info";

export interface ShowNotificationAction {
  type: "SHOW_NOTIFICATION_ACTION";
  message: string;
  /** Absent from servers that predate it; the notification is then a success. */
  notificationType?: ServerNotificationType;
  title?: string;
}

export interface OpenDialogAction {
  renderComponent?: string;
  type: "OPEN_DIALOG_ACTION";
  table: VuuTable;
}

export interface OpenComponentInDialogAction extends OpenDialogAction {
  renderComponent: string;
}

export interface NoAction {
  type: "NO_ACTION";
}
export interface CloseDialogAction {
  type: "CLOSE_DIALOG_ACTION";
}
