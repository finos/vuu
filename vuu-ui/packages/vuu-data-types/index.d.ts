import type { ColumnDescriptorsByName, Filter } from "@vuu-ui/vuu-filter-types";

export interface SetFilterOptions {
  columnsByName?: ColumnDescriptorsByName;
}
import type {
  LinkDescriptorWithLabel,
  NoAction,
  OpenDialogAction,
  RpcResultError,
  RpcResultSuccess,
  VuuAggregation,
  VuuColumnDataType,
  VuuColumns,
  VuuDataRowDto,
  VuuFilter,
  VuuGroupBy,
  VuuLinkDescriptor,
  VuuMenu,
  VuuRange,
  VuuRowDataItemType,
  VuuRpcViewportResponse,
  VuuSort,
  VuuTree,
  VuuTable,
  VuuRpcServiceRequest,
  VuuRpcMenuRequest,
  VuuRpcViewportRequest,
  VuuCreateVisualLink,
  VuuRemoveVisualLink,
  VuuTableList,
  VuuLoginSuccessResponse,
  SelectRequest,
  SelectResponse,
  SelectSuccessWithRowCount,
  VuuTableListRequest,
  VuuTableMetaRequest,
} from "@vuu-ui/vuu-protocol-types";
import type {
  ColumnDescriptor,
  ColumnTypeRendering,
  DataValueTypeDescriptor,
  LookupRenderer,
  ValueListRenderer,
} from "@vuu-ui/vuu-table-types";

// biome-ignore lint/suspicious/noExplicitAny: listeners take any event arguments
export declare type EmittedEvents = Record<string, (...args: any[]) => void>;

export declare interface IEventEmitter<Events extends EmittedEvents> {
  addListener<E extends keyof Events>(event: E, listener: Events[E]): void;
  emit<E extends keyof Events>(event: E, ...args: Parameters<Events[E]>): void;
  on<E extends keyof Events>(event: E, listener: Events[E]): void;
  removeListener<E extends keyof Events>(event: E, listener: Events[E]): void;
  removeAllListeners<E extends keyof Events>(event?: E): void;
}

export declare interface Range extends VuuRange {
  equals: (vuuRange: VuuRange) => boolean;
  reset: Range;
  withBuffer: VuuRange;
}

export declare type DataSourceConfigChanges = {
  aggregationsChanged: boolean;
  baseFilterChanged: boolean;
  columnsChanged: boolean;
  filterChanged: boolean;
  groupByChanged: boolean;
  sortChanged: boolean;
  treeChanged: boolean;
  visualLinkChanged: boolean;
};

/**
 * A value set by an edit in the UI. null clears the cell, which is allowed
 * only in a column that is not required. The Vuu server has no null: a
 * cleared cell is sent to the server as an empty string, and the server sends
 * an empty string for a cell with no value.
 */
export declare type EditValue = VuuRowDataItemType | null;

export declare type DataValueValidationSuccessResult = {
  ok: true;
};
export declare type DataValueValidationFailResult = {
  ok: false;
  messages: string[];
};
export declare type DataValueValidationResult =
  | DataValueValidationSuccessResult
  | DataValueValidationFailResult;

export declare type DataValueValidationChecker = (
  value: VuuRowDataItemType | undefined,
  phase: EditPhase | "*",
) => DataValueValidationResult;

export declare type EditRuleValidationSuccessResult = {
  ok: true;
};

export declare type EditRuleValidationFailResult = {
  ok: false;
  message: string;
};

export declare type EditRuleValidationResult =
  | EditRuleValidationSuccessResult
  | EditRuleValidationFailResult;

/**
 * EditRuleValidator is a function registered with component registry. It can then
 * be referenced in editRules applied to table columns or form fields.
 *
 * @returns value to indicate whether validation rule passed:
 * - true value passes validation
 * - false value fails validation
 * - string value fails validation, this message described failure
 */
export declare type EditRuleValidator = (
  editRule: EditValidationRule,
  value?: VuuRowDataItemType,
) => EditRuleValidationResult;

export declare type EditPhase = "commit" | "change";

/**
 * Edit validation functions (EditRuleValidator) must be registered with the component registry.
 * They can then be referenced by name from EditValidationRule(s)
 */
export interface EditValidationRule {
  /**
   * when is the rule applied
   * - 'commit' - when user commits change, e.g. by pressent ENTER (on an input), or TAB
   * - 'change' - for a text input, on every keystroke
   * */
  phase?: EditPhase;
  name: string;
  message?: string;
  value?: string;
}

export declare type DataValueTypeSimple =
  | "string"
  | "number"
  | "boolean"
  | "json"
  | DateTimeDataValueTypeSimple
  | DateDataValueTypeSimple
  | TimeDataValueTypeSimple
  | DecimalValueTypeSimple
  | "checkbox";

export declare type DataValueType =
  | DataValueTypeSimple
  | DataValueTypeDescriptor;

/** Time of day only, date component (if any) is not displayed */
export declare type TimeDataValueTypeSimple = "time";
/** Date and time of day */
export declare type DateTimeDataValueTypeSimple = "date/time";
/** Calendar date only, time of day (if any) is not displayed */
export declare type DateDataValueTypeSimple = "date";
/**
 * The DataValueTypeSimple values that identify a value as temporal. Can be used to
 * refine a numeric serverDataType (legacy) or the 'kind' of an epochtimestamp or
 * epochtimestampnano value.
 */
export declare type TemporalDataValueTypeSimple =
  | DateTimeDataValueTypeSimple
  | DateDataValueTypeSimple
  | TimeDataValueTypeSimple;
export declare type DecimalValueTypeSimple = "decimal" | "scaleddecimal";

export declare type DateTimeDataValueType =
  | DateTimeDataValueTypeSimple
  | DateDataValueTypeSimple
  | (Omit<DataValueTypeDescriptor, "name"> & {
      name: DateTimeDataValueTypeSimple | DateDataValueTypeSimple;
    });

export declare type TimeDataValueType =
  | TimeDataValueTypeSimple
  | (Omit<DataValueTypeDescriptor, "name"> & {
      name: TimeDataValueTypeSimple;
    });

export declare type TemporalDataValueType =
  | TemporalDataValueTypeSimple
  | (Omit<DataValueTypeDescriptor, "name"> & {
      name: TemporalDataValueTypeSimple;
    });

export declare type BulkEdit = "bulk" | false | "read-only";

/**
 * Controls whether a data value can be edited for row insertion and/or update.
 * A boolean applies the same permission to both operations.
 */
export declare type DataEditable =
  | boolean
  | {
      insert: boolean;
      update: boolean;
    };

/**
 * Requests a typeahead editor, which suggests values already present in the
 * table. Suits codes (currency, exchange), not free text.
 */
export interface TypeaheadEditor {
  name: "typeahead";
  /**
   * Allows a value that is not one of the suggestions. Without it, a value
   * typed in a table cell is committed only if the column has it already.
   * @default false
   */
  allowFreeText?: boolean;
  /**
   * 0 shows suggestions on focus, like a dropdown. Use 1 or more for columns
   * with many distinct values, so the user must type first.
   * @default 1
   */
  minCharacterCountToTriggerSuggestions?: 0 | 1 | 2 | 3;
}

/**
 * How a value is edited, in a table cell or a form field. Names a registered
 * cell editor (e.g. "input-cell", "checkbox-cell", "dropdown-cell") with any
 * options it needs, or requests a typeahead.
 */
export declare type DataValueEditor =
  | ColumnTypeRendering
  | LookupRenderer
  | ValueListRenderer
  | TypeaheadEditor;

export interface DataValueDescriptor {
  /**
   * Whether the value can be edited. On a server schema column, what the
   * server allows. On a client descriptor (e.g. a table column) it can only
   * narrow what the server allows.
   */
  editable?: DataEditable;
  /** How the value is edited, in a table cell or a form field. */
  editor?: DataValueEditor;
  /**
   There are three values for editableBulk. 
    - false user will not see these values when applying a bulk edit. 
    - "bulk" user can edit these values when applying a bulk edit. 
    - "read-only" user will see these values when applying a bulk edit, but not be allowed to edit them.
  */
  editableBulk?: BulkEdit;
  /** Display label for form fields, table column headings etc.  */
  label?: string;
  /** unique name for this data value */
  name: string;
  /** Whether the field is required or can be empty/nullable */
  required?: boolean;
  /**
   * Each row has its own value, so a value is never set on several rows at
   * once, as a cell block edit or a bulk edit would. A data source's key
   * column is always treated as unique.
   */
  unique?: boolean;
  /** The type defined on server for this data value */
  serverDataType?: VuuColumnDataType;
  /** Type hints for the UI that supplement the serverDataType */
  type?: DataValueType;
}

export declare type DateTimeDataValueDescriptor = Omit<
  DataValueDescriptor,
  "type"
> & {
  type: DateTimeDataValueType;
};

export declare type TimeDataValueDescriptor = Omit<
  DataValueDescriptor,
  "type"
> & {
  type: TimeDataValueType;
};

export interface DataSourceFilter extends VuuFilter {
  filterStruct?: Filter;
}

export interface NamedDataSourceFilter extends DataSourceFilter {
  id?: string;
  name?: string;
}

type RowIndex = number;
type RenderKey = number;
type IsLeaf = boolean;
type IsExpanded = boolean;
type Depth = number;
type ChildCount = number;
type RowKey = string;
export declare type IsSelected = number;
type Timestamp = number;
type IsNew = boolean;

export declare type DataSourceRow<
  T extends bigint | VuuRowDataItemType = VuuRowDataItemType,
> = [
  RowIndex,
  RenderKey,
  IsLeaf,
  IsExpanded,
  Depth,
  ChildCount,
  RowKey,
  IsSelected,
  Timestamp,
  IsNew,
  ...T[],
];

export declare type DataSourceRowWithBigint = DataSourceRow<
  bigint | VuuRowDataItemType
>;

export declare type DataSourceRowObject = {
  index: number;
  key: string;
  isGroupRow: boolean;
  isSelected: boolean;
  data: VuuDataRowDto;
};

export declare type DataSourceRowPredicate = (row: DataSourceRow) => boolean;

export interface MessageWithClientViewportId {
  clientViewportId: string;
}

export interface DataSourceAggregateMessage
  extends MessageWithClientViewportId {
  aggregations: VuuAggregation[];
  type: "aggregate";
}

export declare type DataUpdateMode = "batch" | "update" | "size-only";

export interface DataSourceClearMessage extends MessageWithClientViewportId {
  type: "viewport-clear";
}
export interface DataSourceDataMessage extends MessageWithClientViewportId {
  mode: DataUpdateMode;
  /**
   * this is needed by the ArrayDataSource, biut not currently used by VuuDataSource.
   * Suspect it will be valuable in any DtaSOurce and should eventually be made a
   * required field.
   */
  range?: VuuRange;
  rows?: DataSourceRow[];
  size?: number;
  type: "viewport-update";
}

export interface DataSourceDataSizeMessage extends MessageWithClientViewportId {
  mode: "size-only";
  size: number;
  type: "viewport-update";
}

export interface DataSourceDisabledMessage extends MessageWithClientViewportId {
  type: "disabled";
}

export interface DataSourceEnabledMessage extends MessageWithClientViewportId {
  type: "enabled";
}
export interface DataSourceFrozenMessage extends MessageWithClientViewportId {
  type: "frozen";
}

export interface DataSourceUnfrozenMessage extends MessageWithClientViewportId {
  type: "unfrozen";
}

export interface DataSourceColumnsMessage extends MessageWithClientViewportId {
  type: "columns";
  columns: VuuColumns;
}
export interface DataSourceFilterMessage extends MessageWithClientViewportId {
  type: "filter";
  filter: DataSourceFilter;
}
export interface DataSourceGroupByMessage extends MessageWithClientViewportId {
  type: "groupBy";
  groupBy: VuuGroupBy | undefined;
}

export interface DataSourceSetConfigMessage
  extends MessageWithClientViewportId {
  type: "config";
  config: WithFullConfig;
}

export interface DataSourceDebounceRequest extends MessageWithClientViewportId {
  type: "debounce-begin";
}

export interface DataSourceMenusMessage extends MessageWithClientViewportId {
  type: "vuu-menu";
  menu: VuuMenu;
}

export interface DataSourceSortMessage extends MessageWithClientViewportId {
  type: "sort";
  sort: VuuSort;
}

export interface DataSourceSubscribeFailedMessage
  extends MessageWithClientViewportId {
  type: "subscribe-failed";
  msg: string;
}

export interface DataSourceSubscribedMessage
  extends MessageWithClientViewportId {
  aggregations: VuuAggregation[];
  columns: VuuColumns;
  filterSpec: DataSourceFilter;
  groupBy: VuuGroupBy;
  range: VuuRange;
  /**
   * When subscribe was given selectedKeyValues and revealSelected, the index
   * of the first selected row, once revealed, so the client can scroll to it.
   */
  revealedRowIndex?: number;
  sort: VuuSort;
  tableSchema: Readonly<TableSchema>;
  type: "subscribed";
}

export interface DataSourceVisualLinkCreatedMessage
  extends MessageWithClientViewportId {
  colName: string;
  parentViewportId: string;
  parentColName: string;
  type: "vuu-link-created";
}

export interface DataSourceVisualLinkRemovedMessage
  extends MessageWithClientViewportId {
  type: "vuu-link-removed";
}

export interface DataSourceVisualLinksMessage
  extends MessageWithClientViewportId {
  type: "vuu-links";
  links: VuuLinkDescriptor[];
}

export declare type VuuFeatureMessage =
  | DataSourceMenusMessage
  | DataSourceVisualLinksMessage;

export declare type DataSourceConfigMessage =
  | DataSourceAggregateMessage
  | DataSourceColumnsMessage
  | DataSourceFilterMessage
  | DataSourceGroupByMessage
  | DataSourceSortMessage
  | DataSourceSetConfigMessage;

/**
 * Messages which are routed back to the DataSource
 */
export declare type DataSourceCallbackMessage =
  | DataSourceConfigMessage
  | DataSourceColumnsMessage
  | DataSourceDataMessage
  | DataSourceClearMessage
  | DataSourceDebounceRequest
  | DataSourceDisabledMessage
  | DataSourceEnabledMessage
  | DataSourceFrozenMessage
  | DataSourceUnfrozenMessage
  | DataSourceMenusMessage
  | DataSourceSubscribedMessage
  | DataSourceSubscribeFailedMessage
  | DataSourceVisualLinkCreatedMessage
  | DataSourceVisualLinkRemovedMessage
  | DataSourceVisualLinksMessage
  | WithRequestId<SelectSuccessWithRowCount>;

export declare type ConfigChangeColumnsMessage = {
  type: "columns";
  columns?: ColumnDescriptor[];
};

export declare type ConfigChangeMessage =
  | ConfigChangeColumnsMessage
  | DataSourceAggregateMessage
  | DataSourceFilterMessage
  | DataSourceGroupByMessage
  | DataSourceSortMessage
  | DataSourceVisualLinkCreatedMessage
  | DataSourceVisualLinkRemovedMessage;

export declare type ConfigChangeHandler = (msg: ConfigChangeMessage) => void;

export declare type SchemaColumn = {
  editable?: DataEditable;
  name: string;
  required?: boolean;
  serverDataType: VuuColumnDataType;
};

/**
 * session will be present for session tables only, in which case the table
 * name represents the 'archetype' table name.
 */
export declare type TableSchemaTable = VuuTable & {
  session?: string;
};

/**
 * Restrictions imposed by server on scrolling operations.
 */
export declare type RangeLimits = {
  maxRangeEnd: number;
  maxRangeWidth: number;
};

export declare type TableSchema = {
  columns: readonly SchemaColumn[];
  key: readonly string;
  rangeLimits?: RangeLimits;
  table: readonly TableSchemaTable;
};

/**
 * Described the configuration values that should typically be
 * persisted across sessions.
 */
export interface WithFullConfig {
  readonly aggregations: VuuAggregation[];
  readonly columns: VuuColumns;
  readonly filterSpec: DataSourceFilter;
  readonly groupBy: VuuGroupBy;
  readonly sort: VuuSort;
  /**
   * Shows rows as a parent-key tree. Exclusive with groupBy.
   * Experimental, local only: the Vuu server does not support tree yet.
   */
  readonly tree?: VuuTree;
}

export interface DataSourceConfig extends Partial<WithFullConfig> {
  visualLink?: LinkDescriptorWithLabel;
}

export interface WithGroupBy extends DataSourceConfig {
  groupBy: VuuGroupBy;
}
export interface WithFilter extends DataSourceConfig {
  filterSpec: DataSourceFilter;
}
export interface WithSort extends DataSourceConfig {
  sort: VuuSort;
}

export interface DataSourceConstructorProps
  extends WithBaseFilter<DataSourceConfig> {
  /**
   * If provided, these column names will always be included in subscription, even
   * if not directly requested, via columns property. Useful where columns may not
   * be required/wanted in table, but are required for other purposes, e.g to support
   * filters on columns not in rendered table.
   */
  autosubscribeColumns?: string[];
  bufferSize?: number;
  connectionId?: string;
  /**
   * The ConnectionManager connection to subscribe through. Defaults to the
   * default connection, the one `ConnectionManager.connect` opens.
   */
  connectionId?: string;
  /**
   * For datasources that support edit sessions, some services support an additional
   * column on session tables that will be used to return status information for a row
   * after an edit session is saved. Default is no additional column.
   */
  sessionTableMessageColumn?: string;
  /**
   * Describes the session (edit/import/export) table when it differs from `table`.
   * Applied internally by `createSessionDataSource` / `beginEditSession` whenever
   * a call does not supply its own `SessionDataSourceOverrides`.
   */
  session?: SessionDataSourceOverrides;
  suspenseProps?: DataSourceSuspenseProps;
  table: VuuTable;
  title?: string;
  url?: string;
  viewport?: string;
}

/**
 * The Vuu server a remote module connects to. Published by the remote in its
 * `config.json`, not by the module registry.
 */
/**
 * How the portal gets a Vuu token for a server:
 * - `token-exchange`: exchanges the portal's identity token (e.g. Keycloak)
 *   at `restUrl`.
 * - `vuu-login`: posts a username and password to `restUrl`, the Vuu
 *   server's own login endpoint (e.g. `/api/authn` of the Scala server).
 */
export type VuuServerAuthMode = "token-exchange" | "vuu-login";

export interface RemoteModuleConnection {
  /** Default `token-exchange`. */
  auth?: VuuServerAuthMode;
  connectionId: string;
  restUrl?: string;
  websocketUrl?: string;
}

export interface DataSourceSubscribeProps
  extends Partial<WithBaseFilter<WithFullConfig>> {
  viewport?: string;
  range?: Range;
  revealSelected?: boolean;
  selectedKeyValues?: string[];
  title?: string;
}

export declare type DataSourceSubscribeCallback = (
  message: DataSourceCallbackMessage,
) => void;
export declare type OptimizeStrategy = "none" | "throttle" | "debounce";

export declare type DataSourceEventHandler = (viewportId: string) => void;
export declare type RowSelectionEventHandler = (
  selectedRowCount: number,
) => void;

export declare type DataSourceConfigChangeHandler = (
  config: ConfigWithVisualLink,
  range: Range,
  confirmed?: boolean,
  configChanges?: DataSourceConfigChanges,
) => void;

export declare type RemoteUpdateHandler = (rows: DataSourceRow[]) => void;

export declare type DataSourceEvents = {
  busy: (busy: boolean) => void;
  config: DataSourceConfigChangeHandler;
  disabled: DataSourceEventHandler;
  enabled: DataSourceEventHandler;
  freeze: (isFrozen: boolean, freezeTimeStamp: number) => void;
  optimize: (optimize: OptimizeStrategy) => void;
  "page-count": (pageCount: number) => void;
  range: (range: Range) => void;
  resize: (size: number, maxScrollEnd?: number) => void;
  resumed: DataSourceEventHandler;
  "remote-update-during-local-edit": RemoteUpdateHandler;
  "row-selection": RowSelectionEventHandler;
  subscribed: (subscription: DataSourceSubscribedMessage) => void;
  unsubscribed: DataSourceEventHandler;
  suspended: DataSourceEventHandler;
  "title-changed": (id: string, title: string) => void;
  "visual-link-created": (message: DataSourceVisualLinkCreatedMessage) => void;
  "visual-link-removed": () => void;
};

/**
 * Controls how a row deletion is applied.
 * - `"soft"` - marks the row as pending deletion (e.g. sets `vuuMsg` to `"SOFT_DELETED"`)
 *   without removing it from the table. The deletion is only committed when the edit
 *   session ends with `saveChanges = true`.
 * - `"hard"` - removes the row from the table immediately and irreversibly.
 */
export declare type DeleteRowMode = "soft" | "hard";
export declare type DataSourceDeleteHandler = (
  key: string,
  mode?: DeleteRowMode,
) => Promise<true | string>;
export declare type DataSourceInsertHandler = (
  key: string,
  data: VuuDataRowDto,
) => Promise<true | string>;

export declare type RpcResponse =
  | MenuRpcResponse
  | VuuUIMessageInRPCEditReject
  | VuuUIMessageInRPCEditResponse
  | ViewportRpcResponse;

export declare type RpcResponseHandler = (
  response: Omit<VuuRpcResponse, "vpId">,
) => boolean;

export declare type RowSearchPredicate = (row: DataSourceRow) => boolean;

export declare type DataSourceStatus =
  | "disabled"
  | "disabling"
  | "enabled"
  | "enabling"
  | "initialising"
  | "subscribing"
  | "subscribed"
  | "suspended"
  | "unsubscribed";

/**
 * Given a Vuu Table and column, returns a list of sorted distinct values
 * for that column. Only first 10 values will ever be returned. User must
 * type additional text to narrow down values.
 */
export declare type SuggestionFetcher = (
  params: TypeaheadParams,
) => Promise<string[] | false>;
export declare type SuggestionProvider = () => SuggestionFetcher;

export interface TypeaheadSuggestionProvider {
  getTypeaheadSuggestions: (
    columnName: string,
    pattern?: string,
  ) => Promise<string[]>;
}

export declare type WithBaseFilter<T> = T & {
  baseFilterSpec?: DataSourceFilter;
};

export declare type DataSourceSuspenseProps = {
  escalateToDisable: boolean;
  escalateDelay?: number;
};

/** Controls which source rows are copied into a newly created session table. */
export declare type CopyOption = "All" | "Empty" | "Selected";

/** Controls the intended purpose of a created session table. */
export declare type SessionType = "edit" | "import" | "export";

/**
 * Wire-level values used by the legacy beginEditSession menu/server service.
 * Client edit lifecycles use CopyOption with createSessionDataSource instead.
 */
export declare type EditSessionMode =
  | "inline-all-rows"
  | "selected-rows"
  | "all-rows"
  | "empty-session-table";

/**
 * Describes an edit (session) table whose schema differs from the source (view) table.
 * When supplied, the session datasource is built from these values instead of inheriting
 * the source datasource config, which would otherwise reference view-only columns.
 *
 * `sessionTableName` and `columnsToCopy` are sent to the server with the
 * `createSessionTable` RPC; `beginEditSession` does not use them.
 */
export declare type SessionDataSourceOverrides = {
  /** Columns to subscribe to on the session table. */
  columns?: VuuColumns;
  /**
   * Source columns the server copies into the session table, or `"*"` for all
   * columns. Sent to the server as a comma-separated string. When omitted, the
   * server copies all source columns except vuuCreatedTimestamp,
   * vuuUpdatedTimestamp and vuuMsg.
   */
  columnsToCopy?: string[] | "*";
  /**
   * Name of the session table blueprint, registered by the server module,
   * that the server creates the session table from. When omitted, the server
   * uses `<sessionType>-<sourceTable>`, e.g. `edit-instruments`.
   */
  sessionTableName?: string;
  /** Expected session table. Used to validate the table returned by the server. */
  table?: VuuTable;
};

export interface DataSourceBase<
  T extends DataSourceRow | DataSourceRowWithBigint = DataSourceRow,
> extends IEventEmitter<DataSourceEvents>,
    Partial<TypeaheadSuggestionProvider> {
  addRow?: (
    rowData?: Record<string, VuuRowDataItemType>,
  ) => Promise<RpcResult> | undefined;
  deleteSelectedRows?: (mode?: DeleteRowMode) => Promise<RpcResult> | undefined;
  editCell?: (
    rowKey: string,
    column: string,
    value: EditValue,
  ) => Promise<RpcResult> | undefined;
  undoRowChange?: (key: string) => Promise<RpcResult> | undefined;
  /**
   * Create a session datasource by requesting the server to create a session table
   * via the `createSessionTable` RPC and wrapping the returned table.
   *
   * `overrides` (or, when not supplied, the datasource's `session` config) may
   * name the server-side session table blueprint (`sessionTableName`) and the
   * source columns to copy (`columnsToCopy`); each is sent to the server only
   * when present.
   *
   * `copyFrom` is a viewport on the same table whose rows are copied in
   * place of this one's, e.g. one without this viewport's filter. The
   * session datasource still takes its config from this datasource.
   */
  createSessionDataSource?: (
    copyOption: CopyOption,
    sessionType?: SessionType,
    overrides?: SessionDataSourceOverrides,
    copyFrom?: DataSource,
  ) => Promise<DataSource<T> | undefined>;
  /**
   * Legacy session creation API. Prefer createSessionDataSource for new servers.
   * `copyFrom` is as for createSessionDataSource.
   */
  beginEditSession?: (
    editSessionMode?: EditSessionMode,
    overrides?: SessionDataSourceOverrides,
    copyFrom?: DataSource,
  ) => Promise<DataSource<T> | undefined>;
  endEditSession?: (
    saveChanges?: boolean,
    force?: boolean,
  ) => Promise<RpcResult> | undefined;
  aggregations: VuuAggregation[];
  closeTreeNode: (keyOrIndex: string | number, cascade?: boolean) => void;
  columns: string[];
  config: WithBaseFilter<WithFullConfig>;
  /**
   * Applies a time filter to the viewport such that no new records created after the
   * freeze are sent to client. This makes client's view stable, even when large numbers
   * of new records are being created. The price is that view becomes stale. DataSource
   * implementation is not required to support this functionality.
   */
  freeze?: () => void;
  /**
   * Removes the 'freeze' filter. See 'freeze' above.
   */
  unfreeze?: () => void;
  /**
   * see 'freeze' above. true if 'freeze' has previoulsy been called.
   */
  isFrozen?: boolean;
  /**
   * True while the data source is busy with an operation that the user must
   * wait for, such as a change of groupBy the server has not yet applied, or
   * an operation passed to `whileBusy`. A Table shows its busy display and
   * does not respond to the user while its data source is busy. The `busy`
   * event is emitted each time this changes.
   */
  readonly busy: boolean;
  /**
   * Marks the data source busy until `operation` settles, e.g. an RPC call
   * whose result changes the rows. Operations may overlap. Returns a promise
   * that settles as `operation` does.
   */
  whileBusy: <T>(operation: Promise<T>) => Promise<T>;
  /**
   * see 'freeze' above. If frozen, the time at which freeze was applied.
   */
  freezeTimestamp?: number | undefined;
  select?: (selectRequest: Omit<SelectRequest, "vpId">) => void;

  isRemote?: boolean;
  status: DataSourceStatus;
  /**
   *
   * Similar to disable but intended for pauses of very short duration (default is 3 seconds). Although
   * the dataSource will stop sending messages until resumed, it will not disconnect from a  remote server.
   * It will preserve subscription to the remote server and continue to apply updates to cached data. It
   * just won't send updates through to the UI thread (until resumed). Useful in edge cases such as where a
   * component is dragged to a new location. When dropped, the component will be unmounted and very quickly
   * remounted by React. For the duration of this operation, we suspend updates . Updating an unmounted
   * React component would cause a React error.
   * If an suspend is requested and not resumed within 3 seconds, it will automatically be promoted to a disable,
   * unless escalateToDisable: false is specified. Further, the default escalation delay of 3 seconds can be
   * overridden with escalateDelay, which is a millissecond value.
   */
  suspend?: (escalateToDisable?: boolean, escalateDelay?: number) => void;
  resume?: (callback?: DataSourceSubscribeCallback) => void;
  /**
   * Returns true when this datasource is a transient session datasource
   * created by the supplied source datasource.
   */
  isSessionDataSourceOf?: (dataSource: DataSource) => boolean;

  deleteRow?: DataSourceDeleteHandler;
  /**
   * For a dataSource that has been previously disabled and is currently in disabled state , this will restore
   * the subscription to active status. Fresh data will be dispatched to client. The enable call optionally
   * accepts the same subscribe callback as subscribe. This allows a completely new instance of a component to
   * assume ownership of a subscription and receive all messages.
   * Should emit an enabled event
   */
  enable?: (callback?: DataSourceSubscribeCallback) => void;
  /**
   * Disables this subscription. A datasource will send no further messages until re-enabled. Example usage
   * might be for a component displayed within a set of Tabs. If user switches to another tab, the dataSource
   * of the component that is no longer visible can be disabled until it is made visible again.
   * Should emit a disabled event
   */
  disable?: () => void;
  baseFilter?: DataSourceFilter;

  /**
   * @deprecated use setFilter instead
   */
  filter: DataSourceFilter;

  /**
   * An alternative way to set the dataSource filter, passing in a Filter
   * (or ExtendedFilter) object. The real advantage to using this is the additional set
   * of capabilities the ExtendedFilter offers.
   * Eventually, this will replace the existing filter setter
   *
   * Filter clauses on temporal columns are serialized according to the column
   * type (see temporalFilterAsQuery), e.g a date '=' becomes a day range. Column
   * types are taken from the tableSchema, where available. Pass columnsByName
   * where columns are refined on the client (e.g a long column with type 'date/time'
   * or 'time', or a column with a time zone).
   */
  clearFilter?: () => void;
  setFilter?: (filter: Filter, options?: SetFilterOptions) => void;

  /**
   * Only implemented on JSON DataSource
   * @param depth
   * @param visibleOnly
   * @returns
   */
  getChildRows?: (rowKey: string) => T[];

  getRowAtIndex?: (rowIndex: number) => T | undefined;
  /**
   * Only implemented on JSON DataSource
   * @param depth
   * @param visibleOnly
   * @returns
   */
  getRowsAtDepth?: (depth: number, visibleOnly?: boolean) => T[];
  groupBy?: VuuGroupBy;
  insertRow?: DataSourceInsertHandler;
  links?: LinkDescriptorWithLabel[];
  maxRangeEnd?: number;
  menu?: VuuMenu;
  menuRpcCall: (
    rpcRequest: Omit<VuuRpcMenuRequest, "vpId">,
  ) => Promise<VuuRpcMenuResponse>;
  rpcRequest?: (
    request: Omit<VuuRpcServiceRequest, "context">,
  ) => Promise<RpcResultSuccess | RpcResultError>;
  openTreeNode: (keyOrIndex: string | number) => void;
  range: Range;
  readonly selectedRowsCount: number;
  sendBroadcastMessage?: (message: DataSourceBroadcastMessage) => void;
  /**
   * The session table, when it differs from `table`, as passed to the
   * constructor. Edit sessions are created from it.
   */
  readonly session?: SessionDataSourceOverrides;
  readonly size: number;
  sort: VuuSort;
  subscribe: (
    props: DataSourceSubscribeProps,
    callback: DataSourceSubscribeCallback,
  ) => Promise<void>;
  table?: VuuTable;
  readonly tableSchema?: TableSchema;
  /**
   * We allow a title because a context menu action can reference a target table, e.g. as a Visual Link target.
   * Users can edit titles on components. If so, and this is a table component, we will display this title in
   * the context menu rather than the underlying table name (which may not be unique within the layout)
   */
  title: string;
  unsubscribe: () => void;
  viewport?: string;
  visualLink?: LinkDescriptorWithLabel;
}

export declare type DataSource =
  | DataSourceBase
  | DataSourceBase<DataSourceRowWithBigint>;

export interface MenuRpcResponse<
  TAction extends MenuRpcAction = MenuRpcAction,
> {
  action: TAction;
  error?: string;
  requestId: string;
  rpcName: string;
  tableAlreadyOpen?: boolean;
  type: "VIEW_PORT_MENU_RESP";
}

export interface OpenDialogActionWithSchema extends OpenDialogAction {
  tableSchema?: TableSchema;
}

export declare type MenuRpcAction =
  | OpenDialogActionWithSchema
  | NoAction
  | ShowToastAction;

export interface ConnectionQualityMetrics {
  type: "connection-metrics";
  messagesLength: number;
}

export interface ServerProxySubscribeMessage extends WithFullConfig {
  bufferSize?: number;
  range: VuuRange;
  selectedIndexValues?: Selection;
  table: VuuTable;
  title?: string;
  viewport: string;
  visualLink?: LinkDescriptorWithLabel;
}

// export declare type VuuUIMessageInConnectionStatus = {
//   type: 'connection-status';
// };

export declare type VuuUIMessageInConnected = {
  loginResponse: VuuLoginSuccessResponse & { sessionId: string };
  type: "connected";
};

export declare type VuuUIMessageInConnectionFailed = {
  type: "connection-failed";
  reason: string;
};

export declare type VuuUIMessageInWorkerReady = {
  type: "ready";
};

export interface ViewportMessageIn {
  clientViewportId: string;
}

// TODO use generic to type result
export interface VuuUIMessageInRPC {
  action: unknown;
  error?: null | unknown;
  result: unknown;
  requestId: string;
  type: "RPC_RESPONSE";
}
export interface VuuUIMessageInTableList {
  requestId: string;
  type: "TABLE_LIST_RESP";
  tables: VuuTable[];
}
export interface VuuUIMessageInTableMeta {
  requestId: string;
  tableSchema: TableSchema;
  type: "TABLE_META_RESP";
}
export interface ViewportRpcResponse {
  action: VuuRpcViewportResponse["action"] & {
    // for SessionTable editing, we inject the schema after receiving server message
    // and before forwarding to UI
    tableSchema?: TableSchema;
  };
  requestId: string;
  rpcName?: string;
  type: "VIEW_PORT_RPC_RESPONSE";
}
export interface MenuRpcReject extends ViewportMessageIn {
  error?: string;
  requestId: string;
  rpcName?: string;
  type: "VIEW_PORT_MENU_REJ";
}

export interface VuuUIMessageInMenuRej {
  error: string;
  requestId: string;
  rpcName: string;
  type: "VIEW_PORT_MENU_REJ";
}

export declare type VuuUiMessageInRequestResponse =
  | VuuUIMessageInMenuRej
  | MenuRpcResponse
  | MenuRpcReject
  | VuuUIMessageInRPC
  | ViewportRpcResponse
  | VuuUIMessageInTableList
  | VuuUIMessageInTableMeta;

export declare type VuuUIMessageIn =
  | (VuuLoginSuccessResponse & { sessionId: string })
  | VuuUiMessageInRequestResponse
  | VuuUIMessageInConnected
  | VuuUIMessageInConnectionFailed
  | VuuUIMessageInWorkerReady;

export declare type WebSocketProtocol = string | string[] | undefined;

export interface VuuUIMessageOutConnect {
  protocol?: WebSocketProtocol;
  type: "connect";
  token: string;
  url: string;
  retryLimitDisconnect?: number;
  retryLimitStartup?: number;
}

export interface VuuUIMessageOutDisconnect {
  type: "disconnect";
}

export interface VuuUIMessageOutSubscribe extends ServerProxySubscribeMessage {
  type: "subscribe";
}

export interface VuuUIMessageOutUnsubscribe {
  type: "unsubscribe";
  viewport: string;
}

export interface VuuUIMessageOutDisableAllActive {
  type: "disable-all-active";
}
export interface VuuUIMessageOutEnableAllActive {
  type: "enable-all-active";
}

export interface VuuUIMessageOutSuspend {
  /**
   * suspend is purely a client-side mechanism to avoid sending
   * updates to ui thread. This is intended to be used whilst a component
   * is unmounted to avoid a react error, e.g during a drag drop operation.
   * Can be escalated to a disable operation which is serverside.
   * Default is true.
   */
  escalateToDisable?: boolean;
  /**
   * If escalteToDelay is enabled, the delay, in ms, before escaltion is invoked.
   */
  escalateDelay?: number;
  type: "suspend";
  viewport: string;
}

export interface ViewportMessageOut {
  viewport: string;
}

export interface RequestMessage {
  requestId: string;
}

export interface VuuUIMessageOutViewRange extends ViewportMessageOut {
  type: "setViewRange";
  range: {
    from: number;
    to: number;
  };
  /**
   * Client may have discarded rows it was previously sent, so send every row
   * in range, not just those new to the range.
   */
  resendRows?: boolean;
}
export interface VuuUIMessageOutCloseTreeNode extends ViewportMessageOut {
  index?: number;
  key?: string;
  type: "closeTreeNode";
}
export interface VuuUIMessageOutRemoveLink extends ViewportMessageOut {
  type: "removeLink";
}
export interface VuuUIMessageOutSetTitle extends ViewportMessageOut {
  title: string;
  type: "setTitle";
}

export interface VuuUIMessageOutFreeze extends ViewportMessageOut {
  type: "FREEZE_VP";
}
export interface VuuUIMessageOutUnfreeze extends ViewportMessageOut {
  type: "UNFREEZE_VP";
}
export interface VuuUIMessageOutDisable extends ViewportMessageOut {
  type: "disable";
}
export interface VuuUIMessageOutEnable extends ViewportMessageOut {
  type: "enable";
}
export interface VuuUIMessageOutOpenTreeNode extends ViewportMessageOut {
  index?: number;
  key?: string;
  type: "openTreeNode";
}
export interface VuuUIMessageOutResume extends ViewportMessageOut {
  type: "resume";
}

export interface VuuUIMessageOutSelect extends ViewportMessageOut {
  selected: Selection;
  type: "select";
}
export interface VuuUIMessageOutSelectAll extends ViewportMessageOut {
  type: "selectAll";
}
export interface VuuUIMessageOutSelectNone extends ViewportMessageOut {
  type: "selectNone";
}

export interface VuuUIMessageOutConfig extends ViewportMessageOut {
  config: WithFullConfig;
  type: "config";
}

export declare type VuuUIMessageOutViewport =
  | VuuUIMessageOutCloseTreeNode
  | VuuUIMessageOutConfig
  | VuuUIMessageOutFreeze
  | VuuUIMessageOutUnfreeze
  | VuuUIMessageOutDisable
  | VuuUIMessageOutEnable
  | VuuUIMessageOutOpenTreeNode
  | VuuUIMessageOutRemoveLink
  | VuuUIMessageOutResume
  | VuuUIMessageOutSetTitle
  | VuuUIMessageOutSuspend
  | VuuUIMessageOutViewRange;

export declare type WithRequestId<T> = T & { requestId: string };

export declare type VuuUIMessageOut =
  | VuuUIMessageOutConnect
  | VuuUIMessageOutDisconnect
  | VuuUIMessageOutDisableAllActive
  | VuuUIMessageOutEnableAllActive
  | VuuUIMessageOutSubscribe
  | VuuUIMessageOutUnsubscribe
  | VuuUIMessageOutViewport
  | WithRequestId<VuuTableListRequest | VuuTableMetaRequest>
  | SelectRequest;

export declare type ConnectOptions = {
  url: string;
  token: string;
  protocol?: WebSocketProtocol;
  /** Max number of reconnect attempts in the event of unsuccessful websocket connection at startup */
  retryLimitStartup?: number;
  /** Max number of reconnect attempts in the event of a disconnected websocket connection */
  retryLimitDisconnect?: number;
};

export declare type PostMessageToClientCallback = (
  msg: DataSourceCallbackMessage,
) => void;

export interface ServerAPI {
  destroy: (viewportId?: string) => void;
  getTableSchema: (table: VuuTable) => Promise<TableSchema>;
  getTableList: (module?: string) => Promise<VuuTableList>;
  // TODO its not really unknown
  rpcCall: <T = unknown>(
    msg:
      | VuuRpcServiceRequest
      | VuuRpcMenuRequest
      | VuuRpcViewportRequest
      | VuuCreateVisualLink
      | VuuRemoveVisualLink,
  ) => Promise<T>;
  select: (selectRequest: SelectRequest) => Promise<SelectResponse>;
  send: (message: VuuUIMessageOut) => void;
  subscribe: (
    message: ServerProxySubscribeMessage,
    callback: PostMessageToClientCallback,
  ) => void;
  unsubscribe: (viewport: string) => void;
}
