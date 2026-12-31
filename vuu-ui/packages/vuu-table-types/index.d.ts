import type { ValidationStatus } from "@salt-ds/core";
import type {
  DataValueDescriptor,
  DataValueTypeSimple,
  DataValueValidationChecker,
  EditValidationRule,
  EditValue,
} from "@vuu-ui/vuu-data-types";
import type { Filter } from "@vuu-ui/vuu-filter-types";
import type {
  RpcResult,
  SelectRequest,
  VuuAggType,
  VuuRowDataItemType,
  VuuSortType,
  VuuTable,
} from "@vuu-ui/vuu-protocol-types";
import type {
  ComponentType,
  CSSProperties,
  FunctionComponent,
  FunctionComponentElement,
  HTMLAttributes,
  MouseEvent,
  ReactNode,
  Ref,
} from "react";

export declare type DatePattern =
  | "yyyy-mm-dd"
  | "dd.mm.yyyy"
  | "dd/mm/yyyy"
  | "dd MMM yyyy"
  | "dd MMMM yyyy"
  | "mm/dd/yyyy"
  | "MMM dd, yyyy"
  | "MMMM dd, yyyy";

export declare type TimePattern = "hh:mm:ss" | "hh:mm:ss a" | "hh:mm:ss.ms";

export declare type DateTimePattern =
  | { date?: DatePattern; time: TimePattern }
  | { date: DatePattern; time?: TimePattern };

export declare type ColumnMoveHandler = (
  columnName: string,
  columns: ColumnDescriptor[],
) => void;

export declare type GroupToggleTarget = "toggle-icon" | "group-column";

export interface DataRowIntrinsicAttributes {
  readonly childCount: number;
  readonly depth: number;
  readonly index: number;
  readonly isExpanded: boolean;
  readonly isSelected: boolean;
  readonly isLeaf: boolean;
  readonly key: string;
  readonly renderIndex: number;
}

export interface DataRowOperations {
  hasColumn: (columnName: string) => boolean;
}

export declare type DataRowOperation = keyof DataRowOperations;

export declare type DataRowIntrinsicAttribute =
  keyof DataRowIntrinsicAttributes;

export declare type DataRow = DataRowIntrinsicAttributes &
  DataRowOperations &
  Record<string, VuuRowDataItemType>;

export declare type TableSelectionModel =
  | "none"
  | "single"
  | "single-no-deselect"
  | "checkbox"
  /**
   * User may need to temporarily disable selection. In order to avoid a layout shift
   * when checkboxes are removed, we have a 'checkbox-disabled' state, which means no
   * selection will be in effect, but we preserve placeholders for the checkboxes.
   */
  | "checkbox-disabled"
  | "extended";

export declare type TableHeading = { label: string; width: number };
export declare type TableHeadings = TableHeading[][];

export declare type ValueFormatter<T extends string | ReactElement = string> = (
  value: unknown,
) => T;

export interface EditEventState {
  columnName?: string;
  dataRow?: DataRow;
  editType?: EditType;
  isValid?: boolean;
  previousValue?: EditValue;
  value: EditValue;
}

export interface TableCellProps {
  className?: string;
  column: RuntimeColumnDescriptor;
  dataRow: DataRow;
  onClick?: (event: MouseEvent, column: RuntimeColumnDescriptor) => void;
  searchPattern?: Lowercase<string>;
}

export declare type EditType = "commit" | "change" | "cancel";

export declare type TableCellEditHandler<T extends EditType = EditType> = (
  editState: EditEventState,
  editPhase: T,
) => T extends "commit" ? Promise<RpcResult | undefined> : undefined;

/**
 * The area of the Table a row belongs to. Pinned rows (see TablePinnedRows)
 * are displayed above the scrolling body.
 */
export declare type TableRowArea = "pinned" | "body";

/**
 * Rows to be pinned above the scrolling body of a Table. The Table creates
 * a second data source for these rows, on the same Vuu table as the main
 * data source, and excludes them from the main data source.
 */
export interface TablePinnedRows {
  /**
   * Values of keyColumn for the rows to pin.
   */
  keys: string[] | number[];
  /**
   * The column that keys refer to. Defaults to the key column of the
   * table schema.
   */
  keyColumn?: string;
  /**
   * The maximum number of rows that will be pinned. Keys beyond this
   * limit are ignored, those rows remain in the body.
   * @default 5
   */
  maxPinnedRows?: number;
  /**
   * If more rows than this are pinned, the pinned area scrolls.
   * @default maxPinnedRows
   */
  maxVisibleRows?: number;
}

export declare type TableRowSelectHandler = (
  dataRow: DataRow | null,
  area?: TableRowArea,
) => void;
export declare type TableRowSelectHandlerInternal = (
  dataRow: DataRow | null,
) => void;

/**
 * Fired when user clicks a row, returning the row object (DataSourceRowObject)
 */
export declare type TableRowClickHandler = (
  evt: MouseEvent<HTMLDivElement>,
  row: DataRow,
  area?: TableRowArea,
) => void;

export declare type TableRowClickHandlerInternal = (
  evt: MouseEvent<HTMLDivElement>,
  dataRow: DataRow,
  rangeSelect: boolean,
  keepExistingSelection: boolean,
) => void;

export interface TableCellRendererProps extends TableCellProps {
  /**
   * has the value of this edit control been changed during the current edit session.
   * This can go from true to false if control is edited to revert a previous change
   * during same session. It will be undefined if the control has not been edited.
   */
  editedDuringCurrentSession?: boolean;
  onEdit?: TableCellEditHandler;
}

/**
 * static layout simply respects widths specified on column descriptors.
 * fit layout attempts to fit columns to available space, either stretching
 * or squeezing. manual indicates that user has resized one or more columns,
 * on what was originally a fit layout. Once this happens, no further auto
 * fitting will take place. Fit layout always respects max and min widths,
 */
export declare type ColumnLayout = "static" | "fit" | "manual";

export interface TableDisplayAttributes {
  /**
   * In the case of checkbox selection, allows width of checkbox columns to be specified
   */
  checkboxColumnWidth?: number;
  columnDefaultWidth?: number;
  columnFormatHeader?: "capitalize" | "uppercase";
  columnLayout?: ColumnLayout;
  columnSeparators?: boolean;
  rowSeparators?: boolean;
  /**
   * Selection Bookends style the left and right edge of a selection block.
   * They are optional, value currently defaults to 4.
   */
  selectionBookendWidth?: number;
  zebraStripes?: boolean;
}

export type TableDisplayAttributeChangeHandler = (
  displayAttributes: TableDisplayAttributes,
) => void;

/**
 * TableConfig describes the configuration used to render a Table. It is
 * a required prop for Table and provided initially by user. It can be
 * edited using Settings Editors (Table and Column) and can be persisted
 * across sessions.
 */
export declare type TableConfig = TableDisplayAttributes & {
  columns: readonly ColumnDescriptor[];
  rowClassNameGenerators?: string[];
};
export interface GridConfig extends TableConfig {
  headings: TableHeadings;
  selectionBookendWidth?: number;
}

// TODO tidy up this definition, currently split beween here and data-types
export declare type DataValueTypeDescriptor = {
  rules?: EditValidationRule[];
  formatting?: ColumnTypeFormatting;
  name: DataValueTypeSimple;
  renderer?:
    | ColumnTypeRendering
    | LookupRenderer
    | MappedValueTypeRenderer
    | ValueListRenderer;
};

export type RoundingRule = "truncate" | "round";

export declare type ColumnTypeFormatting = {
  alignOnDecimals?: boolean;
  decimals?: number;
  /**
   * Temporal values only. Number of sub-second digits to display when the
   * pattern includes a time component. Defaults to 0 for millisecond
   * timestamps (3 if the legacy 'hh:mm:ss.ms' pattern is used) and to 9
   * for nanosecond timestamps.
   */
  fractionalSecondDigits?: FractionalSecondDigits;
  /**
   * Temporal values only. Overrides the locale implied by the date pattern.
   * The pattern then determines the style of each field (numeric, short or
   * long month name), the locale determines field order and language.
   */
  locale?: string;
  roundingRule?: RoundingRule;
  pattern?: DateTimePattern;
  /**
   * Temporal values only. Time zone used to display (and edit/filter) the
   * value. 'local' (the default) or 'UTC' or any IANA time zone id.
   */
  timeZone?: string;
  useLocaleString?: boolean;
  zeroPad?: boolean;
};

export declare type FractionalSecondDigits = 0 | 3 | 6 | 9;

export declare type ColumnTypeValueMap = { [key: string]: string };

export declare type ListOption = {
  label: string;
  value: number | string;
};

/**
 * Descibes a custom cell renderer for a Table column
 */
export interface ColumnTypeRendering {
  associatedField?: string;
  // specific to Background renderer
  flashStyle?: "bg-only" | "arrow-bg" | "arrow";
  name: string;
  /** Serializable props passed to the registered cell renderer component. */
  componentProps?: Record<string, string | number | boolean>;
}
export interface MappedValueTypeRenderer {
  map: ColumnTypeValueMap;
}

export declare type LookupTableDetails = {
  labelColumn: string;
  table: VuuTable;
  valueColumn: string;
};
/**
 * This describes a serverside lookup table which will be bound to the edit control
 * for this column. The lookup table will typically have two columns, mapping a
 * numeric value to a User friendly display string.
 */
export interface LookupRenderer {
  name: string;
  lookup: LookupTableDetails;
}

export interface ValueListRenderer {
  name: string;
  values: string[];
}

export declare type ColumnTypeDescriptorCustomRenderer = {
  formatting?: ColumnTypeFormatting;
  name: DataValueTypeSimple;
  renderer: ColumnTypeRendering;
};

export interface FormattingSettingsProps<
  T extends ColumnDescriptor = ColumnDescriptor,
> {
  column: T;
  onChangeFormatting: (formatting: ColumnTypeFormatting) => void;
  /** 
   Triggered by a change to the ColumnDescriptor column type, which is
   not the same as ServerDataType and allows for a refinement of the
   latter. e.g a server data type of long may be further refined as
   a date/time value using the column descriptor type.
   */
  onChangeColumnType: (type: DataValueTypeSimple) => void;
}

export interface ColumnTypeWithValidationRules
  extends Omit<DataValueTypeDescriptor, "editRules"> {
  rules: EditValidationRule[];
}

export declare type ColumnSort = VuuSortType | number;

export declare type PinLocation = "left" | "right";

export declare type ColumnAlignment = "left" | "right";

export type RowAccessor = Record<string, unknown>;

/** This is a public description of a Column, defining all the
 * column attributes that can be defined by client. */
export interface ColumnDescriptor extends DataValueDescriptor {
  aggregate?: VuuAggType;
  align?: ColumnAlignment;
  /**
   * ColumnMenu is enabled across all columns with a Table prop 'showColumnHeaderMenus'.
   * This property can be used to disable this feature for a single column.
   */
  allowColumnHeaderMenu?: false;
  /**
   * Optional additional CSS className will be applied to column header and all table cells within column.
   */
  className?: string;
  /**
   * Allows custom content to be rendered into the column header. This will be an identifier.
   * The identifier will be used to retrieve content from the component registry. The componnet
   * yielded will be rendered into the column header.
   */
  colHeaderContentRenderer?: string;
  colHeaderLabelRenderer?: string;
  /** Whether this column should be included in file/CSV exports. Defaults to true. */
  exportable?: boolean;
  /** Formats a raw value for CSV export; optionally receives row context. Return value is still CSV-escaped. */
  exportFormatter?: (value: unknown, row: RowAccessor) => string;
  flex?: number;
  /**
   * Only used when the column is included in a grouby clause.
   * The icon will be displayed alongside the group label
   */
  getIcon?: (row: DataRow) => string | undefined;
  /**
   * Only used when the column is included in a groupby clause.
   * Content rendered at the end of the group cell, after the label, e.g
   * a count or status indicator.
   */
  getGroupAdornment?: (row: DataRow) => ReactNode;
  /**
   * Can this column be included in a groupBy operation ? Default is true.
   */
  groupable?: boolean;
  /**
   Optional additional level(s) of heading to display above label.
   May span multiple columns, if multiple adjacent columns declare
   same heading at same level.
  */
  heading?: string[];
  hidden?: boolean;
  isSystemColumn?: boolean;
  /**
   * A 'locked' column remains in a fixed position within the columns list. It
   * cannot be moved from this position by the user. Columns can only be locked
   * to one or other end of the columns list , i.e a column can be locked to the end
   * of the columns list or the begining. More than one column can be locked to
   * either end. Note: this is different from 'pin' in that locked columns can be
   * scrolled out of the viewport.
   */
  locked?: Exclude<PinLocation, "left"> | false;
  maxWidth?: number;
  minWidth?: number;
  /**
   * Pinned columns will 'stick' to the edge of the viewport, irrespective of their
   * position within the columns list. Their position(s) will not change even when
   * the viewport is scrolled horizontally. They can be pinned at the leading or
   * trailing viewport edge. More than one column can be pinned to each edge.
   */
  pin?: PinLocation | false;

  /**
   * A removeable column can be manually removed by user. The default value for this is true,
   * and is determined at the table level. The default can be set to false with the table prop
   * allowColumnRemoval. Whatever the table default, the removable prop on a column takes
   * precedence. Note: removal by user is only possible if a ColumnMenu is configured with the
   * appropriate menu item or the ColumnPicker is offered and allows column removal. The
   * intended purpose of this prop is to exclude certain columns from manual removal by the user,
   * even when removal is offered (via the menu or the columnPicker) for other columns.
   */
  removeable?: boolean;

  /**
   * A resizeable column can be manually resized by user. The default value for this is true,
   * and is determined at the table level. The default can be set to false with the table prop
   * allowColumnResizing. Whatever the table default, the resizeable prop on a column takes
   * precedence.
   */
  resizeable?: boolean;

  /**
   * Column and all cells will be rendered in selected state. This is different from row selection
   * and used purely to visually highlight a row. No data is actually selected.
   */
  selected?: boolean;
  sortable?: boolean;
  /**
   * 'client' columns are not directly associated with a dataSource column.
   * They are not validated against the dataSource to ensure data is included
   * in subscription.
   * They can be used with a custom renderer, e.g to render
   * action buttons. They do have access to the dataRow, so a custom renderer
   * can consume data from any column included in dataSource subscription.
   * Default is 'server'
   */
  source?: "client" | "server";

  status?: ValidationStatus;
  width?: number;
}

export interface ColumnDescriptorCustomRenderer
  extends Omit<ColumnDescriptor, "type"> {
  type: ColumnTypeDescriptorCustomRenderer;
}

/** This is an internal description of a Column that extends the public
 * definition with internal state values. */
export interface RuntimeColumnDescriptor extends ColumnDescriptor {
  align?: "left" | "right";
  ariaColIndex: number;
  /**
   * A custom Cell Renderer component, configured via the `type.renderer`
   */
  CellRenderer?: FunctionComponent<TableCellRendererProps>;
  HeaderCellContentRenderer?: FunctionComponent<
    Omit<HeaderCellProps, "id" | "index">
  >;
  HeaderCellLabelRenderer?: FunctionComponent<
    Omit<HeaderCellProps, "id" | "index">
  >;
  canStretch?: boolean;
  className?: string;
  clientSideEditValidationCheck?: DataValueValidationChecker;
  /**
   * Used to mark a column as non-draggable, e.g when pinned
   */
  draggable?: boolean;
  filter?: Filter;
  flex?: number;
  heading?: [...string[]];
  isGroup?: boolean;
  isSystemColumn?: boolean;
  label: string;
  marginLeft?: number;
  moving?: boolean;
  /** used only when column is a child of GroupColumn  */
  originalIdx?: number;
  /**
   * The offset from left or right where we want to pin the column
   */
  pinnedOffset?: number;
  /**
   * The total width of pinned columns, only required on the outermost pinned column
   */
  pinnedWidth?: number;
  resizeable?: boolean;
  resizing?: boolean;
  sortable?: boolean;
  sorted?: ColumnSort;
  valueFormatter: ValueFormatter;
  width: number;
}

export interface GroupColumnDescriptor extends RuntimeColumnDescriptor {
  columns: RuntimeColumnDescriptor[];
  groupConfirmed: boolean;
}

export interface Heading {
  collapsed?: boolean;
  key: string;
  hidden?: boolean;
  isHeading: true;
  label: string;
  name: string;
  resizeable?: boolean;
  resizing?: boolean;
  width: number;
}

// These are the actions that eventually get routed to the DataSource itself
export declare type DataSourceAction =
  | GridActionCloseTreeNode
  | GridActionGroup
  | GridActionOpenTreeNode
  | GridActionSort;

export declare type ScrollAction =
  | GridActionScrollEndHorizontal
  | GridActionScrollStartHorizontal;

export declare type GridAction =
  | DataSourceAction
  | ScrollAction
  | GridActionResizeCol
  | GridActionSelection;

export interface ColumnListPermissions {
  allowCalculatedColumns?: boolean;
  allowColumnSearch?: boolean;
  allowHideColumns?: boolean;
  allowRemoveColumns?: boolean;
  allowReorderColumns?: boolean;
  allowSelectAll?: boolean;
}

export interface TableSettingsPermissions {
  allowColumnLabelCase?: boolean;
  allowColumnDefaultWidth?: boolean;
  allowGridSeparators?: boolean;
}

/**
 * Describes the props for a Table Configuration Editor, for which
 * an implementation is provided in vuu-table-extras
 */
export interface TableSettingsProps {
  allowColumnLabelCase?: boolean;
  allowColumnDefaultWidth?: boolean;
  allowGridRowStyling?: boolean;
  availableColumns: readonly SchemaColumn[];
  onAddCalculatedColumn: () => void;
  onConfigChange: (config: TableConfig) => void;
  onDataSourceConfigChange: (dataSourceConfig: DataSourceConfig) => void;
  onNavigateToColumn?: (columnName: string) => void;
  tableConfig: TableConfig;
  permissions?: TableSettingsPermissions | boolean;
}

export interface ColumnMenuPermissions {
  allowSort?: boolean;
  allowGroup?: boolean;
  allowAggregation?: boolean;
  allowHide?: boolean;
  allowRemove?: boolean;
  allowPin: boolean;
}

export declare type ShowColumnHeaderMenus = boolean | ColumnMenuPermissions;

export declare type DefaultColumnConfiguration = <T extends string = string>(
  tableName: T,
  columnName: string,
) => Partial<ColumnDescriptor> | undefined;

export declare type DefaultTableConfiguration = (
  vuuTable?: VuuTable,
) => Partial<Omit<TableConfig, "columns">> | undefined;

export declare type ResizePhase = "begin" | "resize" | "end";

export declare type TableColumnResizeHandler = (
  phase: ResizePhase,
  columnName: string,
  width?: number,
) => void;

export interface BaseRowProps {
  ariaRole?: string;
  ariaRowIndex?: number;
  className?: string;
  columns: RuntimeColumnDescriptor[];
  style?: CSSProperties;
  /**
   * In a virtualized row, the total width of leading columns not rendered (as
   * virtualization optimisation)
   */
  virtualColSpan?: number;
}

export interface RowProps extends BaseRowProps {
  dataRow: DataRow;
  /**
   * Set when rows can be dragged. A custom Row must attach it to its root
   * element, along with tabIndex.
   */
  ref?: Ref<HTMLDivElement>;
  tabIndex?: number;
  groupToggleTarget?: GroupToggleTarget;
  highlighted?: boolean;
  /**
   * False when isRowSelectable has been provided to Table and returns false for this row.
   * Row will receive a `vuuTableRow-noSelect` CSS class.
   */
  isSelectable?: boolean;
  offset: number;
  onCellEdit?: CellEditHandler;
  onClick?: TableRowClickHandlerInternal;
  onToggleGroup?: (row: DataSourceRow, column: RuntimeColumnDescriptor) => void;
  searchPattern: Lowercase<string>;
  showBookends?: boolean;
  /**
   * When the data source shows its rows as a parent-key tree, the column
   * rendered as the tree, with indent and toggle.
   * Experimental, local only: the Vuu server does not support tree yet.
   */
  treeColumnName?: string;
  zebraStripes?: boolean;
}

/**
 * How a Table takes part in row drag and drop.
 * - `drag-copy`: rows can be dragged out of the table, the table is unchanged.
 * - `drop-only`: rows dragged from another table can be dropped on this one.
 *
 * Both tables must be within the same DragDropProvider.
 */
export declare type TableDragDropMode = "drag-copy" | "drop-only";

export interface TableRowDrop {
  /** The row that was dragged. */
  row: DataRow;
  /** The id of the Table it was dragged from. */
  sourceTableId: string;
}

export declare type TableRowDropHandler = (drop: TableRowDrop) => void;

export interface HeaderCellProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "id" | "onClick"> {
  allowDragColumnHeader?: boolean;
  allowSelectAll?: boolean;
  allRowsSelected?: boolean;
  classBase?: string;
  column: RuntimeColumnDescriptor;
  id: string;
  index: number;
  onCheckBoxColumnHeaderClick?: () => void;
  onClick?: (evt: React.MouseEvent | React.KeyboardEvent) => void;
  onResize?: TableColumnResizeHandler;
  showColumnHeaderMenus?: ShowColumnHeaderNMenus;
}

export interface TableConfigCalculatedColumnAdded {
  type: "calculated-column-added";
  column: ColumnDescriptor;
}
export interface TableConfigColumnAdded {
  type: "column-added";
  column: ColumnDescriptor;
}
export interface TableConfigColumnMoved {
  type: "column-moved";
  columnName: string;
  columns: ColumnDescriptor[];
}
export interface TableConfigColumnRemoved {
  type: "column-removed";
  column: ColumnDescriptor;
}
export interface TableConfigColumnResized {
  type: "column-resized";
  column: ColumnDescriptor;
  width: number;
}
/**
 * All columns replaced, e.g. when a different column set is shown.
 */
export interface TableConfigColumnsReplaced {
  type: "columns-replaced";
  columns: ColumnDescriptor[];
}
/**
 * More than one column resized at once, e.g. by auto-sizing all columns.
 */
export interface TableConfigColumnsResized {
  type: "columns-resized";
  columns: ColumnDescriptor[];
}
export interface TableConfigColumnsHidden {
  type: "columns-hidden";
  columns: ColumnDescriptor[];
}

export interface TableConfigColumnPinned {
  type: "column-pinned";
  column: ColumnDescriptor;
}
export interface TableConfigSettingsPanel {
  type: "settings-panel";
}

export declare type TableConfigChangeType =
  | TableConfigCalculatedColumnAdded
  | TableConfigColumnAdded
  | TableConfigColumnMoved
  | TableConfigColumnRemoved
  | TableConfigColumnResized
  | TableConfigColumnsResized
  | TableConfigColumnPinned
  | TableConfigColumnsHidden
  | TableConfigColumnsReplaced
  | TableConfigSettingsPanel;

export declare type TableConfigChangeHandler = (
  config: TableConfig,
  configChangeType: TableConfigChangeType,
) => void;

export declare type CustomHeaderComponent = ComponentType<BaseRowProps>;
export declare type CustomHeaderElement =
  FunctionComponentElement<BaseRowProps>;
export declare type CustomHeader = CustomHeaderComponent | CustomHeaderElement;

/**
 * The row and column index positions of a table cell
 * [rowIndex, colIndex]
 */
export declare type CellPos = [number, number];

/**
 * A callback prop, called when a custom row action is invoked. This will
 * typically be from a button rendered within a row cell
 */
export declare type RowActionHandler<T extends string = string> = (
  rowActionId: T,
  dataRow: DataRow,
) => void;

export declare type TableMenuLocation = "grid" | "header" | "filter";

export interface TableContextMenuOptions {
  column: ColumnDescriptor;
  columns?: ColumnDescriptor[];
  dataRow: DataRow;
  selectedRows: DataRow[];
  viewport?: string;
}

export interface TableContextMenuDef {
  menuBuilder: MenuBuilder<TableMenuLocation, TableContextMenuOptions>;
  menuActionHandler: MenuActionHandler;
}

export declare type SelectionChange = Omit<SelectRequest, "vpId">;
export declare type SelectionChangeHandler = (
  selectionChange: SelectionChange,
  area?: TableRowArea,
) => void;

export interface ColumnPinAction {
  type: "pinColumn";
  column: ColumnDescriptor;
  pin: PinLocation | false;
}

export interface ColumnHideAction {
  type: "hideColumn";
  column: ColumnDescriptor;
}
export interface ColumnRemoveAction {
  type: "removeColumn";
  column: ColumnDescriptor;
}

/**
 * Size a column to its widest rendered cell, header included. Rows and
 * columns that are not rendered are not measured.
 */
export interface ColumnAutoSizeAction {
  type: "autoSizeColumn";
  column: ColumnDescriptor;
}
/**
 * Size every resizeable column to its widest rendered cell, as
 * ColumnAutoSizeAction does for one column.
 */
export interface ColumnAutoSizeAllAction {
  type: "autoSizeAllColumns";
}

export type ColumnDisplayAction =
  | ColumnAutoSizeAction
  | ColumnAutoSizeAllAction
  | ColumnPinAction
  | ColumnHideAction
  | ColumnRemoveAction;
