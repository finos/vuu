import type {
  ConnectionQualityMetrics,
  CopyOption,
  SessionDataSourceOverrides,
  SessionType,
  DataSourceCallbackMessage,
  DataSourceConfig,
  DataSourceDataMessage,
  DataSourceRow,
  DataSourceVisualLinksMessage,
  TypeaheadSuggestionProvider,
  VuuUIMessageIn,
  VuuUIMessageInRPC,
  VuuUIMessageInTableMeta,
  VuuUIMessageOutViewport,
  WithBaseFilter,
  WithFilter,
  WithFullConfig,
  WithGroupBy,
  WithSort,
} from "@vuu-ui/vuu-data-types";
import type {
  CreateSessionTableParams,
  LinkDescriptorWithLabel,
  VuuColumns,
  VuuCreateVisualLink,
  VuuFilter,
  VuuRemoveVisualLink,
  VuuRowDataItemType,
  VuuSort,
  VuuTable,
} from "@vuu-ui/vuu-protocol-types";
import type { ColumnMap } from "../column-utils";
import type { ConfigWithVisualLink } from "./BaseDataSource";

export const NoFilter: VuuFilter = { filter: "" };
export const NoSort: VuuSort = { sortDefs: [] };

export const vanillaConfig: WithFullConfig = {
  aggregations: [],
  columns: [],
  filterSpec: NoFilter,
  groupBy: [],
  sort: NoSort,
};

/**
 * Derive the config for a session (edit) datasource from the source (view) datasource config.
 * When the edit table declares its own columns, the view config's filter, groupBy, sort and
 * aggregations are discarded rather than inherited - they may reference view-only columns.
 * A tree is kept when the edit table's columns include its parent column.
 * Tree is experimental, local only: the Vuu server does not support it yet.
 */
export const sessionDataSourceConfig = (
  sourceConfig: WithFullConfig,
  overrideColumns?: VuuColumns,
): WithFullConfig => {
  if (overrideColumns === undefined) {
    return sourceConfig;
  }
  const { tree } = sourceConfig;
  return {
    ...vanillaConfig,
    columns: overrideColumns,
    ...(tree && overrideColumns.includes(tree.parentColumn) ? { tree } : {}),
  };
};

/**
 * The session table name is server generated, so only the module is compared.
 */
export const assertExpectedSessionTable = (
  sessionTable: VuuTable,
  expectedTable?: VuuTable,
) => {
  if (expectedTable && expectedTable.module !== sessionTable.module) {
    throw Error(
      `[datasource-utils] session table ${sessionTable.module}/${sessionTable.table} does not match expected edit table module ${expectedTable.module}`,
    );
  }
};

/**
 * Build the params for a `createSessionTable` RPC. `sessionTableName` and
 * `columnsToCopy` are only included when the overrides supply them, so a
 * request without them is unchanged. An array of columns is sent as a
 * comma-separated string.
 */
export const createSessionTableParams = (
  copyOption: CopyOption,
  sessionType: SessionType,
  overrides?: SessionDataSourceOverrides,
): CreateSessionTableParams => {
  const params: CreateSessionTableParams = { copyOption, sessionType };
  if (overrides?.sessionTableName !== undefined) {
    params.sessionTableName = overrides.sessionTableName;
  }
  const columnsToCopy = overrides?.columnsToCopy;
  if (columnsToCopy !== undefined) {
    params.columnsToCopy =
      columnsToCopy === "*" ? "*" : columnsToCopy.join(",");
  }
  return params;
};

export const stripVisualLink = (
  configWithVisualLink: ConfigWithVisualLink,
): WithBaseFilter<WithFullConfig> => {
  if (configWithVisualLink.visualLink) {
    const { visualLink, ...config } = configWithVisualLink;
    return config;
  } else {
    return configWithVisualLink;
  }
};

export type DataSourceConfigChanges = {
  aggregationsChanged: boolean;
  baseFilterChanged: boolean;
  columnsChanged: boolean;
  filterChanged: boolean;
  groupByChanged: boolean;
  sortChanged: boolean;
  treeChanged: boolean;
  visualLinkChanged: boolean;
};

export type MaybeDataSourceConfigChanges = DataSourceConfigChanges & {
  noChanges: boolean;
};

type DataConfigPredicate = (
  config: WithBaseFilter<DataSourceConfig>,
  newConfig: WithBaseFilter<DataSourceConfig>,
) => boolean;

const equivalentAggregations: DataConfigPredicate = (
  { aggregations: agg1 },
  { aggregations: agg2 },
) =>
  (agg1 === undefined && agg2?.length === 0) ||
  (agg2 === undefined && agg1?.length === 0);

const equivalentColumns: DataConfigPredicate = (
  { columns: cols1 },
  { columns: cols2 },
) =>
  (cols1 === undefined && cols2?.length === 0) ||
  (cols2 === undefined && cols1?.length === 0);

const equivalentFilter: DataConfigPredicate = (
  { filterSpec: f1 },
  { filterSpec: f2 },
) =>
  (f1 === undefined && f2?.filter === "") ||
  (f2 === undefined && f1?.filter === "");

const equivalentGroupBy: DataConfigPredicate = (
  { groupBy: val1 },
  { groupBy: val2 },
) =>
  (val1 === undefined && val2?.length === 0) ||
  (val2 === undefined && val1?.length === 0);

const equivalentSort: DataConfigPredicate = ({ sort: s1 }, { sort: s2 }) =>
  (s1 === undefined && s2?.sortDefs.length === 0) ||
  (s2 === undefined && s1?.sortDefs.length === 0);

const exactlyTheSame = (a: unknown, b: unknown) => {
  if (a === b) {
    return true;
  } else if (a === undefined && b === undefined) {
    return true;
  } else {
    return false;
  }
};

const isAggregationsChanged: DataConfigPredicate = (config, newConfig) => {
  const { aggregations: agg1 } = config;
  const { aggregations: agg2 } = newConfig;
  if (exactlyTheSame(agg1, agg2) || equivalentAggregations(config, newConfig)) {
    return false;
  } else if (agg1 === undefined || agg2 === undefined) {
    return true;
  } else if (agg1.length !== agg2.length) {
    return true;
  }
  return agg1.some(
    ({ column, aggType }, i) =>
      column !== agg2[i].column || aggType !== agg2[i].aggType,
  );
};

const isColumnsChanged: DataConfigPredicate = (config, newConfig) => {
  const { columns: cols1 } = config;
  const { columns: cols2 } = newConfig;

  if (exactlyTheSame(cols1, cols2) || equivalentColumns(config, newConfig)) {
    return false;
  } else if (cols1 === undefined || cols2 === undefined) {
    return true;
  } else if (cols1?.length !== cols2?.length) {
    return true;
  }
  return cols1.some((column, i) => column !== cols2?.[i]);
};

export const isBaseFilterChanged: DataConfigPredicate = (c1, c2) => {
  if (equivalentFilter(c1, c2)) {
    return false;
  } else {
    return c1.baseFilterSpec?.filter !== c2.baseFilterSpec?.filter;
  }
};

export const isFilterChanged: DataConfigPredicate = (c1, c2) => {
  if (equivalentFilter(c1, c2)) {
    return false;
  } else {
    return c1.filterSpec?.filter !== c2.filterSpec?.filter;
  }
};

export const isGroupByChanged: DataConfigPredicate = (config, newConfig) => {
  const { groupBy: g1 } = config;
  const { groupBy: g2 } = newConfig;
  if (exactlyTheSame(g1, g2) || equivalentGroupBy(config, newConfig)) {
    return false;
  } else if (g1 === undefined || g2 === undefined) {
    return true;
  } else if (g1?.length !== g2?.length) {
    return true;
  }
  return g1.some((column, i) => column !== g2?.[i]);
};

const isSortChanged: DataConfigPredicate = (config, newConfig) => {
  const { sort: s1 } = config;
  const { sort: s2 } = newConfig;
  if (exactlyTheSame(s1, s2) || equivalentSort(config, newConfig)) {
    return false;
  } else if (s1 === undefined || s2 === undefined) {
    return true;
  } else if (s1?.sortDefs.length !== s2?.sortDefs.length) {
    return true;
  }
  return s1.sortDefs.some(
    ({ column, sortType }, i) =>
      column !== s2.sortDefs[i].column || sortType !== s2.sortDefs[i].sortType,
  );
};

const isTreeChanged: DataConfigPredicate = ({ tree: t1 }, { tree: t2 }) => {
  if (exactlyTheSame(t1, t2)) {
    return false;
  }
  if (t1 === undefined || t2 === undefined) {
    return true;
  }
  return (
    t1.parentColumn !== t2.parentColumn ||
    (t1.openDepth ?? 0) !== (t2.openDepth ?? 0)
  );
};

const isVisualLinkChanged: DataConfigPredicate = (
  { visualLink: v1 },
  { visualLink: v2 },
) => {
  if (exactlyTheSame(v1, v2)) {
    return false;
  }
  if (v1 === undefined || v2 === undefined) {
    return true;
  }
  return v1.label !== v2.label || v1.parentVpId !== v2.parentVpId;
};

export const NO_CONFIG_CHANGES: MaybeDataSourceConfigChanges = {
  aggregationsChanged: false,
  baseFilterChanged: false,
  columnsChanged: false,
  filterChanged: false,
  groupByChanged: false,
  noChanges: true,
  sortChanged: false,
  treeChanged: false,
  visualLinkChanged: false,
};

export const isConfigChanged = (
  config: DataSourceConfig | undefined,
  newConfig: DataSourceConfig | undefined,
): MaybeDataSourceConfigChanges => {
  if (exactlyTheSame(config, newConfig)) {
    return NO_CONFIG_CHANGES;
  }

  if (config === undefined && newConfig == undefined) {
    return NO_CONFIG_CHANGES;
  } else if (config === undefined) {
    return isConfigChanged({}, newConfig);
  } else if (newConfig === undefined) {
    return isConfigChanged(config, {});
  }

  const aggregationsChanged = isAggregationsChanged(config, newConfig);
  const baseFilterChanged = isBaseFilterChanged(config, newConfig);
  const columnsChanged = isColumnsChanged(config, newConfig);
  const filterChanged = isFilterChanged(config, newConfig);
  const groupByChanged = isGroupByChanged(config, newConfig);
  const sortChanged = isSortChanged(config, newConfig);
  const treeChanged = isTreeChanged(config, newConfig);
  const visualLinkChanged = isVisualLinkChanged(config, newConfig);

  const noChanges = !(
    aggregationsChanged ||
    baseFilterChanged ||
    columnsChanged ||
    filterChanged ||
    groupByChanged ||
    sortChanged ||
    treeChanged ||
    visualLinkChanged
  );

  return {
    aggregationsChanged,
    baseFilterChanged,
    columnsChanged,
    filterChanged,
    groupByChanged,
    noChanges,
    sortChanged,
    treeChanged,
    visualLinkChanged,
  };
};

export const hasGroupBy = (
  config?: WithBaseFilter<DataSourceConfig>,
): config is WithGroupBy =>
  config !== undefined &&
  config.groupBy !== undefined &&
  config.groupBy.length > 0;

export const hasBaseFilter = (
  config?: WithBaseFilter<DataSourceConfig>,
): config is WithFilter =>
  config?.baseFilterSpec !== undefined &&
  config.baseFilterSpec.filter.length > 0;

export const hasFilter = (config?: DataSourceConfig): config is WithFilter =>
  config?.filterSpec !== undefined && config.filterSpec.filter.length > 0;

export const hasSort = (config?: DataSourceConfig): config is WithSort =>
  config?.sort !== undefined &&
  Array.isArray(config.sort?.sortDefs) &&
  config.sort.sortDefs.length > 0;

export const isTypeaheadSuggestionProvider = (
  source: unknown,
): source is TypeaheadSuggestionProvider =>
  typeof (source as TypeaheadSuggestionProvider)["getTypeaheadSuggestions"] ===
  "function";

export const isTableSchemaMessage = (
  message: VuuUIMessageIn,
): message is VuuUIMessageInTableMeta => message.type === "TABLE_META_RESP";

export const isConnectionQualityMetrics = (
  msg: object,
): msg is ConnectionQualityMetrics =>
  (msg as ConnectionQualityMetrics).type === "connection-metrics";

export const messageHasResult = (msg: object): msg is VuuUIMessageInRPC =>
  typeof (msg as VuuUIMessageInRPC).result !== "undefined";

export const isVisualLinkMessage = (
  msg: unknown,
): msg is VuuCreateVisualLink | VuuRemoveVisualLink =>
  (msg as VuuCreateVisualLink).type.endsWith("_VISUAL_LINK");

export const isVisualLinksMessage = (
  msg: unknown,
): msg is DataSourceVisualLinksMessage =>
  (msg as DataSourceVisualLinksMessage).type === "vuu-links";

export const isViewportMessage = (
  msg: object,
): msg is VuuUIMessageOutViewport => "viewport" in msg;

export type DataSourceDataMessageWithRows = Omit<
  DataSourceDataMessage,
  "rows"
> & {
  rows: DataSourceRow[];
};
export type DataSourceDataMessageWithSize = Omit<
  DataSourceDataMessage,
  "size"
> & {
  size: number;
};
export const messageHasDataRows = (
  message: DataSourceCallbackMessage,
): message is DataSourceDataMessageWithRows =>
  message.type === "viewport-update" && Array.isArray(message.rows);

export const messageHasSize = (
  message: DataSourceCallbackMessage,
): message is DataSourceDataMessageWithSize =>
  message.type === "viewport-update" && typeof message.size === "number";

export const withConfigDefaults = (
  config: WithBaseFilter<DataSourceConfig>,
): WithBaseFilter<WithFullConfig> & {
  visualLink?: LinkDescriptorWithLabel;
} => {
  if (
    config.aggregations &&
    config.baseFilterSpec &&
    config.columns &&
    config.filterSpec &&
    config.groupBy &&
    config.sort
  ) {
    return config as WithFullConfig;
  } else {
    const {
      aggregations = [],
      baseFilterSpec: baseFilter = { filter: "" },
      columns = [],
      filterSpec: filter = { filter: "" },
      groupBy = [],
      sort = { sortDefs: [] },
      tree,
      visualLink,
    } = config;

    return {
      aggregations,
      baseFilterSpec: baseFilter,
      columns,
      filterSpec: filter,
      groupBy,
      sort,
      tree,
      visualLink,
    };
  }
};

export type Entity = Record<string, VuuRowDataItemType>;
// export type EntityKey<T extends Entity = Entity> = Extract<keyof T, "string">;

export const dataSourceRowToEntity = <T extends Entity = Entity>(
  row: DataSourceRow,
  columnMap: ColumnMap,
) =>
  Object.entries(columnMap).reduce(
    (entity, [name, index]) => ({
      ...entity,
      [name]: row[index],
    }),
    {} as T,
  );
