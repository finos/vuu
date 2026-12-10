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
import type { FilterHandler } from "@vuu-ui/vuu-filter-types";
import { VuuRange } from "@vuu-ui/vuu-protocol-types";
import { useTableConfig } from "@vuu-ui/vuu-table";
import { useColumnSetsState } from "@vuu-ui/vuu-table-extras";
import {
  ColumnDescriptor,
  TableConfig,
  TableConfigChangeHandler,
} from "@vuu-ui/vuu-table-types";
import {
  FilterTableFeatureProps,
  applyDefaultColumnConfig,
  getColumnsByName,
  isConfigChanged,
  toColumnName,
  useShellContext,
} from "@vuu-ui/vuu-utils";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { alsoAppliedValues } from "./AlsoApplied";
import type { ColumnsPanelProps } from "./ColumnsPanel";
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

  // The quick filter fields while no column set is shown, kept with the
  // panel. A column set shows its own.
  const [panelQuickFilterColumns, setPanelQuickFilterColumns] = useState<
    string[]
  >(filterConfigFromState?.quickFilterColumns ?? []);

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

  const { getDefaultColumnConfig, handleRpcResponse } = useShellContext();

  // Without a saved table config, the table shows the columns the data
  // source subscribes to, so the two agree.
  const initialTableConfig = useMemo(() => {
    const defaultColumns = applyDefaultColumnConfig(
      tableSchema,
      getDefaultColumnConfig,
    );
    const subscribedColumns = datasourceConfigFromState?.columns;
    return {
      ...defaultTableConfig,
      ...tableConfigFromState,
      columns:
        tableConfigFromState?.columns ||
        (subscribedColumns
          ? subscribedColumns.flatMap((name) =>
              defaultColumns.filter((column) => column.name === name),
            )
          : defaultColumns),
    };
  }, [
    datasourceConfigFromState,
    getDefaultColumnConfig,
    tableConfigFromState,
    tableSchema,
  ]);

  const { tableConfig, columnModel, onTableDisplayAttributeChange } =
    useTableConfig({
      // TODO saved available columns
      availableColumns: tableSchema.columns,
      config: initialTableConfig,
      dataSource,
      onTableConfigChange: handleTableConfigChange,
    });

  const columnSetModel = useColumnSets({ columnModel, panelState });
  // Re-render as the column set in view, and its quick filters, change.
  useColumnSetsState(columnSetModel);

  // With no set shown, a new set saves the panel's own quick filter fields.
  useEffect(() => {
    if (columnSetModel.activeColumnSet === undefined) {
      columnSetModel.setQuickFilterColumns(panelQuickFilterColumns);
    }
  }, [columnSetModel, panelQuickFilterColumns]);

  const quickFilterColumns =
    columnSetModel.activeColumnSet === undefined
      ? panelQuickFilterColumns
      : (columnSetModel.quickFilterColumns ?? panelQuickFilterColumns);
  const quickFilterColumnsRef = useRef(quickFilterColumns);
  quickFilterColumnsRef.current = quickFilterColumns;

  const handleChangeQuickFilterColumns = useCallback(
    (columns: string[]) => {
      if (columnSetModel.activeColumnSet) {
        columnSetModel.setQuickFilterColumns(columns);
      } else {
        setPanelQuickFilterColumns(columns);
        save?.(
          { ...filterConfigFromState, quickFilterColumns: columns },
          "filter-config",
        );
      }
    },
    [columnSetModel, filterConfigFromState, save],
  );

  // Filters and quick filters can be on any column of the table, shown or
  // not.
  const filterColumns = useMemo<ColumnDescriptor[]>(
    () =>
      tableSchema.columns.map(
        (column) =>
          tableConfig.columns.find(({ name }) => name === column.name) ??
          column,
      ),
    [tableConfig.columns, tableSchema.columns],
  );
  const columnsByName = useMemo(
    () => getColumnsByName(filterColumns),
    [filterColumns],
  );
  const handleApplyFilter = useCallback<FilterHandler>(
    (filter) => dataSource.setFilter?.(filter, { columnsByName }),
    [columnsByName, dataSource],
  );
  const handleClearFilter = useCallback(
    () => dataSource.clearFilter?.(),
    [dataSource],
  );

  const alsoApplied = useMemo(
    () => alsoAppliedValues(quickFilterValues, quickFilterColumns),
    [quickFilterColumns, quickFilterValues],
  );
  const clearAlsoApplied = useCallback(
    (column: string) => {
      const { [column]: _, ...values } = quickFilterValues;
      handleQuickFilterValuesChange(values);
    },
    [handleQuickFilterValuesChange, quickFilterValues],
  );

  const columnsPanelProps = useMemo<ColumnsPanelProps>(
    () => ({
      columnModel,
      columnSetModel,
      getQuickFilterColumns: () => quickFilterColumnsRef.current,
      onChangeQuickFilterColumns: handleChangeQuickFilterColumns,
      quickFilterItems: filterColumns.map(({ label, name }) => ({
        label: label ?? name,
        name,
      })),
    }),
    [
      columnModel,
      columnSetModel,
      filterColumns,
      handleChangeQuickFilterColumns,
    ],
  );

  const filterBarProps: FilterBarProps = {
    QuickFilterProps: {
      // Values on fields a column set doesn't show still apply: they show
      // as Also applied.
      applyHiddenValues: true,
      defaultQuickFilterColumns: [],
      onChangeQuickFilterColumns: handleChangeQuickFilterColumns,
      onQuickFilterChange: handleQuickFilterChange,
      onQuickFilterValuesChange: handleQuickFilterValuesChange,
      quickFilterColumns,
      quickFilterValues,
    },
    columnDescriptors: filterColumns,
    defaultFilterMode: filterConfigFromState?.filterMode ?? "quick-filter",
    filterState,
    onApplyFilter: handleApplyFilter,
    onChangeFilterMode: handleChangeFilterMode,
    onClearFilter: handleClearFilter,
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
    alsoApplied,
    clearAlsoApplied,
    columnSetModel,
    columnsPanelProps,
    filterColumns,
    displaySettings,
    filterCount,
    menuBuilder,
    filterBarProps,
    menuActionHandler,
    onTableDisplayAttributeChange,
    tableProps,
  };
};
