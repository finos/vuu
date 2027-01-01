import { useIdMemo } from "@salt-ds/core";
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
import {
  applyColumnSettings,
  applyDataTypeDefaults,
  getActiveColumnSetColumns,
  removeDataTypeDefaults,
  useColumnSetsState,
  useDataFormattingDefaults,
  MenuActionConfig,
  useVuuMenuActions,
} from "@vuu-ui/vuu-table-extras";
import { useSessionDataSource, useContextPanelAvailable } from "@vuu-ui/core";
import {
  ColumnDescriptor,
  DefaultColumnConfiguration,
  TableConfig,
  TableConfigChangeHandler,
  TableDisplayAttributes,
} from "@vuu-ui/vuu-table-types";
import {
  FilterTableFeatureProps,
  applyDefaultColumnConfig,
  getColumnsByName,
  isConfigChanged,
  toColumnName,
} from "@vuu-ui/vuu-utils";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { alsoAppliedValues } from "./AlsoApplied";
import {
  appliedFilterCount,
  usePanelDisplaySettings,
} from "./usePanelDisplaySettings";
import { useColumnSets, useSavedColumnSets } from "./useColumnSets";
import { usePanelState } from "./usePanelState";
import { usePersistFilterState } from "./usePersistFilterState";
import { useSavedFiltersStore } from "./useSavedFiltersStore";

const NO_CONFIG: FilterTableConfig = {};
const NO_COLUMNS: string[] = [];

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
  /** Set in Table settings, they take precedence over table-config. */
  "table-display"?: TableDisplayAttributes;
};

const DisableOnSuspend: DataSourceSuspenseProps = {
  escalateToDisable: true,
};

export interface VuuFilterTableFeatureProps extends FilterTableFeatureProps {
  /**
   * The id of the panel hosting the feature. With it, the feature's state is
   * saved with the enclosing workspace; without it, state is not
   * saved.
   */
  componentId?: string;
  /**
   * More buttons for the footer, after the built-in ones. They render inside
   * the table's DataSourceProvider and ContextPanelProvider.
   */
  footerActions?: ReactNode;
  /** Default settings for a column, by table and column name. */
  getDefaultColumnConfig?: DefaultColumnConfiguration;
  /** The panel title, used as the data source title. */
  title?: string;
}

export const useFilterTableFeature = ({
  componentId,
  getDefaultColumnConfig,
  tableSchema,
  title: titleProp,
}: VuuFilterTableFeatureProps) => {
  const panelState = usePanelState(componentId, titleProp);
  const isContextPanelAvailable = useContextPanelAvailable();
  const { id, load, save, title } = panelState;
  const savedFiltersStore = useSavedFiltersStore();
  const { defaults: dataFormattingDefaults } = useDataFormattingDefaults();

  const {
    filterState,
    getSavedFilters,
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
    "table-display": tableDisplayFromState,
  } = useMemo<FilterTableConfig>(() => load?.() ?? NO_CONFIG, [load]);

  const sessionKey = useIdMemo(id);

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

  const handleAvailableColumnsChange = useCallback(
    (columns: SchemaColumn[]) => {
      save?.(columns, "available-columns");
    },
    [save],
  );

  const handleTableConfigChange = useCallback<TableConfigChangeHandler>(
    (config) => {
      // A column is selected only to highlight it while it is edited, and
      // its data type's defaults are not its own.
      const columns = config.columns.map(({ selected: _, ...column }) =>
        removeDataTypeDefaults(column, dataFormattingDefaults),
      );
      save?.({ ...config, columns }, "table-config");
    },
    [dataFormattingDefaults, save],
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

  const defaultColumnSets = useSavedColumnSets(panelState);

  // Every column of the table, with its default config and the settings
  // made in Column settings.
  const availableColumns = useMemo(
    () =>
      applyColumnSettings(
        applyDefaultColumnConfig(tableSchema, getDefaultColumnConfig),
        defaultColumnSets.columnSettings,
      ),
    [defaultColumnSets, getDefaultColumnConfig, tableSchema],
  );

  // The columns of the column set shown or, with none, those last shown.
  // Without a saved table config, the table shows the columns the data
  // source subscribes to, so the two agree.
  const initialTableConfig = useMemo(() => {
    const subscribedColumns = datasourceConfigFromState?.columns;
    const savedColumns = tableConfigFromState?.columns
      ? applyColumnSettings(
          tableConfigFromState.columns,
          defaultColumnSets.columnSettings,
        )
      : undefined;
    return {
      ...defaultTableConfig,
      ...tableConfigFromState,
      ...tableDisplayFromState,
      columns:
        getActiveColumnSetColumns(defaultColumnSets, availableColumns) ??
        savedColumns ??
        (subscribedColumns
          ? subscribedColumns.flatMap((name) =>
              availableColumns.filter((column) => column.name === name),
            )
          : availableColumns),
    };
  }, [
    availableColumns,
    datasourceConfigFromState,
    defaultColumnSets,
    tableConfigFromState,
    tableDisplayFromState,
  ]);

  const { tableConfig, columnModel, onTableDisplayAttributeChange } =
    useTableConfig({
      availableColumns,
      config: initialTableConfig,
      dataSource,
      onTableConfigChange: handleTableConfigChange,
    });

  const handleTableDisplayChange = useCallback(
    (attributes: TableDisplayAttributes) => {
      onTableDisplayAttributeChange(attributes);
      save?.(attributes, "table-display");
    },
    [onTableDisplayAttributeChange, save],
  );

  const columnSetModel = useColumnSets({
    columnModel,
    defaultColumnSets,
    panelState,
  });
  // Re-render as the column set in view, and its quick filters, change.
  useColumnSetsState(columnSetModel);

  // With no set shown, the quick filter fields are kept with the panel. A
  // column set shows its own.
  useEffect(() => {
    if (
      columnSetModel.activeColumnSet === undefined &&
      columnSetModel.quickFilterColumns === undefined
    ) {
      columnSetModel.setQuickFilterColumns(
        filterConfigFromState?.quickFilterColumns ?? [],
      );
    }
  }, [columnSetModel, filterConfigFromState]);

  const quickFilterColumns = columnSetModel.quickFilterColumns ?? NO_COLUMNS;

  useEffect(() => {
    if (
      columnSetModel.activeColumnSet === undefined &&
      columnSetModel.quickFilterColumns !== undefined &&
      !columnSetModel.isNewColumnSet
    ) {
      save?.(
        { ...filterConfigFromState, quickFilterColumns },
        "filter-config",
      );
    }
  }, [columnSetModel, filterConfigFromState, quickFilterColumns, save]);

  const handleChangeQuickFilterColumns = useCallback(
    (columns: string[]) => columnSetModel.setQuickFilterColumns(columns),
    [columnSetModel],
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

  const filterBarProps: FilterBarProps = {
    QuickFilterProps: {
      // With a context panel, quick filter fields are chosen in the Columns
      // panel; without one, from the filter bar.
      allowAddColumn: !isContextPanelAvailable,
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
    getSavedFilters,
    onApplyFilter: handleApplyFilter,
    onChangeFilterMode: handleChangeFilterMode,
    onClearFilter: handleClearFilter,
    onFilterDeleted,
    onFilterRenamed,
    onFilterStateChanged,
    variant: "full-filters",
    vuuTable: tableSchema.table,
  };

  // Columns that don't set their own take their data type's defaults.
  const configWithDefaults = useMemo(
    () => ({
      ...tableConfig,
      columns: tableConfig.columns.map((column) =>
        applyDataTypeDefaults(column, dataFormattingDefaults),
      ),
    }),
    [dataFormattingDefaults, tableConfig],
  );

  const tableProps = {
    config: configWithDefaults,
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
  });

  const displaySettings = usePanelDisplaySettings(panelState);
  const filterCount = appliedFilterCount(filterState, quickFilterCount);

  return {
    alsoApplied,
    clearAlsoApplied,
    columnSetModel,
    filterColumns,
    displaySettings,
    filterCount,
    menuBuilder,
    filterBarProps,
    menuActionHandler,
    onTableDisplayChange: handleTableDisplayChange,
    tableConfig,
    tableProps,
    tableSchema,
  };
};
