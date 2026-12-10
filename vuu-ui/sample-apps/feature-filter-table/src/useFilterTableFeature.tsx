import { useIdMemo } from "@salt-ds/core";
import {
  MenuActionConfig,
  useSessionDataSource,
  useVuuMenuActions,
} from "@vuu-ui/vuu-data-react";
import {
  DataSourceConfig,
  DataSourceConfigChangeHandler,
  DataSourceSuspenseProps,
  DataSourceVisualLinkCreatedMessage,
  SchemaColumn,
} from "@vuu-ui/vuu-data-types";
import {
  FilterBarProps,
  FilterMode,
  QuickFilterProps,
  QuickFilterValues,
} from "@vuu-ui/vuu-filters";
import { VuuRange } from "@vuu-ui/vuu-protocol-types";
import { useTableConfig } from "@vuu-ui/vuu-table";
import { TableConfig, TableConfigChangeHandler } from "@vuu-ui/vuu-table-types";
import {
  FilterTableFeatureProps,
  applyDefaultColumnConfig,
  isConfigChanged,
  toColumnName,
  useShellContext,
} from "@vuu-ui/vuu-utils";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  appliedFilterCount,
  usePanelDisplaySettings,
} from "./usePanelDisplaySettings";
import { useColumnSets } from "./useColumnSets";
import { usePanelState } from "./usePanelState";
import { usePersistFilterState } from "./usePersistFilterState";
import { useSavedFiltersStore } from "./useSavedFiltersStore";
import { useVisualLinks } from "./useVisualLinks";

const NO_CONFIG: FilterTableConfig = {};

const defaultTableConfig: Partial<TableConfig> = {
  columnLayout: "fit",
  columnDefaultWidth: 130,
  rowSeparators: true,
  zebraStripes: true,
};

type FilterTableConfig = {
  "available-columns"?: SchemaColumn[];
  "datasource-config"?: DataSourceConfig;
  "filter-config"?: Pick<FilterBarProps, "filterMode"> &
    Pick<QuickFilterProps, "quickFilterColumns">;
  "quick-filter-values"?: QuickFilterValues;
  "table-config"?: TableConfig;
};

const DisableOnSuspend: DataSourceSuspenseProps = {
  escalateToDisable: true,
};

export interface VuuFilterTableFeatureProps extends FilterTableFeatureProps {
  /**
   * The id of the @vuu-ui/workspace panel hosting the feature. With it, the
   * feature's state is saved with the workspace; without it, with the
   * enclosing vuu-layout View.
   */
  componentId?: string;
  /** The panel title, used as the data source title in a workspace panel. */
  title?: string;
}

export const useFilterTableFeature = ({
  componentId,
  tableSchema,
  title: titleProp,
}: VuuFilterTableFeatureProps) => {
  const panelState = usePanelState(componentId, titleProp);
  const { dispatch, id, load, save, title } = panelState;
  const savedFiltersStore = useSavedFiltersStore(panelState.inWorkspacePanel);
  const {
    filterState,
    onFilterDeleted,
    onFilterRenamed,
    onFilterStateChanged,
  } = usePersistFilterState({
    panelState,
    savedFiltersStore,
    tableSchema,
  });

  const {
    // "available-columns": availableColumnsFromState,
    "datasource-config": datasourceConfigFromState,
    "filter-config": filterConfigFromState,
    "quick-filter-values": quickFilterValuesFromState,
    "table-config": tableConfigFromState,
  } = useMemo<FilterTableConfig>(() => load?.() ?? NO_CONFIG, [load]);

  const sessionKey = useIdMemo(id);

  const [quickFilterColumns, setQuickFilterColumns] = useState<string[]>(
    filterConfigFromState?.quickFilterColumns ?? [],
  );

  const handleDataSourceConfigChange =
    useCallback<DataSourceConfigChangeHandler>(
      (
        config: DataSourceConfig | undefined,
        _range: VuuRange,
        confirmed?: boolean,
      ) => {
        if (confirmed !== false) {
          const { noChanges } = isConfigChanged(
            dataSourceConfigRef.current,
            config,
          );
          if (noChanges === false) {
            dataSourceConfigRef.current = config;
            save?.(config, "datasource-config");
          }
        }
      },
      [save],
    );

  const dataSourceConfigRef = useRef<DataSourceConfig | undefined>(undefined);

  const { getDataSource } = useSessionDataSource({
    onConfigChange: handleDataSourceConfigChange,
  });

  const dataSource = getDataSource(sessionKey, {
    ...datasourceConfigFromState,
    columns:
      datasourceConfigFromState?.columns ??
      tableSchema.columns.map(toColumnName),
    suspenseProps: DisableOnSuspend,
    table: tableSchema.table,
  });

  useVisualLinks(dataSource, dispatch);

  const handleAvailableColumnsChange = useCallback(
    (columns: SchemaColumn[]) => {
      save?.(columns, "available-columns");
    },
    [save],
  );

  const handleTableConfigChange = useCallback<TableConfigChangeHandler>(
    (config) => {
      save?.(config, "table-config");
    },
    [save],
  );

  const handleChangeFilterMode = useCallback(
    (filterMode: FilterMode) => {
      save?.({ ...filterConfigFromState, filterMode }, "filter-config");
    },
    [filterConfigFromState, save],
  );

  const [quickFilterValues, setQuickFilterValues] = useState<QuickFilterValues>(
    quickFilterValuesFromState ?? {},
  );
  const handleQuickFilterValuesChange = useCallback(
    (values: QuickFilterValues) => {
      setQuickFilterValues(values);
      save?.(
        Object.keys(values).length > 0 ? values : undefined,
        "quick-filter-values",
      );
    },
    [save],
  );

  const [quickFilterCount, setQuickFilterCount] = useState(0);
  const handleQuickFilterChange = useCallback(
    (_filter: unknown, count: number) => setQuickFilterCount(count),
    [],
  );

  const handleChangeQuickFilterColumns = useCallback(
    (columns: string[]) => {
      setQuickFilterColumns(columns);
      save?.(
        { ...filterConfigFromState, quickFilterColumns: columns },
        "filter-config",
      );
    },
    [filterConfigFromState, save],
  );

  const { getDefaultColumnConfig, handleRpcResponse } = useShellContext();

  const initialTableConfig = useMemo(
    () => ({
      ...defaultTableConfig,
      ...tableConfigFromState,
      columns:
        tableConfigFromState?.columns ||
        applyDefaultColumnConfig(tableSchema, getDefaultColumnConfig),
    }),
    [getDefaultColumnConfig, tableConfigFromState, tableSchema],
  );

  const { tableConfig, columnModel, onTableDisplayAttributeChange } =
    useTableConfig({
      // TODO saved available columns
      availableColumns: tableSchema.columns,
      config: initialTableConfig,
      dataSource,
      onTableConfigChange: handleTableConfigChange,
    });

  const columnSetModel = useColumnSets({
    columnModel,
    panelState,
    tableSchema,
  });

  const filterBarProps: Omit<
    FilterBarProps,
    "onApplyFilter" | "onClearFilter"
  > = {
    QuickFilterProps: {
      onChangeQuickFilterColumns: handleChangeQuickFilterColumns,
      onQuickFilterChange: handleQuickFilterChange,
      onQuickFilterValuesChange: handleQuickFilterValuesChange,
      quickFilterColumns,
      quickFilterValues,
    },
    columnDescriptors: tableConfig.columns,
    defaultFilterMode: filterConfigFromState?.filterMode ?? "quick-filter",
    filterState,
    onChangeFilterMode: handleChangeFilterMode,
    onFilterDeleted,
    onFilterRenamed,
    onFilterStateChanged,
    variant: "full-filters",
    vuuTable: tableSchema.table,
  };

  const tableProps = {
    config: { ...tableConfig },
    dataSource,
    height: "auto",
    onAvailableColumnsChange: handleAvailableColumnsChange,
    onConfigChange: handleTableConfigChange,
    renderBufferSize: 20,
    rowSelectionBorder: true,
  };

  // It is important that these values are not assigned in advance. They
  // are accessed at the point of construction of ContextMenu
  const menuActionConfig: MenuActionConfig = useMemo(
    () => ({
      get visualLink() {
        return load?.("visual-link") as DataSourceVisualLinkCreatedMessage;
      },
    }),
    [load],
  );

  useEffect(() => {
    if (title && dataSource.title !== title) {
      dataSource.title = title;
    }
  }, [dataSource, title]);

  const { menuBuilder, menuActionHandler } = useVuuMenuActions({
    dataSource,
    menuActionConfig,
    onRpcResponse: handleRpcResponse,
  });

  const displaySettings = usePanelDisplaySettings(panelState);
  const filterCount = appliedFilterCount(filterState, quickFilterCount);

  return {
    columnModel,
    columnSetModel,
    displaySettings,
    filterCount,
    menuBuilder,
    filterBarProps,
    menuActionHandler,
    onTableDisplayAttributeChange,
    tableProps,
  };
};
