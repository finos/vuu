import type {
  DataSourceBase,
  DataSourceConfig,
  DataSourceConstructorProps,
  DataSourceEvents,
  DataSourceFilter,
  DataSourceRow,
  DataSourceRowWithBigint,
  DataSourceStatus,
  DataSourceSubscribeCallback,
  DataSourceSubscribeProps,
  DataSourceSubscribedMessage,
  SetFilterOptions,
  TableSchema,
  WithBaseFilter,
  WithFullConfig,
} from "@vuu-ui/vuu-data-types";
import { parseFilter } from "@vuu-ui/vuu-filter-parser";
import type {
  ColumnDescriptorsByName,
  Filter,
} from "@vuu-ui/vuu-filter-types";
import type {
  LinkDescriptorWithLabel,
  SelectRequest,
  SelectRowRangeRequest,
  SelectRowRequest,
  VuuAggregation,
  VuuColumns,
  VuuGroupBy,
  VuuMenu,
  VuuRange,
  VuuRowDataItemType,
  VuuRpcRequest,
  VuuRpcResponse,
  VuuSort,
} from "@vuu-ui/vuu-protocol-types";
import type { ColumnDescriptor } from "@vuu-ui/vuu-table-types";
import {
  type ColumnMap,
  type DataSourceConfigChanges,
  EventEmitter,
  KeySet,
  NULL_RANGE,
  Range,
  buildColumnMap,
  combineFilters,
  filterAsQuery,
  filterPredicate,
  filterRequiresResolution,
  getColumnsByName,
  getColumnsByNameForFilter,
  getAddedItems,
  hasBaseFilter,
  hasFilter,
  hasGroupBy,
  hasSort,
  isConfigChanged,
  isGroupByChanged,
  logger,
  BusyOperations,
  metadataKeys,
  rangeNewItems,
  toSchemaColumn,
  uuid,
  vanillaConfig,
  withConfigDefaults,
} from "@vuu-ui/vuu-utils";
import { aggregateData } from "./aggregate-utils";
import { buildDataToClientMap, toClientRow } from "./array-data-utils";
import { type GroupMap, collapseGroup, expandGroup, groupRows } from "./group-utils";
import {
  TreeExpansionState,
  buildParentTree,
  getDescendants,
} from "./parent-tree-utils";
import {
  type ColIndexSortDef,
  binarySearch,
  sortComparator,
  sortRows,
} from "./sort-utils";

const { debug, info } = logger("ArrayDataSource");

const { KEY } = metadataKeys;

export interface ArrayDataSourceConstructorProps
  extends Omit<DataSourceConstructorProps, "bufferSize" | "table"> {
  columnDescriptors: readonly ColumnDescriptor[];
  data: Array<Array<bigint | VuuRowDataItemType>>;
  dataMap?: ColumnMap;
  keyColumn?: string;
  rangeChangeRowset?: "delta" | "full";
}

const toDataSourceRow =
  (indexOfKeyColumn: number, index?: Map<string, number>) =>
    (
      data: Array<bigint | VuuRowDataItemType>,
      idx: number,
    ): DataSourceRowWithBigint => {
      const key = `${data[indexOfKeyColumn]}`;
      index?.set(key, idx);
      return [
        idx,
        idx,
        true,
        false,
        1,
        0,
        key,
        0,
        0, // ts
        false, // isNew
        ...data,
      ];
    };

const buildTableSchema = (
  columns: readonly ColumnDescriptor[],
  keyColumn?: string,
): TableSchema => {
  const schema: TableSchema = {
    columns: columns.map(toSchemaColumn),
    key: keyColumn ?? columns[0].name,
    table: { module: "", table: "Array" },
  };

  return schema;
};

export class ArrayDataSource
  extends EventEmitter<DataSourceEvents>
  implements DataSourceBase<DataSourceRowWithBigint> {
  protected clientCallback: DataSourceSubscribeCallback | undefined;
  protected columnDescriptors: readonly ColumnDescriptor[];
  /** sorted offsets of data within raw data, reflecting sort order
   * of columns specified by client.
   */
  private dataIndices: number[] | undefined;
  /** Map reflecting positions of data items in raw data */
  private dataMap: ColumnMap | undefined;
  private groupMap: undefined | GroupMap;
  /** the index of key field within raw data row */
  private key: number;
  private lastRangeServed: VuuRange = { from: 0, to: 0 };
  private rangeChangeRowset: "delta" | "full";
  private openTreeNodes: string[] = [];
  // Experimental. There are some config changes - first concrete example is baseFilter applied to
  // 'freeze' data, that should not immediately affect the displayed data, therefore not cause
  // range reset.
  private preserveScrollPositionAcrossConfigChange = false;

  /** Map reflecting positions of columns in client data sent to user */
  #columnMap: ColumnMap;
  #filterColumnsByName: ColumnDescriptorsByName | undefined;
  protected _config: WithBaseFilter<WithFullConfig> & {
    visualLink?: LinkDescriptorWithLabel;
  } = vanillaConfig;
  #data: DataSourceRow<bigint | VuuRowDataItemType>[];
  #freezeTimestamp: number | undefined = undefined;
  #keys = new KeySet(NULL_RANGE);
  #links: LinkDescriptorWithLabel[] | undefined;
  #maxRangeEnd = Number.MAX_SAFE_INTEGER;
  #range = Range(0, 0);
  #status: DataSourceStatus = "initialising";
  #title: string | undefined;
  #treeChildren = new Map<string, string[]>();
  #treeExpansion: TreeExpansionState | undefined;
  protected _menu: VuuMenu | undefined;
  protected selectedRows = new Set<string>();
  protected index = new Map<string, number>();

  public tableSchema: TableSchema;
  public viewport: string;

  protected processedData: DataSourceRowWithBigint[] | undefined = undefined;

  #busyOperations = new BusyOperations((busy) => this.emit("busy", busy));

  constructor({
    aggregations,
    baseFilterSpec,
    // different from RemoteDataSource
    columnDescriptors,
    data,
    dataMap,
    filterSpec,
    groupBy,
    keyColumn,
    rangeChangeRowset = "delta",
    sort,
    title,
    tree,
    viewport,
  }: ArrayDataSourceConstructorProps) {
    super();
    if (!data || !columnDescriptors) {
      throw Error(
        "ArrayDataSource constructor called without data or without columnDescriptors",
      );
    }

    this.columnDescriptors = columnDescriptors;
    this.#filterColumnsByName = getColumnsByName(columnDescriptors);
    this.dataMap = dataMap;
    this.key = keyColumn
      ? (dataMap?.[keyColumn] ??
        this.columnDescriptors.findIndex((col) => col.name === keyColumn))
      : 0;
    this.rangeChangeRowset = rangeChangeRowset;
    this.tableSchema = buildTableSchema(columnDescriptors, keyColumn);
    this.viewport = viewport || uuid();
    this.#title = title;

    const columns = columnDescriptors.map((col) => col.name);
    this.#columnMap = buildColumnMap(columns);
    this.dataIndices = buildDataToClientMap(this.#columnMap, this.dataMap);
    this.#data = data.map<DataSourceRowWithBigint>(
      toDataSourceRow(this.key, this.index),
    );

    this.config = {
      ...this._config,
      aggregations: aggregations || this._config.aggregations,
      baseFilterSpec,
      columns,
      filterSpec: filterSpec || this._config.filterSpec,
      groupBy: groupBy || this._config.groupBy,
      sort: sort || this._config.sort,
      tree,
    };

    debug?.(`columnMap: ${JSON.stringify(this.#columnMap)}`);
  }

  async subscribe(
    {
      viewport = this.viewport ?? (this.viewport = uuid()),
      columns,
      aggregations,
      baseFilterSpec,
      range,
      sort,
      groupBy,
      filterSpec,
      tree,
    }: DataSourceSubscribeProps,
    callback: DataSourceSubscribeCallback,
  ) {
    this.clientCallback = callback;
    this.viewport = viewport;
    this.#status = "subscribed";
    this.lastRangeServed = { from: 0, to: 0 };

    if (this.tableSchema.rangeLimits) {
      this.#maxRangeEnd = this.tableSchema.rangeLimits.maxRangeEnd;
    }

    let config = this._config;

    const hasConfigProps =
      aggregations || columns || filterSpec || groupBy || sort || tree;

    if (hasConfigProps) {
      config = {
        ...config,
        aggregations: aggregations || this._config.aggregations,
        baseFilterSpec: baseFilterSpec || this._config.baseFilterSpec,
        columns: columns || this._config.columns,
        filterSpec: filterSpec || this._config.filterSpec,
        groupBy: groupBy || this._config.groupBy,
        sort: sort || this._config.sort,
        tree: tree || this._config.tree,
      };
    }

    const subscribedMessage: DataSourceSubscribedMessage = {
      ...config,
      type: "subscribed",
      clientViewportId: this.viewport,
      range: this.#range,
      tableSchema: this.tableSchema,
    };
    this.clientCallback?.(subscribedMessage);
    this.emit("subscribed", subscribedMessage);

    if (hasConfigProps) {
      if (range) {
        this.constrainRangeToMaxRangeEnd(range);
        this.#range = range;
        this.#keys.reset(this.rangeWithBufferWithinMaxRangeEnd);
      }
      // invoke setter to action config
      this.config = config;
      this.sendRowsToClient(true);
    } else {
      this.sendSizeUpdateToClient();
      this.emit(
        "resize",
        this.processedData ? this.processedData.length : this.#data.length,
        this.#maxRangeEnd,
      );

      if (range && !this.#range.equals(range)) {
        this.range = range;
      } else if (this.#range !== NULL_RANGE) {
        this.sendRowsToClient();
      }

      if (this.range.to !== 0) {
        const pageCount = Math.ceil(
          this.size / (this.range.to - this.range.from),
        );
        this.emit("page-count", pageCount);
      }
    }
  }

  unsubscribe() {
    this.#status = "unsubscribed";
    this.emit("unsubscribed", this.viewport);
    this.removeAllListeners();
    this.clientCallback = undefined;
  }

  suspend() {
    console.log('[ArrayDataSource] suspend');
    if (this.#status !== "unsubscribed") {
      info?.(`suspend #${this.viewport}, current status ${this.#status}`);
      this.#status = "suspended";
      this.emit("suspended", this.viewport);
    }
  }

  resume(callback?: DataSourceSubscribeCallback) {
    const isSuspended = this.#status === "suspended";
    info?.(`resume #${this.viewport}, current status ${this.#status}`);
    if (callback) {
      this.clientCallback = callback;
    }

    if (isSuspended) {
      this.#status = "subscribed";
    }
    this.emit("resumed", this.viewport);
    if (this.selectedRows.size > 0) {
      if (this.selectedRows.has("*")) {
        this.emit("row-selection", this.size);
      } else {
        this.emit("row-selection", this.selectedRows.size);
      }
    }

    this.sendRowsToClient(true);
  }

  disable() {
    this.emit("disabled", this.viewport);
  }

  enable() {
    this.emit("enabled", this.viewport);
  }

  select(selectRequest: Omit<SelectRequest, "vpId">) {
    switch (selectRequest.type) {
      case "SELECT_ROW": {
        const { preserveExistingSelection, rowKey } = selectRequest as Omit<
          SelectRowRequest,
          "vpId"
        >;
        if (!preserveExistingSelection) {
          this.selectedRows.clear();
        }
        this.selectedRows.add(rowKey);
        break;
      }
      case "DESELECT_ROW": {
        const { preserveExistingSelection, rowKey } = selectRequest as Omit<
          SelectRowRequest,
          "vpId"
        >;
        if (!preserveExistingSelection) {
          this.selectedRows.clear();
        } else if (this.selectedRows.has("*")) {
          this.selectedRows.clear();
          for (const key of this.index.keys()) {
            if (key !== rowKey) {
              this.selectedRows.add(key);
            }
          }
        } else {
          this.selectedRows.delete(rowKey);
        }
        break;
      }
      case "SELECT_ROW_RANGE": {
        const { preserveExistingSelection, fromRowKey, toRowKey } =
          selectRequest as Omit<SelectRowRangeRequest, "vpId">;

        if (!preserveExistingSelection) {
          this.selectedRows.clear();
        }

        const fromIdx = this.index.get(fromRowKey);
        const toIdx = this.index.get(toRowKey);
        if (typeof fromIdx === "number" && typeof toIdx === "number") {
          for (let i = fromIdx; i <= toIdx; i++) {
            const { [KEY]: rowKey } = this.#data[i];
            this.selectedRows.add(rowKey);
          }
        }

        break;
      }
      case "SELECT_ALL": {
        this.selectedRows.clear();
        this.selectedRows.add("*");
        break;
      }
      case "DESELECT_ALL": {
        this.selectedRows.clear();
        break;
      }
    }

    this.setRange(this.#range, true);
    this.emit(
      "row-selection",
      selectRequest.type === "SELECT_ALL" ? this.size : this.selectedRows.size,
    );
  }

  private getRowKey(keyOrIndex: string | number) {
    if (typeof keyOrIndex === "string") {
      return keyOrIndex;
    }
    const row = this.getRowAtIndex(keyOrIndex);
    if (row === undefined) {
      throw Error(`row not found at index ${keyOrIndex}`);
    }
    return row?.[KEY];
  }

  openTreeNode(keyOrIndex: string | number) {
    const key = this.getRowKey(keyOrIndex);
    if (this.#treeExpansion) {
      this.#treeExpansion.open(key, hasFilter(this._config));
      this.buildTree();
      this.setRange(this.#range.reset, true);
      return;
    }
    this.openTreeNodes.push(key);
    this.processedData = expandGroup(
      this.openTreeNodes,
      this.#data,
      this._config.groupBy,
      this.#columnMap,
      this.groupMap as GroupMap,
      this.processedData as DataSourceRow[],
    );
    this.setRange(this.#range.reset, true);
  }

  closeTreeNode(keyOrIndex: string | number) {
    const key = this.getRowKey(keyOrIndex);
    if (this.#treeExpansion) {
      this.#treeExpansion.close(
        key,
        getDescendants(this.#treeChildren, key),
        hasFilter(this._config),
      );
      this.buildTree();
      this.setRange(this.#range.reset, true);
      return;
    }
    this.openTreeNodes = this.openTreeNodes.filter((value) => value !== key);
    if (this.processedData) {
      this.processedData = collapseGroup(key, this.processedData);
      this.setRange(this.#range.reset, true);
    }
  }

  get pageSize() {
    return this.#range.to - this.#range.from;
  }

  get links() {
    return this.#links;
  }

  set links(links: LinkDescriptorWithLabel[] | undefined) {
    this.#links = links;
    if (links) {
      this._clientCallback?.({
        clientViewportId: this.viewport,
        type: "vuu-links",
        links,
      });
    }
  }

  get menu() {
    return this._menu;
  }

  get busy() {
    return this.#busyOperations.busy;
  }

  whileBusy<T>(operation: Promise<T>): Promise<T> {
    return this.#busyOperations.track(operation);
  }

  get status() {
    return this.#status;
  }

  get data() {
    return this.#data;
  }

  // Only used by the UpdateGenerator
  get currentData() {
    return this.processedData ?? this.#data;
  }

  get table() {
    return this.tableSchema.table;
  }

  get columns() {
    return this._config.columns;
  }

  set columns(columns: string[]) {
    // ignore calls to set columns, ArrayDataSource always carries all columns
  }

  get config() {
    return this._config;
  }

  set config(config: WithBaseFilter<WithFullConfig>) {
    const originalConfig = this._config;
    const configChanges = this.applyConfig(config);
    if (configChanges) {
      if (config) {
        const newConfig: DataSourceConfig =
          config?.filterSpec?.filter &&
            config?.filterSpec.filterStruct === undefined
            ? {
              ...config,
              filterSpec: {
                filter: config.filterSpec.filter,
                filterStruct: parseFilter(config.filterSpec.filter),
              },
            }
            : config;

        this._config = withConfigDefaults(newConfig);

        if (configChanges.columnsChanged) {
          this.processNewColumns(originalConfig.columns, config.columns);
        }

        const { aggregations, groupBy, tree } = this._config;
        // Experimental, local only: the Vuu server does not support tree yet
        if (tree) {
          if (groupBy.length > 0) {
            throw Error("[ArrayDataSource] tree cannot be used with groupBy");
          }
          if (aggregations.length > 0) {
            throw Error(
              "[ArrayDataSource] tree cannot be used with aggregations",
            );
          }
          if (configChanges.treeChanged || !this.#treeExpansion) {
            this.#treeExpansion = new TreeExpansionState(tree.openDepth);
          } else if (configChanges.filterChanged) {
            this.#treeExpansion.clearFilterState();
          }
          this.buildTree();
        } else {
          this.#treeExpansion = undefined;
          this.#treeChildren.clear();
          this.processConfig(originalConfig, config);
        }
      }

      if (
        configChanges.filterChanged ||
        configChanges.baseFilterChanged ||
        configChanges.groupByChanged ||
        configChanges.treeChanged
      ) {
        requestAnimationFrame(() => {
          this.emit("resize", this.size);
        });
      }

      const isSubscribed = this.#status === "subscribed";
      requestAnimationFrame(() => {
        if (isSubscribed) {
          this.sendSizeUpdateToClient();
          if (this.preserveScrollPositionAcrossConfigChange) {
            this.preserveScrollPositionAcrossConfigChange = false;
          } else {
            this.setRange(this.#range.reset, true);
          }
        }
        // emitted whatever the status, e.g. while suspended during an edit session
        this.emit(
          "config",
          this._config,
          this.range,
          undefined,
          configChanges,
        );
      });
    }
  }

  private processConfig(
    originalConfig: WithBaseFilter<WithFullConfig>,
    config: WithBaseFilter<WithFullConfig>,
  ) {
    let processedData: Array<DataSourceRowWithBigint> | undefined;
    if (hasFilter(config) || hasBaseFilter(config)) {
      const fn = this.getFilterPredicate();
      processedData = this.#data.filter(fn);
    }

    if (hasSort(config)) {
      processedData = sortRows(
        processedData ?? this.#data,
        config.sort,
        this.#columnMap,
      );
    }

    if (
      this.openTreeNodes.length > 0 &&
      isGroupByChanged(originalConfig, config)
    ) {
      if (this._config.groupBy.length === 0) {
        this.openTreeNodes.length = 0;
      } else {
        //TODO purge any openTreeNodes for a no-longer-present groupBy col
      }
    }

    if (hasGroupBy(config)) {
      const [groupedData, groupMap] = groupRows(
        processedData ?? this.#data,
        config.groupBy,
        this.#columnMap,
      );
      this.groupMap = groupMap;
      processedData = groupedData;

      if (this.openTreeNodes.length > 0) {
        processedData = expandGroup(
          this.openTreeNodes,
          this.#data,
          this._config.groupBy,
          this.#columnMap,
          this.groupMap as GroupMap,
          processedData as DataSourceRow[],
        );
      }
    }
    if (processedData) {
      this.processedData = this.indexProcessedData(processedData);
    } else {
      this.processedData = undefined;
    }
  }

  /** The position of a column's values in the rows held in #data. */
  private dataIndexOf(column: string) {
    return this.dataMap
      ? metadataKeys.count + this.dataMap[column]
      : this.#columnMap[column];
  }

  /**
   * Builds the visible rows of a parent-key tree. Rows outside the base
   * filter are left out before the tree is built; the filter shows matching
   * rows with their ancestors.
   */
  private buildTree() {
    const { baseFilterSpec, filterSpec, sort, tree } = this._config;
    if (!tree || !this.#treeExpansion) {
      return;
    }
    const rows = hasBaseFilter(this._config)
      ? this.#data.filter(
        this.getFilterPredicate({
          ...this._config,
          baseFilterSpec: undefined,
          filterSpec: baseFilterSpec as DataSourceFilter,
        }),
      )
      : this.#data;
    const filter = hasFilter(this._config)
      ? this.getFilterPredicate({
        ...this._config,
        baseFilterSpec: undefined,
        filterSpec,
      })
      : undefined;
    const comparator = hasSort(this._config)
      ? sortComparator(
        sort.sortDefs.map<ColIndexSortDef>(({ column, sortType }) => [
          this.dataIndexOf(column),
          sortType,
        ]),
      )
      : undefined;
    const { children, rows: visibleRows } = buildParentTree({
      expansion: this.#treeExpansion,
      filter,
      parentIndex: this.dataIndexOf(tree.parentColumn),
      rows,
      sort: comparator,
    });
    this.#treeChildren = children;
    this.processedData = visibleRows;
  }

  /** Whether a change to this column can move rows in the tree. */
  private isTreeStructureColumn(column?: string) {
    const { filterSpec, sort, tree } = this._config;
    return (
      column === undefined ||
      column === tree?.parentColumn ||
      sort.sortDefs.some((sortDef) => sortDef.column === column) ||
      filterSpec.filter.length > 0 ||
      hasBaseFilter(this._config)
    );
  }

  /** Applies a change to a row of a parent-key tree. */
  private refreshTree(key: string, column?: string) {
    if (this.isTreeStructureColumn(column)) {
      const size = this.size;
      this.buildTree();
      if (this.size !== size) {
        this.sendSizeUpdateToClient();
        this.emit("resize", this.size);
      }
      this.sendRowsToClient(true);
    } else if (this.processedData) {
      const visibleIndex = this.processedData.findIndex(
        (row) => row[KEY] === key,
      );
      const dataRow = this.#data[this.indexOfRowWithKey(key)];
      if (visibleIndex !== -1 && dataRow) {
        const { count } = metadataKeys;
        const updatedRow = this.processedData[visibleIndex]
          .slice(0, count)
          .concat(dataRow.slice(count)) as DataSourceRowWithBigint;
        this.processedData[visibleIndex] = updatedRow;
        const { from, to } = this.#range;
        if (visibleIndex >= from && visibleIndex < to) {
          this.sendRowsToClient(false, updatedRow);
        }
      }
    }
  }

  private processNewColumns(originalColumns: VuuColumns, columns: VuuColumns) {
    const addedColumns = getAddedItems(originalColumns, columns);
    if (addedColumns.length > 0) {
      // const columnsWithoutDescriptors = getMissingItems(
      //   this.columnDescriptors,
      //   addedColumns,
      //   (col) => col.name,
      // );
      // console.warn(`columnsWithoutDescriptors`, {
      //   columnsWithoutDescriptors,
      // });
    }
    this.#columnMap = buildColumnMap(columns);
    this.dataIndices = buildDataToClientMap(this.#columnMap, this.dataMap);
  }

  private indexProcessedData(data: Array<Array<bigint | VuuRowDataItemType>>) {
    // for (let i = 0; i < data.length; i++) {
    //   data[i][0] = i;
    //   data[i][1] = i;
    // }
    // return data;
    return data?.map((row, i) => {
      const dolly = row.slice() as DataSourceRow;
      dolly[0] = i;
      dolly[1] = i;
      return dolly;
    });
  }

  private getFilterPredicate(
    config: WithBaseFilter<WithFullConfig> = this._config,
  ) {
    const {
      filterSpec: { filter, filterStruct: rawFilterStruct },
    } = combineFilters(config);
    // Filters on temporal columns (and serializable filters) are evaluated
    // using the resolved query, so local semantics match those of the server
    // e.g a date '=' clause resolves to a range covering the whole day.
    const columnsByName = getColumnsByNameForFilter(
      this.tableSchema,
      this.#filterColumnsByName,
    );
    const filterStruct =
      rawFilterStruct &&
      filter &&
      filterRequiresResolution(rawFilterStruct, columnsByName)
        ? parseFilter(filter)
        : rawFilterStruct;
    if (filterStruct) {
      // When a dataMap exists use actual raw-data positions so the predicate
      // remains correct after processNewColumns rebuilds #columnMap.
      if (this.dataMap) {
        const { count: offset } = metadataKeys;
        const actualColumnMap: ColumnMap = {};
        for (const [col, idx] of Object.entries(this.dataMap)) {
          actualColumnMap[col] = offset + (idx as number);
        }
        return filterPredicate(actualColumnMap, filterStruct, columnsByName);
      }
      return filterPredicate(this.#columnMap, filterStruct, columnsByName);
    } else {
      throw Error("filter must include filterStruct");
    }
  }

  private applyConfig(
    config: WithBaseFilter<DataSourceConfig>,
    preserveExistingConfigAttributes = false,
  ): DataSourceConfigChanges | undefined {
    const { noChanges, ...otherChanges } = isConfigChanged(
      this._config,
      config,
    );

    if (noChanges !== true) {
      if (config) {
        const newConfig: DataSourceConfig =
          config?.filterSpec?.filter &&
            config?.filterSpec.filterStruct === undefined
            ? {
              ...config,
              filterSpec: {
                filter: config.filterSpec.filter,
                filterStruct: parseFilter(config.filterSpec.filter),
              },
            }
            : config;
        if (preserveExistingConfigAttributes) {
          this._config = {
            ...this._config,
            ...config,
          };
        } else {
          this._config = withConfigDefaults(newConfig);
        }
        return otherChanges;
      }
    }
  }

  get columnMap() {
    return this.#columnMap;
  }

  get selectedRowsCount() {
    return this.selectedRows.size;
  }

  get size() {
    return this.processedData?.length ?? this.#data.length;
  }

  get maxRangeEnd() {
    return this.#maxRangeEnd;
  }

  get range() {
    return this.#range;
  }

  set range(range: Range) {
    this.setRange(range);
  }

  protected delete(row: VuuRowDataItemType[]) {
    console.log(`delete row ${row.join(",")}`);
  }

  protected insert = (row: Array<bigint | VuuRowDataItemType>) => {
    // TODO take sorting, filtering. grouping into account
    const dataSourceRow = toDataSourceRow(this.key, this.index)(row, this.size);
    (this.#data as Array<Array<bigint | VuuRowDataItemType>>).push(
      dataSourceRow,
    );
    if (this.#treeExpansion) {
      this.refreshTree(dataSourceRow[KEY]);
      return;
    }
    const { from, to } = this.#range;
    const [rowIdx] = dataSourceRow;
    const isSorted = hasSort(this.config);
    const isFiltered = hasFilter(this.config) || hasBaseFilter(this.config);
    if (isSorted && isFiltered) {
      const meetsFilterCriteria = this.getFilterPredicate();
      if (meetsFilterCriteria(dataSourceRow)) {
        this.insertIntoSortedData(dataSourceRow);
      }
    } else if (isSorted) {
      this.insertIntoSortedData(dataSourceRow);
    } else if (isFiltered) {
      const meetsFilterCriteria = this.getFilterPredicate();
      if (meetsFilterCriteria(dataSourceRow)) {
        this.processedData?.push(dataSourceRow);
        this.sendSizeUpdateToClient();
        if (rowIdx >= from && rowIdx < to) {
          this.sendRowsToClient();
        }
        this.emit("resize", this.#data.length);
      }
    } else {
      this.sendSizeUpdateToClient();
      if (rowIdx >= from && rowIdx < to) {
        this.sendRowsToClient();
      }
      this.emit("resize", this.size);
    }
  };

  private insertIntoSortedData(row: DataSourceRowWithBigint) {
    const indexedSortDefs = this.config.sort.sortDefs.map<ColIndexSortDef>(
      ({ column, sortType }) => [this.columnMap[column], sortType],
    );

    if (this.processedData) {
      const comparator = sortComparator(indexedSortDefs);
      const insertPos = binarySearch(this.processedData, row, comparator);

      this.sendSizeUpdateToClient();

      if (insertPos === -1) {
        this.processedData?.unshift(row);
        // this.#keys.reset(this.#range);
        if (this.processedData) {
          // horribly inefficient
          this.processedData = this.indexProcessedData(this.processedData);
        }

        if (insertPos <= this.#range.to) {
          this.sendRowsToClient(true);
        }
        if (this.processedData) {
          this.emit("resize", this.processedData.length);
        }
      } else {
        if (this.processedData) {
          this.emit("resize", this.processedData.length);
        }
      }
    }
  }

  private validateDataValue(columnName: string, value: VuuRowDataItemType) {
    const columnDescriptor = this.columnDescriptors.find(
      (col) => col.name === columnName,
    );
    if (columnDescriptor) {
      switch (columnDescriptor.serverDataType) {
        case "int":
          {
            if (typeof value === "number") {
              if (Math.floor(value) !== value) {
                throw Error(`${columnName} is int but value = ${value}`);
              }
            } else if (typeof value === "string") {
              const numericValue = parseFloat(value);
              if (Math.floor(numericValue) !== numericValue) {
                throw Error(`${columnName} is ${value} is not a valid integer`);
              }
            }
          }
          break;
        default:
      }
    } else {
      throw Error(`Unknown column ${columnName}`);
    }
  }

  protected updateDataItem = (
    keyValue: string,
    columnName: string,
    value: VuuRowDataItemType,
  ) => {
    this.validateDataValue(columnName, value);
    // TODO take sorting, filtering. grouping into account
    const colIndex = this.#columnMap[columnName];
    const dataColIndex = this.dataMap?.[columnName];
    const dataIndex = this.indexOfRowWithKey(keyValue);
    if (dataIndex !== -1 && dataColIndex !== undefined) {
      const dataSourceRow = this.#data[dataIndex];
      dataSourceRow[colIndex] = value;
      if (this.#treeExpansion) {
        this.refreshTree(keyValue, columnName);
        return;
      }
      const { from, to } = this.#range;
      const [rowIdx] = dataSourceRow;
      if (rowIdx >= from && rowIdx < to) {
        this.sendRowsToClient(false, dataSourceRow);
      }
    }
  };

  /**
   * The keys of the rows in this viewport, as a Vuu server viewport has
   * them: rows that pass the filter, in sort order. Grouping and tree
   * expansion don't change them. A tree keeps the ancestors of the rows
   * that match, as it shows them.
   */
  getViewportKeys(): string[] {
    const config = this._config;
    let rows = this.#data;
    if (config.tree) {
      if (hasBaseFilter(config)) {
        rows = rows.filter(
          this.getFilterPredicate({
            ...config,
            baseFilterSpec: undefined,
            filterSpec: config.baseFilterSpec as DataSourceFilter,
          }),
        );
      }
      if (hasFilter(config)) {
        rows = this.withAncestors(
          rows,
          this.getFilterPredicate({ ...config, baseFilterSpec: undefined }),
          this.dataIndexOf(config.tree.parentColumn),
        );
      }
    } else if (hasFilter(config) || hasBaseFilter(config)) {
      rows = rows.filter(this.getFilterPredicate());
    }
    if (hasSort(config)) {
      rows = sortRows(rows, config.sort, this.#columnMap);
    }
    return rows.map((row) => row[KEY]);
  }

  /** The rows that match, and the ancestors of each, in their own order. */
  private withAncestors(
    rows: DataSourceRowWithBigint[],
    matches: (row: DataSourceRowWithBigint) => boolean,
    parentIndex: number,
  ) {
    const rowsByKey = new Map(rows.map((row) => [row[KEY], row]));
    const keep = new Set<string>();
    for (const row of rows) {
      let current: DataSourceRowWithBigint | undefined = matches(row)
        ? row
        : undefined;
      while (current && !keep.has(current[KEY])) {
        keep.add(current[KEY]);
        current = rowsByKey.get(String(current[parentIndex]));
      }
    }
    return rows.filter((row) => keep.has(row[KEY]));
  }

  getRowByKey(key: string) {
    const data = this.processedData ?? this.#data;
    return data.find((row) => row[KEY] === key);
  }

  getRowAtIndex(rowIndex: number) {
    return (this.processedData ?? this.#data)[rowIndex];
  }

  indexOfRowWithKey = (key: string) =>
    this.#data.findIndex((row) => row[KEY] === key);

  protected update = (row: VuuRowDataItemType[], columnName: string) => {
    // TODO take sorting, filtering. grouping into account
    const keyValue = String(row[this.key]);
    const dataColIndex = this.dataMap?.[columnName] as number;
    return this.updateDataItem(keyValue, columnName, row[dataColIndex]);
  };

  protected updateRow = (
    row: Array<bigint | VuuRowDataItemType>,
    _columnName?: string,
  ) => {
    // TODO take grouping into account
    const keyValue = String(row[this.key]);
    const dataIndex = this.#data.findIndex((row) => row[KEY] === keyValue);
    if (dataIndex !== -1) {
      const dataSourceRow = toDataSourceRow(this.key)(row, dataIndex);

      // maybe update this in place
      this.#data[dataIndex] = dataSourceRow;

      if (this.#treeExpansion) {
        this.refreshTree(`${keyValue}`, _columnName);
        return;
      }

      const { from, to } = this.rangeWithBufferWithinMaxRangeEnd;

      const isFiltered = hasFilter(this.config) || hasBaseFilter(this.config);
      const isSorted = hasSort(this.config);

      if (isFiltered) {
        // this will accomodate sorted + filtered
        const meetsFilterCriteria = this.getFilterPredicate();
        if (meetsFilterCriteria(dataSourceRow) && this.processedData) {
          const dataIndex = this.processedData.findIndex(
            (row) => row[KEY] === keyValue,
          );
          if (dataIndex !== -1) {
            const existingRow = this.processedData[dataIndex];
            // preserve the metadata, copy the domain data
            const newFilteredRow = existingRow
              .slice(0, 10)
              .concat(dataSourceRow.slice(10)) as DataSourceRow;
            this.processedData[dataIndex] = newFilteredRow;

            if (dataIndex >= from && dataIndex < to) {
              this.sendRowsToClient(false, newFilteredRow);
            }
          }
        } else if (this.processedData) {
          // has the update taken the row out of the filter set ?
          const dataIndex = this.processedData.findIndex(
            (row) => row[KEY] === keyValue,
          );
          if (dataIndex !== -1) {
            console.log('dataRow no longer in filter set');
          }
        }
      } else if (isSorted) {
        if (this.processedData) {
          const dataIndex = this.processedData.findIndex(
            (row) => row[KEY] === keyValue,
          );
          if (dataIndex !== -1) {
            const existingRow = this.processedData[dataIndex];
            // preserve the metadata, copy the domain data
            const newSortedRow = existingRow
              .slice(0, 10)
              .concat(dataSourceRow.slice(10)) as DataSourceRow;
            this.processedData[dataIndex] = newSortedRow;

            if (dataIndex >= from && dataIndex < to) {
              this.sendRowsToClient(false, newSortedRow);
            }
          }
        }
      } else {
        if (dataIndex >= from && dataIndex < to) {
          this.sendRowsToClient(false, dataSourceRow);
        }
      }
    }
  };

  protected handleDeleteFromTable = async (
    key: string,
  ): Promise<true | string> => {
    const dataIndex = this.#data.findIndex((row) => row[KEY] === key);
    if (dataIndex === -1) {
      return "row not found";
    }
    let doomedIndex: number | undefined = undefined;
    if (this.processedData) {
      for (let i = 0; i < this.processedData.length; i++) {
        if (this.processedData[i][KEY] === key) {
          doomedIndex = i;
        } else if (doomedIndex !== undefined) {
          this.processedData[i][0] -= 1;
        }
      }
      if (doomedIndex !== undefined) {
        this.processedData.splice(doomedIndex, 1);
      }
    }

    this.#data.splice(dataIndex, 1);
    for (let i = dataIndex; i < this.#data.length; i++) {
      this.#data[i][0] -= 1;
    }

    if (this.#treeExpansion) {
      this.refreshTree(key);
      return true;
    }

    this.sendSizeUpdateToClient();

    const { from, to } = this.#range;
    const deletedIndex = doomedIndex ?? dataIndex;
    if (deletedIndex >= from && deletedIndex < to) {
      this.#keys.reset(this.rangeWithBufferWithinMaxRangeEnd);
      this.sendRowsToClient(true);
    }

    this.emit("resize", this.size);
    return true;
  };

  private setRange(range: Range, forceFullRefresh = false) {
    this.constrainRangeToMaxRangeEnd(range);

    if (range.from !== this.#range.from || range.to !== this.#range.to) {
      const currentPageCount = Math.ceil(
        this.size / (this.#range.to - this.#range.from),
      );
      const newPageCount = Math.ceil(this.size / (range.to - range.from));

      this.#range = range;
      const keysResequenced = this.#keys.reset(
        this.rangeWithBufferWithinMaxRangeEnd,
      );
      this.sendRowsToClient(forceFullRefresh || keysResequenced);

      requestAnimationFrame(() => {
        // executed within RAF in case this is used to setState/trigger render in listening clients
        if (newPageCount !== currentPageCount) {
          this.emit("page-count", newPageCount);
        }
        this.emit("range", range);
      });
    } else if (forceFullRefresh) {
      this.sendRowsToClient(forceFullRefresh);
    }
  }

  private constrainRangeToMaxRangeEnd(range: Range) {
    if (this.#maxRangeEnd === Number.MAX_SAFE_INTEGER) {
      return;
    }

    const pageSize = Math.max(0, range.to - range.from);

    if (range.from >= this.#maxRangeEnd) {
      range.from = Math.max(0, this.#maxRangeEnd - pageSize);
      range.to = this.#maxRangeEnd;
    } else if (range.to > this.#maxRangeEnd) {
      range.to = this.#maxRangeEnd;
    }
  }

  private get rangeWithBufferWithinMaxRangeEnd(): VuuRange {
    const withBuffer = this.#range.withBuffer;
    return this.#maxRangeEnd === Number.MAX_SAFE_INTEGER
      ? withBuffer
      : {
        from: withBuffer.from,
        to: Math.min(withBuffer.to, this.#maxRangeEnd),
      };
  }

  sendSizeUpdateToClient() {
    this.clientCallback?.({
      clientViewportId: this.viewport,
      mode: "size-only",
      type: "viewport-update",
      size: this.processedData ? this.processedData.length : this.#data.length,
    });
  }

  sendRowsToClient(forceFullRefresh = false, row?: DataSourceRowWithBigint) {
    if (row) {
      this.clientCallback?.({
        clientViewportId: this.viewport,
        mode: "update",
        rows: [
          toClientRow(row, this.#keys, this.selectedRows, this.dataIndices),
        ],
        type: "viewport-update",
      });
    } else {
      const rowRange =
        this.rangeChangeRowset === "delta" && !forceFullRefresh
          ? rangeNewItems(
            this.lastRangeServed,
            this.rangeWithBufferWithinMaxRangeEnd,
          )
          : this.rangeWithBufferWithinMaxRangeEnd;
      const data = this.processedData ?? this.#data;

      const rowsWithinViewport = data
        .slice(rowRange.from, rowRange.to)
        .map((row) =>
          toClientRow(row, this.#keys, this.selectedRows, this.dataIndices),
        );

      this.clientCallback?.({
        clientViewportId: this.viewport,
        mode: "batch",
        range: this.#range,
        rows: rowsWithinViewport,
        size: data.length,
        type: "viewport-update",
      });
      // The client now holds every row in the buffered range, whether this
      // message sent all of them or (delta) only the new ones. Recording
      // anything smaller makes the next range change resend rows the
      // client already has. Clamp to the data, so rows added later are
      // still treated as new.
      const served = this.rangeWithBufferWithinMaxRangeEnd;
      this.lastRangeServed = {
        from: served.from,
        to: Math.min(served.to, data.length),
      };
      // console.log(
      //   `%c[ArrayDataSource] lastRangeServed (${this.lastRangeServed.from}:${this.lastRangeServed.to})`,
      //   "color:green;font-weight:bold;",
      // );
    }
  }

  get aggregations() {
    return this._config.aggregations;
  }

  set aggregations(aggregations: VuuAggregation[]) {
    this._config = {
      ...this._config,
      aggregations,
    };

    const targetData = this.processedData ?? this.#data;
    const leafData = this.#data;

    aggregateData(
      aggregations,
      targetData,
      this._config.groupBy,
      leafData,
      this.#columnMap,
      this.groupMap as GroupMap,
    );
    this.setRange(this.#range.reset, true);

    this.emit("config", this._config, this.range);
  }

  get sort() {
    return this._config.sort;
  }

  set sort(sort: VuuSort) {
    debug?.(`sort ${JSON.stringify(sort)}`);
    this.config = {
      ...this._config,
      sort,
    };
  }

  get baseFilter() {
    return this._config.baseFilterSpec;
  }

  set baseFilter(baseFilter: DataSourceFilter | undefined) {
    debug?.(`baseFilter ${JSON.stringify(baseFilter)}`);
    // TODO check that baseFilter has changed
    this.config = {
      ...this._config,
      baseFilterSpec: baseFilter,
    };
  }

  get filter() {
    return this._config.filterSpec;
  }

  set filter(filter: DataSourceFilter) {
    debug?.(`filter ${JSON.stringify(filter)}`);
    // TODO check that filter has changed
    this.config = {
      ...this._config,
      filterSpec: filter,
    };
  }

  setFilter(filter: Filter, options?: SetFilterOptions) {
    // our own columnDescriptors may carry a type (e.g legacy long columns
    // with a date/time type), these are overridden by any passed in options.
    this.#filterColumnsByName = {
      ...getColumnsByName(this.columnDescriptors),
      ...options?.columnsByName,
    };
    const dataSourceFilter: DataSourceFilter = {
      filter: filterAsQuery(filter, {
        columnsByName: getColumnsByNameForFilter(
          this.tableSchema,
          this.#filterColumnsByName,
        ),
      }),
      filterStruct: filter,
    };
    this.filter = dataSourceFilter;
  }

  clearFilter() {
    this.filter = { filter: "" };
  }

  get groupBy() {
    return this._config.groupBy;
  }

  set groupBy(groupBy: VuuGroupBy) {
    this.config = {
      ...this._config,
      groupBy,
    };
  }

  get title() {
    return this.#title ?? `${this.table.module} ${this.table.table}`;
  }

  set title(title: string) {
    this.#title = title;
    this.emit("title-changed", this.viewport, title);
  }

  get _clientCallback() {
    return this.clientCallback;
  }

  createLink({
    parentVpId,
    link: { fromColumn, toColumn },
  }: LinkDescriptorWithLabel) {
    console.log("create link", {
      parentVpId,
      fromColumn,
      toColumn,
    });
  }

  removeLink() {
    console.log("remove link");
  }

  async remoteProcedureCall<T extends VuuRpcResponse = VuuRpcResponse>() {
    return Promise.reject<T>();
  }

  async menuRpcCall(
    rpcRequest: Omit<VuuRpcRequest, "vpId">,
  ): Promise<VuuRpcResponse> {
    console.log({ rpcRequest });
    return new Promise(() => {
      // TODO
    });
  }

  // All in BaseDataSource
  freeze() {
    if (!this.isFrozen) {
      this.#freezeTimestamp = Date.now();
      this.emit("freeze", true, this.#freezeTimestamp);
      this.preserveScrollPositionAcrossConfigChange = true;
      this.baseFilter = {
        filter: `vuuCreatedTimestamp < ${this.#freezeTimestamp}`,
      };
    } else {
      throw Error(
        "[BaseDataSource] cannot freeze, dataSource is already frozen",
      );
    }
  }
  unfreeze() {
    if (this.isFrozen) {
      const freezeTimestamp = this.#freezeTimestamp as number;
      this.#freezeTimestamp = undefined;
      this.emit("freeze", false, freezeTimestamp);
      this.preserveScrollPositionAcrossConfigChange = true;
      this.baseFilter = {
        filter: "",
      };
    } else {
      throw Error(
        "[BaseDataSource] cannot freeze, dataSource is already frozen",
      );
    }
  }

  get freezeTimestamp() {
    return this.#freezeTimestamp;
  }

  get isFrozen() {
    return typeof this.#freezeTimestamp === "number";
  }
}
