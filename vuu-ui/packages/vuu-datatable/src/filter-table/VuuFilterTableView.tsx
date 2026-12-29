import type { VuuTableViewProps } from "@vuu-ui/core/portal";
import { ContextMenuProvider } from "@vuu-ui/vuu-context-menu";
import type { FilterState } from "@vuu-ui/vuu-filter-types";
import type { FilterBarProps, FilterMode } from "@vuu-ui/vuu-filters";
import { useTableConfig } from "@vuu-ui/vuu-table";
import {
  DataSourceStats,
  TabbedTableSettingsAction,
  TableFooter,
  TableFooterTray,
  useVuuMenuActions,
} from "@vuu-ui/vuu-table-extras";
import type {
  TableConfig,
  TableConfigChangeHandler,
} from "@vuu-ui/vuu-table-types";
import { applyDefaultColumnConfig, useShellContext } from "@vuu-ui/vuu-utils";
import { useCallback, useMemo, useRef, useState } from "react";
import { FilterTable } from "./FilterTable";

/** The table display defaults of the view. */
const DEFAULT_TABLE_CONFIG: Partial<TableConfig> = {
  columnDefaultWidth: 130,
  columnLayout: "fit",
  rowSeparators: true,
  zebraStripes: true,
};

const NO_FILTERS: FilterState = { activeIndices: [], filters: [] };

/**
 * A Vuu table with a filter bar above it and a footer below: row counts
 * (DataSourceStats) and the table settings. Changes to columns, filters and
 * filter mode are reported with `onStateChange`, to be saved with the item.
 *
 * Pass it to `createPortalComponentRegistries` as `TableView`, to show the
 * `vuu-table` items of portal workspaces.
 */
export const VuuFilterTableView = ({
  className,
  dataSource,
  onStateChange,
  savedState,
  schema,
}: VuuTableViewProps) => {
  // Read once: later changes come from the table and filter bar themselves.
  const saved = useRef(savedState).current;
  const { getDefaultColumnConfig, handleRpcResponse } = useShellContext();

  const initialConfig = useMemo<TableConfig>(
    () => ({
      ...DEFAULT_TABLE_CONFIG,
      ...saved?.config,
      columns:
        saved?.config?.columns ??
        applyDefaultColumnConfig(schema, getDefaultColumnConfig),
    }),
    [getDefaultColumnConfig, saved, schema],
  );

  const handleConfigChange = useCallback<TableConfigChangeHandler>(
    (config) => onStateChange({ config }),
    [onStateChange],
  );

  const { columnModel, onTableDisplayAttributeChange, tableConfig } =
    useTableConfig({
      availableColumns: schema.columns,
      config: initialConfig,
      dataSource,
      onTableConfigChange: handleConfigChange,
    });

  const [filterState, setFilterState] = useState<FilterState>(
    saved?.filterState ?? NO_FILTERS,
  );
  const [quickFilterColumns, setQuickFilterColumns] = useState<string[]>(
    saved?.quickFilterColumns ?? [],
  );

  const handleFilterStateChanged = useCallback(
    (nextFilterState: FilterState) => {
      setFilterState(nextFilterState);
      onStateChange({ filterState: nextFilterState });
    },
    [onStateChange],
  );
  const handleChangeFilterMode = useCallback(
    (filterMode: FilterMode) => onStateChange({ filterMode }),
    [onStateChange],
  );
  const handleChangeQuickFilterColumns = useCallback(
    (columns: string[]) => {
      setQuickFilterColumns(columns);
      onStateChange({ quickFilterColumns: columns });
    },
    [onStateChange],
  );

  const filterBarProps: Partial<FilterBarProps> = {
    QuickFilterProps: {
      onChangeQuickFilterColumns: handleChangeQuickFilterColumns,
      quickFilterColumns,
    },
    columnDescriptors: tableConfig.columns,
    defaultFilterMode: saved?.filterMode,
    filterState,
    onChangeFilterMode: handleChangeFilterMode,
    onFilterStateChanged: handleFilterStateChanged,
    vuuTable: schema.table,
  };

  const { menuActionHandler, menuBuilder } = useVuuMenuActions({
    dataSource,
    onRpcResponse: handleRpcResponse,
  });

  return (
    <ContextMenuProvider
      menuActionHandler={menuActionHandler}
      menuBuilder={menuBuilder}
    >
      <div className={className}>
        <FilterTable
          FilterBarProps={filterBarProps}
          TableProps={{
            config: tableConfig,
            dataSource,
            onConfigChange: handleConfigChange,
            renderBufferSize: 20,
            rowSelectionBorder: true,
          }}
          style={{ flex: "1 1 auto", minHeight: 0 }}
        />
        <TableFooter>
          <DataSourceStats dataSource={dataSource} />
          <TableFooterTray>
            <TabbedTableSettingsAction
              allowCreateCalculatedColumn
              columnModel={columnModel}
              config={tableConfig}
              data-embedded
              onDisplayAttributeChange={onTableDisplayAttributeChange}
              vuuTable={schema.table}
            />
          </TableFooterTray>
        </TableFooter>
      </div>
    </ContextMenuProvider>
  );
};
