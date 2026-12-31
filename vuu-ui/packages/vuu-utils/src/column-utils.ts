import type {
  DataSourceRow,
  DataValueDescriptor,
  DataValueType,
  DataValueTypeSimple,
  DateTimeDataValueDescriptor,
  SchemaColumn,
  TableSchema,
  TimeDataValueDescriptor,
} from "@vuu-ui/vuu-data-types";
import type {
  VuuAggType,
  VuuAggregation,
  VuuColumnDataType,
  VuuDataRowDto,
  VuuGroupBy,
  VuuSort,
} from "@vuu-ui/vuu-protocol-types";
import type {
  ColumnAlignment,
  ColumnDescriptor,
  ColumnLayout,
  ColumnTypeFormatting,
  ColumnTypeRendering,
  ColumnTypeWithValidationRules,
  DataRow,
  DataValueTypeDescriptor,
  DefaultColumnConfiguration,
  GroupColumnDescriptor,
  LookupRenderer,
  MappedValueTypeRenderer,
  PinLocation,
  RuntimeColumnDescriptor,
  TableCellRendererProps,
  TableConfig,
  TableHeading,
  TableHeadings,
  ValueListRenderer,
} from "@vuu-ui/vuu-table-types";
import type { CSSProperties, ReactNode } from "react";
import { moveItem } from "./array-utils";
import { getTemporalInfo } from "./date/temporal";
import { queryClosest } from "./html-utils";

/**
 * ColumnMap provides a lookup of the index position of a data item within a row
 * by column name.
 */
export interface ColumnMap {
  [columnName: string]: number;
}

export interface ReverseColumnMap {
  [columnIndex: number]: string;
}

export const NO_HEADINGS: TableHeadings = [];

const SORT_ASC = "asc";
const DEFAULT_COL_WIDTH = 100;
const DEFAULT_MAX_WIDTH = 250;
const DEFAULT_MIN_WIDTH = 50;
// const DEFAULT_FLEX = 0;

export type SortCriteriaItem = string | [string, "asc"]; // TODO where is 'desc'?

export const AggregationType: { [key: string]: VuuAggType } = {
  Average: 2,
  Count: 3,
  Distinct: 6,
  Sum: 1,
  High: 4,
  Low: 5,
};

export function mapSortCriteria(
  sortCriteria: SortCriteriaItem[],
  columnMap: ColumnMap,
  metadataOffset = 0,
): [number, "asc"][] {
  return sortCriteria.map((s) => {
    if (typeof s === "string") {
      return [columnMap[s] + metadataOffset, "asc"];
    } else if (Array.isArray(s)) {
      const [columnName, sortDir] = s;
      return [columnMap[columnName] + metadataOffset, sortDir || SORT_ASC];
    } else {
      throw Error("columnUtils.mapSortCriteria invalid input");
    }
  });
}

const numericTypes = ["int", "long", "double"];
export const getDefaultAlignment = (
  serverDataType?: VuuColumnDataType,
): ColumnAlignment =>
  serverDataType === undefined
    ? "left"
    : numericTypes.includes(serverDataType)
      ? "right"
      : "left";

export type EditOperation = "insert" | "update";

export const isDataValueEditable = (
  dataDescriptor: Pick<DataValueDescriptor, "editable">,
  operation: EditOperation,
  defaultValue = false,
) => {
  const { editable = defaultValue } = dataDescriptor;
  return typeof editable === "object" ? editable[operation] : editable === true;
};

export const getRuntimeColumnWidth = (
  col: ColumnDescriptor,
  runtimeColumns: RuntimeColumnDescriptor[],
) => {
  const runtimeColumn = runtimeColumns.find(({ name }) => name === col.name);
  if (runtimeColumn) {
    return runtimeColumn.width;
  } else {
    return DEFAULT_COL_WIDTH;
  }
};

// Save the current runtime column widths into the table column config. We do this
// when user has manually resized a column under a fit layout. From this point,
// layout becomes manual - there will be no further automatic column sizing.
export const applyRuntimeColumnWidthsToConfig = (
  tableConfig: TableConfig,
  columns: RuntimeColumnDescriptor[],
): TableConfig => {
  // Runtime columns may include synthetic columns (group column, checkbox
  // column) that must never be written back to config, so we update the
  // config columns rather than deriving config from runtime columns.
  const runtimeColumns = columns.flatMap((column) =>
    isGroupColumn(column) ? column.columns : column,
  );
  return {
    ...tableConfig,
    columns: tableConfig.columns.map((column) => ({
      ...column,
      width:
        runtimeColumns.find(({ name }) => name === column.name)?.width ??
        column.width ??
        DEFAULT_COL_WIDTH,
    })),
    columnLayout: "manual",
  };
};

export const isValidColumnAlignment = (v: string): v is ColumnAlignment =>
  v === "left" || v === "right";

export const isValidPinLocation = (v: string): v is PinLocation =>
  v === "left" || v === "right";

export type CalculatedColumn = {
  name: string;
  expression: string;
  serverDataType: VuuColumnDataType;
};

const VUU_COLUMN_DATA_TYPES: (string | undefined | null)[] = [
  "long",
  "double",
  "int",
  "string",
  "char",
  "boolean",
  "scaleddecimal2",
  "scaleddecimal4",
  "scaleddecimal6",
  "scaleddecimal8",
  "epochtimestamp",
  "epochtimestampnano",
];

export const isVuuColumnDataType = (
  value: string | undefined | null,
): value is VuuColumnDataType => VUU_COLUMN_DATA_TYPES.includes(value);

export const fromServerDataType = (
  serverDataType: VuuColumnDataType,
): DataValueTypeSimple => {
  switch (serverDataType) {
    case "double":
    case "int":
    case "long":
      return "number";
    case "boolean":
      return "boolean";
    case "epochtimestamp":
    case "epochtimestampnano":
      return "date/time";
    default:
      return "string";
  }
};

/**
 * Returns true if serverDataType is epochtimestampnano. Note: prefer
 * getTemporalInfo, which describes encoding, kind and time zone.
 */
export const isNanoTimestampColumn = ({
  serverDataType,
}: DataValueDescriptor) => serverDataType === "epochtimestampnano";

/**
 * Returns true if serverDataType is epochtimestamp or epochtimestampnano.
 * Note: this does not recognise legacy columns (long with a date/time type),
 * use isTemporalColumn for that.
 */
export const isTimestampColumn = (column: DataValueDescriptor) =>
  column.serverDataType === "epochtimestamp" || isNanoTimestampColumn(column);

/**
 * Returns true for any column holding a temporal value, see getTemporalInfo.
 */
export const isTemporalColumn = (column?: DataValueDescriptor) =>
  getTemporalInfo(column) !== undefined;

/**
 * Numeric columns, excluding those that hold temporal values.
 */
export const isNumericColumn = (column: ColumnDescriptor) => {
  const { serverDataType, type } = column;
  if (isTemporalColumn(column)) {
    return false;
  }
  if (
    serverDataType === "int" ||
    serverDataType === "long" ||
    serverDataType === "double"
  ) {
    return true;
  }
  if (typeof type === "string") {
    return type === "number";
  }
  if (typeof type?.name === "string") {
    return type?.name === "number";
  }

  return false;
};

/**
 * Checks the 'type' only, returns true for 'date/time' (or 'date').
 * @deprecated use getTemporalInfo or isDateTimeDataValue
 */
export const isDateTimeDataType = (
  column: DataValueDescriptor,
): column is DateTimeDataValueDescriptor => {
  const typeName = isTypeDescriptor(column.type)
    ? column.type.name
    : column.type;
  return typeName === "date/time" || typeName === "date";
};

/**
 * Checks the 'type' only, returns true for 'time'.
 * @deprecated use getTemporalInfo or isTimeDataValue
 */
export const isTimeDataType = (
  column: DataValueDescriptor,
): column is TimeDataValueDescriptor =>
  (isTypeDescriptor(column.type) ? column.type.name : column.type) === "time";

/**
 * Temporal value of kind 'datetime' or 'date' (i.e has a meaningful date component)
 */
export const isDateTimeDataValue = (column?: DataValueDescriptor) => {
  const kind = getTemporalInfo(column)?.kind;
  return kind === "datetime" || kind === "date";
};

/**
 * Temporal value of kind 'time' (time of day)
 */
export const isTimeDataValue = (
  column?: DataValueDescriptor,
): column is TimeDataValueDescriptor =>
  getTemporalInfo(column)?.kind === "time";

/**
 * A time column is edited/filtered with millisecond precision if its
 * formatting pattern includes milliseconds.
 */
export const isTimeDataValueWithMilliseconds = (
  column?: ColumnDescriptor,
): column is TimeDataValueDescriptor =>
  isTimeDataValue(column) &&
  isTypeDescriptor(column.type) &&
  column.type.formatting?.pattern?.time === "hh:mm:ss.ms";

export const isPinned = (column: ColumnDescriptor) =>
  typeof column.pin === "string";

export const hasHeadings = (column: ColumnDescriptor) =>
  Array.isArray(column.heading) && column.heading.length > 0;

export const isResizing = (column: RuntimeColumnDescriptor) => column.resizing;

export const isTextColumn = ({ serverDataType }: ColumnDescriptor) =>
  serverDataType === undefined
    ? false
    : serverDataType === "char" || serverDataType === "string";

/**
 * True when the named column in tableSchema holds text (string or char).
 * A column not found in the schema is treated as text.
 */
export const isTextColumnInSchema = (
  tableSchema: TableSchema,
  columnName: string,
) => {
  const column = tableSchema.columns.find((col) => col.name === columnName);
  return column === undefined || isTextColumn(column);
};

export const toColumnDescriptor = (
  name: string,
  serverDataType?: ColumnDescriptor["serverDataType"],
): ColumnDescriptor => ({
  name,
  serverDataType,
});

/**
 *
 */
export const isTypeDescriptor = (
  type?: DataValueType,
): type is DataValueTypeDescriptor =>
  typeof type !== "undefined" && typeof type !== "string";

const EMPTY_COLUMN_MAP = {} as const;

export const isColumnTypeRenderer = (
  renderer?: unknown,
): renderer is ColumnTypeRendering =>
  typeof (renderer as ColumnTypeRendering)?.name !== "undefined";

export const hasCustomRenderer = (
  type?: DataValueType,
): type is DataValueTypeDescriptor =>
  isTypeDescriptor(type) && isColumnTypeRenderer(type.renderer);

export const isLookupRenderer = (
  renderer?: unknown,
): renderer is LookupRenderer =>
  typeof (renderer as LookupRenderer)?.name !== "undefined" &&
  "lookup" in (renderer as LookupRenderer);

export const isValueListRenderer = (
  renderer?: unknown,
): renderer is ValueListRenderer =>
  typeof (renderer as ValueListRenderer)?.name !== "undefined" &&
  Array.isArray((renderer as ValueListRenderer).values);

export const hasValidationRules = (
  type?: DataValueType,
): type is ColumnTypeWithValidationRules =>
  isTypeDescriptor(type) && Array.isArray(type.rules) && type.rules.length > 0;

export const isMappedValueTypeRenderer = (
  renderer?: unknown,
): renderer is MappedValueTypeRenderer =>
  renderer !== undefined &&
  typeof (renderer as MappedValueTypeRenderer)?.map !== "undefined";

export function buildColumnMap(
  columns?: readonly (ColumnDescriptor | SchemaColumn | string)[],
): ColumnMap {
  const start = metadataKeys.count;
  if (columns) {
    return columns.reduce((map, column, i) => {
      if (typeof column === "string") {
        map[column] = start + i;
      } else {
        map[column.name] = start + i;
      }
      return map;
    }, {} as ColumnMap);
  } else {
    return EMPTY_COLUMN_MAP;
  }
}

export function projectUpdates(updates: number[]): number[] {
  const results: number[] = [];
  const metadataOffset = metadataKeys.count - 2;
  for (let i = 0; i < updates.length; i += 3) {
    results[i] = updates[i] + metadataOffset;
    results[i + 1] = updates[i + 1];
    results[i + 2] = updates[i + 2];
  }
  return results;
}

const KEY = 6;

export const metadataKeys = {
  IDX: 0,
  RENDER_IDX: 1,
  IS_LEAF: 2,
  IS_EXPANDED: 3,
  DEPTH: 4,
  COUNT: 5,
  KEY,
  SELECTED: 7,
  TIMESTAMP: 8,
  IS_NEW: 9,
  count: 10,
  // TODO following only used in datamodel
  PARENT_IDX: "parent_idx",
  IDX_POINTER: "idx_pointer",
  FILTER_COUNT: "filter_count",
  NEXT_FILTER_IDX: "next_filter_idx",
} as const;

// This method mutates the passed columns array
const insertColumn = (
  columns: RuntimeColumnDescriptor[],
  column: RuntimeColumnDescriptor,
) => {
  const { originalIdx } = column;
  if (typeof originalIdx === "number") {
    for (let i = 0; i < columns.length; i++) {
      const { originalIdx: colIdx = -1 } = columns[i];
      if (colIdx > originalIdx) {
        columns.splice(i, 0, column);
        return columns;
      }
    }
  }
  columns.push(column);
  return columns;
};

export const flattenColumnGroup = (
  columns: RuntimeColumnDescriptor[],
): RuntimeColumnDescriptor[] => {
  if (columns[0]?.isGroup) {
    const [groupColumn, ...nonGroupedColumns] = columns as [
      GroupColumnDescriptor,
      ...RuntimeColumnDescriptor[],
    ];
    groupColumn.columns.forEach((groupColumn) => {
      insertColumn(nonGroupedColumns, groupColumn);
    });
    // the non grouped columns are indexed after the group column, so every
    // visible column is indexed again in its restored position
    let colIndex = 1;
    return nonGroupedColumns.map((column) => {
      const ariaColIndex = column.hidden ? -1 : colIndex++;
      return column.ariaColIndex === ariaColIndex
        ? column
        : { ...column, ariaColIndex };
    });
  } else {
    return columns;
  }
};

export function extractGroupColumn({
  availableWidth,
  columns,
  groupBy,
  confirmed = true,
}: ColumnGroupProps): [
  GroupColumnDescriptor | null,
  RuntimeColumnDescriptor[],
] {
  if (groupBy && groupBy.length > 0) {
    const flattenedColumns = flattenColumnGroup(columns);
    // Note: groupedColumns will be in column order, not groupBy order
    const [groupedColumns, rest] = flattenedColumns.reduce<
      [RuntimeColumnDescriptor[], RuntimeColumnDescriptor[]]
    >(
      (result, column, i) => {
        const [g, r] = result;
        if (groupBy.includes(column.name)) {
          g.push({
            ...column,
            originalIdx: i,
          });
        } else {
          r.push(column);
        }

        return result;
      },
      [[], []],
    );
    if (groupedColumns.length !== groupBy.length) {
      throw Error(
        `extractGroupColumn: no column definition found for all groupBy cols ${JSON.stringify(
          groupBy,
        )} `,
      );
    }

    const groupOnly = rest.length === 0;

    const groupCount = groupBy.length;
    const groupCols: RuntimeColumnDescriptor[] = groupBy.map((name, idx) => {
      // Keep the cols in same order defined on groupBy
      const column = groupedColumns.find(
        (col) => col.name === name,
      ) as RuntimeColumnDescriptor;
      return {
        ...column,
        groupLevel: groupCount - idx,
      };
    });

    const width = groupOnly
      ? availableWidth
      : Math.min(
          availableWidth,
          groupCols.map((c) => c.width).reduce((a, b) => a + b) + 100,
        );

    const groupCol = {
      ariaColIndex: 1,
      columns: groupCols,
      heading: ["group-col"],
      isGroup: true,
      groupConfirmed: confirmed,
      name: "group-col",
      width,
    } as GroupColumnDescriptor;

    const withAdjustedAriaIndex: RuntimeColumnDescriptor[] = [];
    let colIndex = 2;
    for (const column of rest) {
      withAdjustedAriaIndex.push({
        ...column,
        ariaColIndex: column.hidden ? -1 : colIndex,
      });
      if (!column.hidden) {
        colIndex += 1;
      }
    }

    return [groupCol, withAdjustedAriaIndex];
  }
  return [null, flattenColumnGroup(columns)];
}

export const isGroupColumn = (
  column: RuntimeColumnDescriptor,
): column is GroupColumnDescriptor => column.isGroup === true;

/**
 *  groupConfirmed is currently the only 'pending' attribute we use. A
 * value of true is only reset by a follow-up value of false. Intermediary
 * values of undefined are discounted.
 */
export const checkConfirmationPending = (previousConfig?: {
  columns: RuntimeColumnDescriptor[];
}) => {
  if (previousConfig) {
    const [column] = previousConfig.columns;
    if (column !== undefined && isGroupColumn(column)) {
      return column.groupConfirmed;
    }
  }
};

export const isJsonAttribute = (value: unknown) =>
  typeof value === "string" && (value.endsWith("{") || value.endsWith("["));

export const isJsonGroup = (
  column: RuntimeColumnDescriptor,
  dataRow: DataRow,
) =>
  (column.type as DataValueTypeDescriptor)?.name === "json" &&
  isJsonAttribute(dataRow[column.name]);

export const isJsonColumn = (column: RuntimeColumnDescriptor) =>
  (column.type as DataValueTypeDescriptor)?.name === "json";

export const sortPinnedColumns = (
  columns: RuntimeColumnDescriptor[],
  selectionBookendWidth = 0,
): RuntimeColumnDescriptor[] => {
  const leftPinnedColumns: RuntimeColumnDescriptor[] = [];
  const rightPinnedColumns: RuntimeColumnDescriptor[] = [];
  const restColumns: RuntimeColumnDescriptor[] = [];
  let pinnedWidthLeft = selectionBookendWidth;
  for (const column of columns) {
    // prettier-ignore
    switch (column.pin) {
      case "left":
        {
          leftPinnedColumns.push({
            ...column,
            pinnedWidth: 0,
            pinnedOffset: pinnedWidthLeft,
          });
          pinnedWidthLeft += column.width;
        }
        break;
      // store right pinned columns initially in reverse order
      case "right":
        rightPinnedColumns.unshift(column);
        break;
      default:
        restColumns.push(column);
    }
  }

  if (leftPinnedColumns.length) {
    leftPinnedColumns.push({
      ...(leftPinnedColumns.pop() as RuntimeColumnDescriptor),
      pinnedWidth: pinnedWidthLeft,
    });
  }

  let allColumns = leftPinnedColumns.length
    ? leftPinnedColumns.concat(restColumns)
    : restColumns;

  if (rightPinnedColumns.length) {
    const measuredRightPinnedColumns: RuntimeColumnDescriptor[] = [];
    let pinnedWidthRight = selectionBookendWidth;
    for (const column of rightPinnedColumns) {
      measuredRightPinnedColumns.unshift({
        ...column,
        pinnedOffset: pinnedWidthRight,
      });
      pinnedWidthRight += column.width;
    }
    measuredRightPinnedColumns[rightPinnedColumns.length - 1].pinnedWidth =
      pinnedWidthRight;
    allColumns = allColumns.concat(measuredRightPinnedColumns);
  }

  // reassign ariaColIndex
  if (leftPinnedColumns.length || rightPinnedColumns.length) {
    for (let i = 0; i < allColumns.length; i++) {
      if (allColumns[i].ariaColIndex !== i + 1) {
        allColumns[i] = {
          ...allColumns[i],
          ariaColIndex: i + 1,
        };
      }
    }
  }

  return allColumns;
};

export const measurePinnedColumns = (
  columns: RuntimeColumnDescriptor[],
  selectionEndSize: number,
) => {
  let pinnedWidthLeft = 0;
  let pinnedWidthRight = 0;
  let unpinnedWidth = 0;
  for (const column of columns) {
    const { hidden, pin, width } = column;
    const visibleWidth = hidden ? 0 : width;
    if (pin === "left") {
      pinnedWidthLeft += visibleWidth;
    } else if (pin === "right") {
      pinnedWidthRight += visibleWidth;
    } else {
      unpinnedWidth += visibleWidth;
    }
  }
  return {
    pinnedWidthLeft: pinnedWidthLeft + selectionEndSize,
    pinnedWidthRight: pinnedWidthRight + selectionEndSize,
    unpinnedWidth,
  };
};

/**
 * Column group headings, one row per heading level. Hidden columns are
 * skipped. selectionBookendWidth is added to the first and last heading of
 * each row, to span the selection bookends either side of the columns.
 */
export const getTableHeadings = (
  columns: RuntimeColumnDescriptor[],
  selectionBookendWidth = 0,
): TableHeadings => {
  if (columns.some(hasHeadings)) {
    const maxHeadingDepth = columns.reduce<number>(
      (max, { heading }) => Math.max(max, heading?.length ?? 0),
      0,
    );

    const tableHeadings: TableHeadings = [];
    for (let level = 0; level < maxHeadingDepth; level++) {
      const tableHeadingsRow: TableHeading[] = [];
      let heading: TableHeading | undefined;
      for (const {
        heading: columnHeading = NO_HEADINGS,
        hidden,
        width,
      } of columns) {
        if (hidden) {
          continue;
        }
        const label = columnHeading[level] ?? "";
        if (heading && heading.label === label) {
          heading.width += width;
        } else {
          heading = { label, width } as TableHeading;
          tableHeadingsRow.push(heading);
        }
      }
      if (selectionBookendWidth > 0 && tableHeadingsRow.length > 0) {
        tableHeadingsRow[0].width += selectionBookendWidth;
        tableHeadingsRow[tableHeadingsRow.length - 1].width +=
          selectionBookendWidth;
      }
      tableHeadings.push(tableHeadingsRow);
    }

    return tableHeadings;
  }
  return NO_HEADINGS;
};

export const getColumnStyle = ({
  pin,
  pinnedOffset = 0,
  pinnedWidth = 0,
  width,
}: RuntimeColumnDescriptor) => {
  if (pinnedWidth && pin === "left") {
    return {
      left: pinnedOffset,
      width,
      "--pin-width": `${pinnedWidth - 3}px`,
    } as CSSProperties;
  } else if (pin === "left") {
    return {
      left: pinnedOffset,
      width,
    } as CSSProperties;
  } else if (pinnedWidth && pin === "right") {
    return {
      right: pinnedOffset,
      width,
      "--pin-width": `${pinnedWidth - 5}px`,
    } as CSSProperties;
  } else if (pin === "right") {
    return {
      right: pinnedOffset,
      width,
    } as CSSProperties;
  } else {
    return { width };
  }
};

const getPinnedWidthFromElement = (cell: HTMLElement) => {
  const cellStyle = getComputedStyle(cell);
  return parseInt(cellStyle.getPropertyValue("--pin-width"));
};

export const getAllCellsInColumn = (
  container: HTMLElement | null,
  colIndex: number,
): HTMLDivElement[] => {
  const byColIndex = `[aria-colindex='${colIndex}']`;
  return Array.from(
    container?.querySelectorAll(
      `.vuuTableCell${byColIndex},.vuuTableHeaderCell${byColIndex},.vuuTableGroupHeaderCell${byColIndex}`,
    ) ?? [],
  );
};

export type PinState = {
  /**
   * The pinned 'endPin' cell
   */
  cell: HTMLElement;
  /**
   * With multiple columns pinned, left pinned columns that follow
   * // the resized column. These will need pinOffset adjustments.
   */
  pinnedCells?: HTMLElement[];
  pinnedWidth: number;
};

export const getAriaRowIndex = (rowElement: HTMLElement | null) => {
  const rowIndex = rowElement?.ariaRowIndex;
  if (rowIndex != null) {
    const index = parseInt(rowIndex);
    if (!isNaN(index)) {
      return index;
    }
  }
  return -1;
};

export const getAriaColIndex = (cellElement: HTMLElement | null) => {
  const colIndex = cellElement?.ariaColIndex;
  if (colIndex != null) {
    const index = parseInt(colIndex);
    if (!isNaN(index)) {
      return index;
    }
  }
  return -1;
};

const getPinDetails = (
  cell: HTMLElement,
  className: "vuuPinLeft" | "vuuPinRight",
): PinState => {
  if (cell.classList.contains("vuuEndPin")) {
    return {
      cell,
      pinnedWidth: getPinnedWidthFromElement(cell),
    };
  } else {
    // column is pinned, but it is not the only pinned column and it is not
    // the column that renders the pin outline - the endPin.
    const endPin = cell.parentElement?.querySelector(
      `.${className}.vuuEndPin`,
    ) as HTMLElement;
    if (endPin) {
      let pinnedCells: HTMLElement[] | undefined = undefined;

      if (className === "vuuPinLeft") {
        // collect all the pinned cells in columns following the resized column

        //TODO we need to store each set of columns cells separately, together with original 'left' value
        const container = queryClosest<HTMLElement>(
          cell,
          ".vuuTable-table",
          true,
        );
        const startIndex = getAriaColIndex(cell);
        const endIndex = getAriaColIndex(endPin);
        pinnedCells = [];

        for (let colIndex = startIndex + 1; colIndex <= endIndex; colIndex++) {
          pinnedCells = pinnedCells?.concat(
            getAllCellsInColumn(container, colIndex),
          );
        }
      }

      console.log({ pinnedCells });

      return {
        cell: endPin,
        pinnedCells,
        pinnedWidth: getPinnedWidthFromElement(endPin),
      };
    } else {
      throw Error(
        "[column-utils] getPinDetailsFromElement, no endPin on multi column pin",
      );
    }
  }
};

export const getPinStateFromElement = (
  cell: HTMLElement,
): PinState | undefined => {
  if (cell.classList.contains("vuuPinLeft")) {
    return getPinDetails(cell, "vuuPinLeft");
  } else if (cell.classList.contains("vuuPinRight")) {
    return getPinDetails(cell, "vuuPinRight");
  }
};

export const setAggregations = (
  aggregations: VuuAggregation[],
  column: ColumnDescriptor,
  aggType: VuuAggType,
) => {
  return aggregations
    .filter((agg) => agg.column !== column.name)
    .concat({ column: column.name, aggType });
};

export type ColumnGroupProps = {
  columns: RuntimeColumnDescriptor[];
  groupBy: VuuGroupBy;
  confirmed?: boolean;
  availableWidth: number;
};

export const applyGroupByToColumns = (props: ColumnGroupProps) => {
  if (props.groupBy.length) {
    const [groupColumn, nonGroupedColumns] = extractGroupColumn(props);
    if (groupColumn) {
      return [groupColumn as RuntimeColumnDescriptor].concat(nonGroupedColumns);
    }
  } else if (props.columns[0]?.isGroup) {
    return flattenColumnGroup(props.columns);
  }
  return props.columns;
};

export const applySortToColumns = (
  columns: RuntimeColumnDescriptor[],
  sort: VuuSort,
) =>
  columns.map((column) => {
    const sorted = getSortType(column, sort);
    if (sorted !== undefined) {
      return {
        ...column,
        sorted,
      };
    } else if (column.sorted) {
      return {
        ...column,
        sorted: undefined,
      };
    } else {
      return column;
    }
  });

export const removeSort = (columns: RuntimeColumnDescriptor[]) =>
  columns.map((col) => (col.sorted ? { ...col, sorted: undefined } : col));

export const existingSort = (columns: RuntimeColumnDescriptor[]) =>
  columns.some((col) => col.sorted);

const getSortType = (column: ColumnDescriptor, { sortDefs }: VuuSort) => {
  const sortDef = sortDefs.find((sortCol) => sortCol.column === column.name);
  if (sortDef) {
    return sortDefs.length > 1
      ? (sortDefs.indexOf(sortDef) + 1) * (sortDef.sortType === "A" ? 1 : -1)
      : sortDef.sortType;
  }
};

// Calculated columns have the formal 'name:datatype:expression'
export const getColumnName = (name: string) => {
  const pos = name.indexOf(":");
  if (pos === -1) {
    return name;
  } else {
    return name.slice(0, pos);
  }
};

export const getColumnLabel = (column: ColumnDescriptor) => {
  if (column.label) {
    return column.label;
  } else if (isCalculatedColumn(column.name)) {
    const { name } = getCalculatedColumnDetails(column);
    // calculated column name follows pattern: `name:serverDataType:expression`
    return name ?? column.name;
  } else {
    return column.name;
  }
};

export const findColumn = (
  columns: RuntimeColumnDescriptor[],
  columnName: string,
): RuntimeColumnDescriptor | undefined => {
  const column = columns.find((col) => col.name === columnName);
  if (column) {
    return column;
  } else {
    const groupColumn = columns.find(
      (col) => col.isGroup,
    ) as GroupColumnDescriptor;
    if (groupColumn) {
      return findColumn(groupColumn.columns, columnName);
    }
  }
};

export function updateColumn<T extends ColumnDescriptor>(
  columns: readonly T[],
  column: T,
): T[];
export function updateColumn(
  columns: readonly RuntimeColumnDescriptor[],
  column: string,
  options: Partial<ColumnDescriptor>,
): RuntimeColumnDescriptor[];
export function updateColumn(
  columns: readonly RuntimeColumnDescriptor[],
  column: string | RuntimeColumnDescriptor,
  options?: Partial<ColumnDescriptor>,
) {
  const targetColumn =
    typeof column === "string"
      ? columns.find((col) => col.name === column)
      : column;
  if (targetColumn) {
    const replacementColumn = options
      ? { ...targetColumn, ...options }
      : targetColumn;
    return columns.map((col) =>
      col.name === replacementColumn.name ? replacementColumn : col,
    );
  } else {
    throw Error("column-utils.replaceColun, column not found");
  }
}

export const toDataSourceColumns = (column: ColumnDescriptor) => column.name;

export const dataSourceRowToDataRowDto = (
  row: DataSourceRow,
  columnMap: ColumnMap,
): VuuDataRowDto => {
  return Object.entries(columnMap).reduce<VuuDataRowDto>(
    (map, [colName, key]) => {
      map[colName] = row[key];
      return map;
    },
    {},
  );
};

export const isDataLoading = (columns: RuntimeColumnDescriptor[]) => {
  return isGroupColumn(columns[0]) && columns[0].groupConfirmed === false;
};

export const getColumnsInViewport = (
  columns: RuntimeColumnDescriptor[],
  vpStart: number,
  vpEnd: number,
): [RuntimeColumnDescriptor[], number] => {
  const visibleColumns: RuntimeColumnDescriptor[] = [];
  let preSpan = 0;
  let rightPinnedOnly = false;

  for (let columnOffset = 0, i = 0; i < columns.length; i++) {
    const column = columns[i];
    // TODO if we were to measure the pinned columns first,
    // might be able to save rendering some columns ?
    if (column.hidden) {
      continue;
    } else if (column.pin === "right") {
      visibleColumns.push(column);
    } else if (rightPinnedOnly) {
      continue;
    } else if (columnOffset + column.width < vpStart) {
      if (column.pin === "left") {
        visibleColumns.push(column);
      } else if (
        columnOffset + column.width + columns[i + 1]?.width >
        vpStart
      ) {
        visibleColumns.push(column);
      } else {
        preSpan += column.width;
      }
    } else if (columnOffset > vpEnd) {
      rightPinnedOnly = true;
    } else {
      visibleColumns.push(column);
    }
    columnOffset += column.width;
  }

  return [visibleColumns, preSpan];
};

export const isNotHidden = (column: RuntimeColumnDescriptor) =>
  column.hidden !== true;

export const visibleColumnAtIndex = (
  columns: RuntimeColumnDescriptor[],
  index: number,
) => {
  if (columns.every(isNotHidden)) {
    return columns[index];
  } else {
    return columns.filter(isNotHidden).at(index);
  }
};

export const getGroupIcon = (
  columns: RuntimeColumnDescriptor[],
  dataRow: DataRow,
): string | undefined => {
  const { depth, isLeaf } = dataRow;
  // Depth can be greater tha group columns when we have just removed a column from groupby
  // but new data has not yet been received.
  if (isLeaf || depth > columns.length) {
    return undefined;
  } else if (depth === 0) {
    return undefined;
  } else {
    const { getIcon } = columns[depth - 1];
    return getIcon?.(dataRow);
  }
};

export const getGroupAdornment = (
  columns: RuntimeColumnDescriptor[],
  dataRow: DataRow,
): ReactNode => {
  const { depth, isLeaf } = dataRow;
  if (isLeaf || depth === 0 || depth > columns.length) {
    return null;
  } else {
    return columns[depth - 1].getGroupAdornment?.(dataRow) ?? null;
  }
};

export const getGroupValue = (
  columns: RuntimeColumnDescriptor[],
  dataRow: DataRow,
): string | null => {
  const { depth, isLeaf } = dataRow;
  // Depth can be greater tha group columns when we have just removed a column from groupby
  // but new data has not yet been received.
  if (isLeaf || depth > columns.length) {
    return null;
  } else if (depth === 0) {
    return "$root";
  } else {
    // offset allows for $root
    const { name, valueFormatter } = columns[depth - 1];

    const value = valueFormatter(dataRow[name]);
    return value;
  }
};

export const getDefaultColumnType = (
  serverDataType?: VuuColumnDataType,
): DataValueTypeSimple => {
  switch (serverDataType) {
    case "int":
    case "long":
    case "double":
      return "number";
    case "scaleddecimal2":
    case "scaleddecimal4":
    case "scaleddecimal6":
    case "scaleddecimal8":
      return "scaleddecimal";
    case "boolean":
      return "boolean";
    case "epochtimestamp":
    case "epochtimestampnano":
      return "date/time";
    default:
      return "string";
  }
};

export const updateColumnFormatting = <
  T extends ColumnDescriptor = ColumnDescriptor,
>(
  column: T,
  formatting: ColumnTypeFormatting,
): T => {
  const { serverDataType, type = getDefaultColumnType(serverDataType) } =
    column;

  if (isTypeDescriptor(type)) {
    return { ...column, type: { ...type, formatting } };
  } else {
    return { ...column, type: { name: type, formatting } };
  }
};

export function updateColumnType<T extends ColumnDescriptor = ColumnDescriptor>(
  column: T,
  type: DataValueTypeSimple,
): T {
  return isTypeDescriptor(column.type)
    ? { ...column, type: { ...column.type, name: type } }
    : { ...column, type };
}

export const updateColumnRenderProps = <
  T extends ColumnDescriptor = ColumnDescriptor,
>(
  column: T,
  renderer: ColumnTypeRendering,
): T => {
  const { serverDataType, type = getDefaultColumnType(serverDataType) } =
    column;

  if (isTypeDescriptor(type)) {
    return {
      ...column,
      type: {
        ...type,
        // TODO do we need to preserve any existing attributes from renderer ?
        renderer,
      },
    };
  } else {
    return { ...column, type: { name: type, renderer } };
  }
};

const NO_TYPE_SETTINGS = {};
export const getTypeFormattingFromColumn = (
  column: ColumnDescriptor,
): ColumnTypeFormatting => {
  if (isTypeDescriptor(column.type)) {
    return column.type.formatting ?? NO_TYPE_SETTINGS;
  } else {
    return NO_TYPE_SETTINGS;
  }
};

/**
 * Check that columnDescriptors are included in provided list of subscribec column names (unless they
 * atr 'client side' columns).
 */
export const assertAllColumnsAreIncludedInSubscription = (
  columns: readonly ColumnDescriptor[],
  columnNames: string[],
) => {
  const unsubscribedColumns: string[] = [];
  for (const column of columns) {
    // temp exclusion for vuuAction, this will be removed later
    if (
      column.source !== "client" &&
      column.name !== "vuuAction" &&
      !columnNames?.includes(column.name)
    ) {
      unsubscribedColumns.push(column.name);
    }
  }
  if (unsubscribedColumns.length > 0) {
    throw Error(
      `[column-utils] assertAllColumnsAreIncludedInSubscription columns not included in subscription: ${unsubscribedColumns.join(", ")}`,
    );
  }
};
/**
 * Return a filter predicate that will reject columns, names of which
 * are not in provided list. Exception made for columns explicitly
 * configured as client columns.
 */
export const subscribedOnly =
  (columnNames?: string[]) => (column: ColumnDescriptor) =>
    column.source === "client" || columnNames?.includes(column.name);

/**
 * Called from TableSettings.ColumnList when a column is added to subscription.
 *
 * @param subscribedColumns
 * @param availableColumns
 * @param columnName
 * @returns
 */
export const addColumnToSubscribedColumns = (
  subscribedColumns: readonly ColumnDescriptor[],
  availableColumns: readonly SchemaColumn[],
  columnName: string,
) => {
  const byColName =
    (n = columnName) =>
    (column: { name: string }) =>
      column.name === n;
  if (subscribedColumns.findIndex(byColName()) !== -1) {
    throw Error(
      `[column-utils], addColumnToSubscribedColumns column ${columnName} is already subscribed`,
    );
  }
  const indexOfAvailableColumn = availableColumns.findIndex(byColName());
  if (indexOfAvailableColumn === -1) {
    throw Error(
      `[column-utils] addColumnToSubscribedColumns column ${columnName} is not available`,
    );
  }

  const newColumn = {
    ...availableColumns[indexOfAvailableColumn],
  } as ColumnDescriptor;

  return subscribedColumns.concat(newColumn);
};

export function getServerDataType(
  column: ColumnDescriptor,
): VuuColumnDataType | undefined;
export function getServerDataType(
  column: ColumnDescriptor,
  throwIfUndefined: true,
): VuuColumnDataType;
export function getServerDataType(
  column: ColumnDescriptor,
  throwIfUndefined = false,
) {
  if (isCalculatedColumn(column.name)) {
    const { serverDataType } = getCalculatedColumnDetails(column);
    if (isVuuColumnDataType(serverDataType)) {
      return serverDataType;
    } else if (throwIfUndefined) {
      throw Error(
        `[column-utils] getServerDataType, calculated column does not have valid type ${column.name}`,
      );
    }
  } else if (isVuuColumnDataType(column.serverDataType)) {
    return column.serverDataType;
  } else if (throwIfUndefined) {
    throw Error(
      `[column-utils] getServerDataType, columns does not have valid type ${column.serverDataType}`,
    );
  }
}

const CalculatedColumnPattern = /.*:.*:.*/;

export const isCalculatedColumn = (columnName?: string) =>
  columnName !== undefined && CalculatedColumnPattern.test(columnName);

export const getCalculatedColumnDetails = (
  column: ColumnDescriptor | string,
): Partial<CalculatedColumn> => {
  const columnName = typeof column === "string" ? column : column.name;
  if (isCalculatedColumn(columnName)) {
    const [name, serverDataType, expression] = columnName.split(/:=?/);
    if (serverDataType && !isVuuColumnDataType(serverDataType)) {
      throw Error(
        `column-utils, getCalculatedColumnDetails ${serverDataType} is not valid type for column ${columnName}`,
      );
    }
    return {
      name: name ?? "",
      expression: expression ?? "",
      serverDataType: isVuuColumnDataType(serverDataType)
        ? serverDataType
        : undefined,
    };
  } else {
    throw Error(`column.name is not a calculated column`);
  }
};

export const setCalculatedColumnName = (
  column: ColumnDescriptor,
  name: string,
): ColumnDescriptor => {
  const [, type, expression] = column.name.split(":");
  return {
    ...column,
    name: `${name}:${type}:${expression}`,
  };
};

export const setCalculatedColumnType = (
  column: ColumnDescriptor,
  serverDataType: VuuColumnDataType,
): ColumnDescriptor => {
  const [name, , expression] = column.name.split(":");
  return {
    ...column,
    name: `${name}:${serverDataType}:${expression}`,
    serverDataType,
  };
};

// TODO should we validate the expression here ?
export const setCalculatedColumnExpression = (
  column: ColumnDescriptor,
  expression: string,
): ColumnDescriptor => {
  const [name, type] = column.name.split(":");
  return {
    ...column,
    name: `${name}:${type}:=${expression}`,
  };
};

export const moveColumnTo = (
  columns: ColumnDescriptor[],
  column: ColumnDescriptor,
  newIndex: number,
) => {
  const index = columns.findIndex((col) => col.name === column.name);
  return moveItem(columns, index, newIndex);
};

export function replaceColumn<
  C extends ColumnDescriptor = RuntimeColumnDescriptor,
>(columns: readonly C[], column: C) {
  return columns.map((col) => (col.name === column.name ? column : col));
}

const vuuDefaultColumns = [
  "vuuCreatedTimestamp",
  "vuuUpdatedTimestamp",
  "vuuMsg",
];

const notVuuDefaultColumns = (column: { name: string }) =>
  !vuuDefaultColumns.includes(column.name);

export const applyDefaultColumnConfig = (
  { columns: columnsProp, table }: TableSchema,
  getDefaultColumnConfig?: DefaultColumnConfiguration,
  includeVuuDefaultColumns = false,
) => {
  if (typeof getDefaultColumnConfig === "function") {
    const columns = includeVuuDefaultColumns
      ? columnsProp
      : columnsProp.filter(notVuuDefaultColumns);

    return columns.map((column) => {
      const config = getDefaultColumnConfig(table.table, column.name);
      if (config) {
        return {
          ...column,
          ...config,
        };
      } else {
        return column;
      }
    });
  } else {
    return columnsProp;
  }
};

export type columnOptions = {
  availableWidth?: number;
  columnLayout?: ColumnLayout;
  defaultWidth?: number;
  defaultMinWidth?: number;
  defaultMaxWidth?: number;
  defaultFlex?: number;
};

type ColumnLayoutOptions = Pick<
  columnOptions,
  "defaultMinWidth" | "defaultMaxWidth" | "defaultWidth"
>;

interface StaticColumnLayoutOptions extends ColumnLayoutOptions {
  columnLayout: "manual" | "static";
}
interface FitColumnLayoutOptions extends ColumnLayoutOptions {
  availableWidth?: number;
  columnLayout: "fit";
}

type ColumnStats = {
  flexCount: number;
  totalMinWidth: number;
  totalMaxWidth: number;
  totalWidth: number;
};

const measureColumns = (
  columns: RuntimeColumnDescriptor[],
  defaultMaxWidth: number,
  defaultMinWidth: number,
) =>
  columns.reduce<ColumnStats>(
    (aggregated, column) => {
      if (column.hidden !== true) {
        aggregated.totalMinWidth += column.minWidth ?? defaultMinWidth;
        aggregated.totalMaxWidth += column.maxWidth ?? defaultMaxWidth;
        aggregated.totalWidth += column.width;
        aggregated.flexCount += column.flex ?? 0;
      }
      return aggregated;
    },
    { totalMinWidth: 0, totalMaxWidth: 0, totalWidth: 0, flexCount: 0 },
  );

export function applyWidthToColumns(
  columns: RuntimeColumnDescriptor[],
  options: StaticColumnLayoutOptions | FitColumnLayoutOptions,
): RuntimeColumnDescriptor[];

export function applyWidthToColumns(
  columns: RuntimeColumnDescriptor[],
  {
    availableWidth = 0,
    columnLayout = "static",
    defaultWidth = DEFAULT_COL_WIDTH,
    defaultMinWidth = DEFAULT_MIN_WIDTH,
    defaultMaxWidth = DEFAULT_MAX_WIDTH,
  }: // defaultFlex = DEFAULT_FLEX,
  columnOptions,
): RuntimeColumnDescriptor[] {
  if (columnLayout === "fit") {
    const { totalMinWidth, totalMaxWidth, totalWidth, flexCount } =
      measureColumns(columns, defaultMaxWidth, defaultMinWidth);

    if (totalMaxWidth < availableWidth) {
      return assignMaxWidthToAll(columns, defaultMaxWidth);
    } else if (totalMinWidth > availableWidth) {
      // no availableWidth means the table has not been measured yet
      return availableWidth > 0
        ? shrinkColumnsToMinWidth(columns, defaultMinWidth)
        : columns;
    } else if (totalWidth > availableWidth) {
      return shrinkColumnsToFitAvailableSpace(
        columns,
        availableWidth,
        totalWidth,
        defaultMinWidth,
        defaultWidth,
        flexCount,
      );
    } else if (totalWidth < availableWidth) {
      return stretchColumnsToFillAvailableSpace(
        columns,
        availableWidth,
        totalWidth,
        defaultMaxWidth,
        defaultWidth,
      );
    }
  }
  return columns;
}

const assignMaxWidthToAll = (
  columns: RuntimeColumnDescriptor[],
  defaultMaxWidth: number,
) => {
  return columns.map((column) => {
    const { maxWidth = defaultMaxWidth } = column;
    if (column.width === maxWidth) {
      return column;
    } else {
      return {
        ...column,
        width: maxWidth,
      };
    }
  });
};

// A column may be narrower than the default minimum (e.g. the checkbox
// column), never make it wider.
const shrinkColumnsToMinWidth = (
  columns: RuntimeColumnDescriptor[],
  defaultMinWidth: number,
) =>
  columns.map((column) => {
    const { minWidth = defaultMinWidth } = column;
    return column.width > minWidth ? { ...column, width: minWidth } : column;
  });

const shrinkColumnsToFitAvailableSpace = (
  columns: RuntimeColumnDescriptor[],
  availableWidth: number,
  totalWidth: number,
  defaultMinWidth: number,
  defaultWidth: number,
  flexCount: number,
) => {
  const excessWidth = totalWidth - availableWidth;
  const inFlexMode = flexCount > 0;
  let excessWidthPerColumn = excessWidth / (flexCount || columns.length);
  let columnsNotYetAtMinWidth = columns.length;
  let unassignedExcess = 0;
  let newColumns = columns.map<RuntimeColumnDescriptor>((column) => {
    const {
      minWidth = defaultMinWidth,
      width = defaultWidth,
      flex = 0,
    } = column;
    if (inFlexMode && flex === 0) {
      return column;
    }
    const adjustedWidth = width - excessWidthPerColumn;
    if (adjustedWidth < minWidth) {
      columnsNotYetAtMinWidth -= 1;
      unassignedExcess += minWidth - adjustedWidth;
      return { ...column, width: minWidth };
    } else {
      return { ...column, width: adjustedWidth };
    }
  });
  if (unassignedExcess === 0) {
    return newColumns;
  } else {
    excessWidthPerColumn = unassignedExcess / columnsNotYetAtMinWidth;
    newColumns = newColumns.map((column) => {
      const adjustedWidth = column.width - excessWidthPerColumn;
      if (column.width !== column.minWidth) {
        return { ...column, width: adjustedWidth };
      } else {
        return column;
      }
    });
    return newColumns;
  }
};

const hasFlex = ({ flex }: ColumnDescriptor) => typeof flex === "number";

const stretchColumnsToFillAvailableSpace = (
  columns: RuntimeColumnDescriptor[],
  availableWidth: number,
  totalWidth: number,
  defaultMaxWidth: number,
  defaultWidth: number,
) => {
  let freeSpaceToBeFilled = availableWidth - totalWidth;
  let adjustedColumns = columns;

  const canGrow = ({
    width = defaultWidth,
    maxWidth = defaultMaxWidth,
  }: ColumnDescriptor) => width < maxWidth;

  while (freeSpaceToBeFilled > 0) {
    const flexCols = adjustedColumns.filter(
      (col) => hasFlex(col) && canGrow(col),
    );
    const columnsNotYetAtMaxWidth =
      flexCols.length || adjustedColumns.filter(canGrow).length;

    // THis deos not take flex correctly into account
    const additionalWidthPerColumn = Math.ceil(
      freeSpaceToBeFilled / columnsNotYetAtMaxWidth,
    );
    adjustedColumns = columns.map((column) => {
      const {
        maxWidth = defaultMaxWidth,
        width = defaultWidth,
        flex = 0,
      } = column;
      if (flexCols.length > 0 && flex === 0) {
        return column;
      }

      // we rounded the additionalWidthPerColumn up, so make sure
      // we don't over-assign
      const adjustmentAmount = Math.min(
        additionalWidthPerColumn,
        freeSpaceToBeFilled,
      );
      const adjustedWidth = width + adjustmentAmount;
      if (adjustedWidth > maxWidth) {
        freeSpaceToBeFilled -= adjustedWidth - maxWidth;
        return { ...column, width: maxWidth };
      } else {
        freeSpaceToBeFilled -= adjustmentAmount;
        return { ...column, width: adjustedWidth };
      }
    });
  }
  return adjustedColumns;
};

/**
 * A memo compare function for cell renderers. Can be used to suppress
 * render where column and data are both unchanged. Avoids render
 * when row changes, where changes in row are unrelated to this cell.
 * Suitabnle only for readonly cell renderers. See below for editable
 * cell renderers.
 */
export const dataAndColumnUnchanged = (
  p: TableCellRendererProps,
  p1: TableCellRendererProps,
) =>
  p.column === p1.column &&
  p.column.valueFormatter(p.dataRow[p.column.name]) ===
    p1.column.valueFormatter(p1.dataRow[p1.column.name]);

/**
 * A memo compare function for cell renderers. Can be used to suppress
 * render where column, row key  and data are all unchanged. Avoids render
 * when row changes, where changes in row are unrelated to this cell.
 * Suitable for editable cells. Including key in compare is not strictly
 * necessary for rendering, but it is important in the event that user
 * edits data - ensures we never have a stale key.
 */
export const dataColumnAndKeyUnchanged = (
  p: TableCellRendererProps,
  p1: TableCellRendererProps,
) =>
  p.column === p1.column &&
  p.dataRow.key === p1.dataRow.key &&
  p.dataRow.vuu_action === p1.dataRow.vuu_action &&
  p.column.valueFormatter(p.dataRow[p.column.name]) ===
    p1.column.valueFormatter(p1.dataRow[p1.column.name]);

export const toColumnName = (column: ColumnDescriptor) => column.name;
export const isStringColumn = (column: ColumnDescriptor) =>
  column.serverDataType === "string";

export const columnByAriaIndex = (
  columns: RuntimeColumnDescriptor[],
  ariaColIndex: number,
) => {
  const column = columns[ariaColIndex - 1];
  if (column && column.ariaColIndex === ariaColIndex) {
    return column;
  } else if (column && column.ariaColIndex < ariaColIndex) {
    if (columns[ariaColIndex]?.ariaColIndex === ariaColIndex) {
      return columns[ariaColIndex];
    }
  }
  throw Error(`no column with aria-colIndex ${ariaColIndex}`);
};
