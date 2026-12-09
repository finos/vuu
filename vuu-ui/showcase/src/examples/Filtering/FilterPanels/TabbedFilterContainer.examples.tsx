import { getSchema, VuuTableName } from "@vuu-ui/vuu-data-test";
import { DataSource, TableSchemaTable } from "@vuu-ui/vuu-data-types";
import type { FilterContainerFilterDescriptor } from "@vuu-ui/vuu-filter-types";
import {
  ColumnFilterProps,
  FilterContainerColumnFilter,
  FilterProvider,
  TabbedFilterContainer,
  TabbedFilterContainerProps,
  useFilterContextMenu,
  useSavedFilters,
} from "@vuu-ui/vuu-filters";
import { Table, TableProps } from "@vuu-ui/vuu-table";
import {
  ColumnDescriptor,
  TableContextMenuDef,
  TableContextMenuOptions,
  TableMenuLocation,
} from "@vuu-ui/vuu-table-types";
import {
  ContextPanelProvider,
  IconButton,
  useContextPanel,
} from "@vuu-ui/vuu-ui-controls";
import { useData } from "@vuu-ui/core";
import { DataSourceProvider, toColumnName } from "@vuu-ui/vuu-utils";
import { useCallback, useMemo, useState } from "react";
import { DemoTableContainer } from "../../Table/DemoTableContainer";
import { FormField, FormFieldLabel } from "@salt-ds/core";
import {
  ContextMenuProvider,
  MenuActionHandler,
  MenuBuilder,
} from "@vuu-ui/vuu-context-menu";
import { VuuDataSource } from "@vuu-ui/vuu-data-remote";
import { useAutoLoginToVuuServer } from "../../utils";

const schema = getSchema("instrumentsExtended");

const typeaheadPropsZero: ColumnFilterProps["TypeaheadProps"] = {
  minCharacterCountToTriggerSuggestions: 0,
  selectOnTab: false,
};
const typeaheadPropsOne: ColumnFilterProps["TypeaheadProps"] = {
  minCharacterCountToTriggerSuggestions: 1,
  selectOnTab: false,
};

export const MultipleTabbedFilterContainers = () => {
  const { VuuDataSource } = useData();

  const [
    SavedFilterPanelProps,
    [vuuCreatedTimestamp, bbg, currency, exchange, lotSize],
  ] = useMemo<
    [
      TabbedFilterContainerProps["SavedFilterPanelProps"],
      Array<ColumnDescriptor>,
    ]
  >(() => {
    const columns: ColumnDescriptor[] = [
      {
        label: "Vuu Created TS",
        name: "vuuCreatedTimestamp",
        serverDataType: "long",
        type: "time",
      },
      { name: "bbg", serverDataType: "string" },
      { name: "currency", serverDataType: "string" },
      { name: "exchange", serverDataType: "string" },
      { name: "lotSize", serverDataType: "int" },
    ];
    return [
      {
        availableColumns: columns,
        filterPillPermissions: {
          allowClose: false,
          allowEdit: false,
        },
      },
      columns,
    ];
  }, []);

  const table = useMemo<TableSchemaTable>(
    () => ({ module: "SIMUL", table: "instrumentsExtended" }),
    [],
  );

  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: schema.columns.map(toColumnName),
        table: schema.table,
      }),
    [VuuDataSource],
  );

  return (
    <FilterProvider filterNameMaxLength={20}>
      <DataSourceProvider dataSource={dataSource}>
        <style>{`
        .vuuTabbedFilterContainer {
        width: 300px;
        }
        `}</style>
        <div
          style={{
            display: "flex",
            height: "100vh",
            padding: 20,
            width: "100vw",
          }}
        >
          <TabbedFilterContainer
            data-testid="tc-1"
            filterProviderKey="test1"
            SavedFilterPanelProps={SavedFilterPanelProps}
          >
            <FormField>
              <FormFieldLabel>Vuu Created</FormFieldLabel>
              <FilterContainerColumnFilter
                TypeaheadProps={typeaheadPropsOne}
                column={vuuCreatedTimestamp}
                operator="between"
                table={table}
              />
            </FormField>
            <FormField>
              <FormFieldLabel>BBG</FormFieldLabel>
              <FilterContainerColumnFilter
                TypeaheadProps={typeaheadPropsOne}
                column={bbg}
                table={table}
              />
            </FormField>
            <FormField>
              <FormFieldLabel>Currency</FormFieldLabel>
              <FilterContainerColumnFilter
                data-testid="ccy-1"
                TypeaheadProps={typeaheadPropsZero}
                column={currency}
                table={table}
              />
            </FormField>
            <FormField>
              <FormFieldLabel>Exchange</FormFieldLabel>
              <FilterContainerColumnFilter
                data-testid="exchange-1"
                TypeaheadProps={typeaheadPropsZero}
                column={exchange}
                table={table}
              />
            </FormField>
            <FormField>
              <FormFieldLabel>Lot Size</FormFieldLabel>
              <FilterContainerColumnFilter
                column={lotSize}
                operator="between"
              />
            </FormField>
          </TabbedFilterContainer>
          <TabbedFilterContainer
            filterProviderKey="test2"
            SavedFilterPanelProps={SavedFilterPanelProps}
          >
            <FormField>
              <FormFieldLabel>Vuu Created</FormFieldLabel>
              <FilterContainerColumnFilter
                TypeaheadProps={typeaheadPropsOne}
                column={vuuCreatedTimestamp}
                operator="between"
                table={table}
              />
            </FormField>
            <FormField>
              <FormFieldLabel>BBG</FormFieldLabel>
              <FilterContainerColumnFilter
                TypeaheadProps={typeaheadPropsOne}
                column={bbg}
                table={table}
              />
            </FormField>
            <FormField>
              <FormFieldLabel>Currency</FormFieldLabel>
              <FilterContainerColumnFilter
                TypeaheadProps={typeaheadPropsZero}
                column={currency}
                table={table}
              />
            </FormField>
            <FormField>
              <FormFieldLabel>Exchange</FormFieldLabel>
              <FilterContainerColumnFilter
                TypeaheadProps={typeaheadPropsZero}
                column={exchange}
                table={table}
              />
            </FormField>
            <FormField>
              <FormFieldLabel>Lot Size</FormFieldLabel>
              <FilterContainerColumnFilter
                column={lotSize}
                operator="between"
              />
            </FormField>
          </TabbedFilterContainer>
        </div>
      </DataSourceProvider>
    </FilterProvider>
  );
};

const useLocalContextMenu = (): TableContextMenuDef => {
  const menuBuilder: MenuBuilder<TableMenuLocation, TableContextMenuOptions> =
    useCallback((_location, options) => {
      return [{ id: "cell-copy", label: "Copy text", options }];
    }, []);

  const menuActionHandler = useCallback<
    MenuActionHandler<string, TableContextMenuOptions>
  >((menuItemId, options) => {
    if (options) {
      const { column, dataRow } = options;
      switch (menuItemId) {
        case "cell-copy": {
          const value = dataRow[column.name];
          navigator.clipboard.writeText(`${value}`);
          return true;
        }
        default:
          return false;
      }
    } else {
      return false;
    }
  }, []);

  return {
    menuBuilder,
    menuActionHandler,
  };
};

const TableWithTabbedFilterContainerTemplate = ({
  SavedFilterPanelProps,
  children,
  columns: columnsProp,
  dataSource: dataSourceProp,
  selectionModel,
  table = "instrumentsExtended",
}: Pick<TabbedFilterContainerProps, "children" | "SavedFilterPanelProps"> &
  Pick<TableProps, "selectionModel"> & {
    columns?: ColumnDescriptor[];
    dataSource?: DataSource;
    table?: VuuTableName;
  }) => {
  const showContextPanel = useContextPanel();
  const { VuuDataSource } = useData();

  const { currentFilter } = useSavedFilters();

  const schema = useMemo(() => getSchema(table), [table]);

  const dataSource = useMemo(() => {
    return (
      dataSourceProp ??
      new VuuDataSource({
        columns: schema.columns.map(toColumnName),
        table: schema.table,
      })
    );
  }, [VuuDataSource, dataSourceProp, schema.columns, schema.table]);

  useMemo(() => {
    if (currentFilter && currentFilter.filter !== null) {
      dataSource.setFilter?.(currentFilter.filter);
    } else {
      dataSource.clearFilter?.();
    }
  }, [currentFilter, dataSource]);

  const config = useMemo(
    () => ({
      columns: columnsProp ?? schema.columns,
    }),
    [columnsProp, schema.columns],
  );

  const copyContextMenuProps = useLocalContextMenu();
  const filterContextMenuProps = useFilterContextMenu({
    filterColumns: ["bbg", "currency", "exchange", "lotSize"],
  });

  const showFilters = useCallback(() => {
    const columnFilterContainer = (
      <DataSourceProvider dataSource={dataSource}>
        <TabbedFilterContainer SavedFilterPanelProps={SavedFilterPanelProps}>
          {children}
        </TabbedFilterContainer>
      </DataSourceProvider>
    );

    showContextPanel(columnFilterContainer, "filters");
  }, [SavedFilterPanelProps, children, dataSource, showContextPanel]);

  return (
    <>
      <div style={{ height: 32, display: "flex", justifyContent: "flex-end" }}>
        <IconButton
          appearance="transparent"
          data-embedded
          icon="filter"
          onClick={showFilters}
          sentiment="neutral"
        />
      </div>
      <ContextMenuProvider {...copyContextMenuProps}>
        <ContextMenuProvider {...filterContextMenuProps}>
          <Table
            config={config}
            dataSource={dataSource}
            selectionModel={selectionModel}
          />
        </ContextMenuProvider>
      </ContextMenuProvider>
    </>
  );
};

export const InstrumentsWithTabbedFilterContainerAndFilterProvider = ({
  selectionModel,
}: Pick<TableProps, "selectionModel">) => {
  const table = useMemo<TableSchemaTable>(
    () => ({ module: "SIMUL", table: "instrumentsExtended" }),
    [],
  );

  const [
    SavedFilterPanelProps,
    // prettier-ignore
    [vuuCreatedTimestamp, bbg, currency, exchange, lotSize, notional, closePrice, fxRate, weight],
  ] = useMemo<
    [
      TabbedFilterContainerProps["SavedFilterPanelProps"],
      Array<ColumnDescriptor>,
    ]
  >(() => {
    const columns: ColumnDescriptor[] = [
      {
        label: "Vuu Created TS",
        name: "vuuCreatedTimestamp",
        serverDataType: "long",
        type: "time",
      },
      { name: "bbg", serverDataType: "string" },
      { name: "currency", serverDataType: "string" },
      { name: "exchange", serverDataType: "string" },
      { name: "lotSize", serverDataType: "int" },
      { name: "notional", serverDataType: "scaleddecimal2" },
      { name: "closePrice", serverDataType: "scaleddecimal4" },
      { name: "fxRate", serverDataType: "scaleddecimal6" },
      { name: "weight", serverDataType: "scaleddecimal8" },
    ];
    return [{ availableColumns: columns }, columns];
  }, []);

  return (
    <>
      <style>{`
        .vuuFilterContainer {
            height: 100%;
        }
    `}</style>
      <FilterProvider>
        <DemoTableContainer>
          <ContextPanelProvider>
            <TableWithTabbedFilterContainerTemplate
              SavedFilterPanelProps={SavedFilterPanelProps}
              selectionModel={selectionModel}
            >
              <FormField>
                <FormFieldLabel>Vuu Created</FormFieldLabel>
                <FilterContainerColumnFilter
                  TypeaheadProps={typeaheadPropsOne}
                  column={vuuCreatedTimestamp}
                  operator="between"
                  table={table}
                />
              </FormField>
              <FormField>
                <FormFieldLabel>BBG</FormFieldLabel>
                <FilterContainerColumnFilter
                  TypeaheadProps={typeaheadPropsOne}
                  column={bbg}
                  table={table}
                />
              </FormField>
              <FormField>
                <FormFieldLabel>Currency</FormFieldLabel>
                <FilterContainerColumnFilter
                  TypeaheadProps={typeaheadPropsZero}
                  column={currency}
                  table={table}
                />
              </FormField>
              <FormField>
                <FormFieldLabel>Exchange</FormFieldLabel>
                <FilterContainerColumnFilter
                  TypeaheadProps={typeaheadPropsZero}
                  column={exchange}
                  table={table}
                />
              </FormField>
              <FormField>
                <FormFieldLabel>Lot Size</FormFieldLabel>
                <FilterContainerColumnFilter
                  column={lotSize}
                  operator="between"
                />
              </FormField>
              <FormField>
                <FormFieldLabel>Notional (scaleddecimal2)</FormFieldLabel>
                <FilterContainerColumnFilter column={notional} />
              </FormField>
              <FormField>
                <FormFieldLabel>Close Price (scaleddecimal4)</FormFieldLabel>
                <FilterContainerColumnFilter column={closePrice} />
              </FormField>
              <FormField>
                <FormFieldLabel>FX Rate (scaleddecimal6)</FormFieldLabel>
                <FilterContainerColumnFilter column={fxRate} />
              </FormField>
              <FormField>
                <FormFieldLabel>Weight (scaleddecimal8)</FormFieldLabel>
                <FilterContainerColumnFilter column={weight} />
              </FormField>
            </TableWithTabbedFilterContainerTemplate>
          </ContextPanelProvider>
        </DemoTableContainer>
      </FilterProvider>
    </>
  );
};

export const WithCheckbox = () => (
  <InstrumentsWithTabbedFilterContainerAndFilterProvider selectionModel="checkbox" />
);

/**
 * This table is defined in the vuu server only not innthe local data source
 */
export const MetricsViewportsWithTabbedFilterContainerAndFilterProvider = ({
  selectionModel,
}: Pick<TableProps, "selectionModel">) => {
  const table = useMemo<TableSchemaTable>(
    () => ({ module: "METRICS", table: "metricsViewports" }),
    [],
  );

  useAutoLoginToVuuServer();

  const [SavedFilterPanelProps, columns] = useMemo<
    [
      TabbedFilterContainerProps["SavedFilterPanelProps"],
      Array<ColumnDescriptor>,
    ]
  >(() => {
    const columns: ColumnDescriptor[] = [
      {
        label: "ID",
        name: "id",
        serverDataType: "string",
      },
      { name: "table", serverDataType: "string" },
      { name: "structureHash", serverDataType: "int" },
      { name: "updateCount", serverDataType: "long" },
      { name: "keyBuildCount", serverDataType: "long" },
      { name: "mean", serverDataType: "scaleddecimal2" },
      { name: "max", serverDataType: "long" },
      { name: "75Perc", serverDataType: "scaleddecimal4" },
      { name: "99Perc", serverDataType: "scaleddecimal6" },
      { name: "99_9Perc", serverDataType: "scaleddecimal8" },
      { name: "vuuCreatedTimestamp", serverDataType: "epochtimestamp" },
      { name: "vuuUpdatedTimestamp", serverDataType: "epochtimestamp" },
    ];
    return [{ availableColumns: columns }, columns];
  }, []);

  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: columns.map(toColumnName),
        table,
      }),
    [columns, table],
  );

  const [
    id,
    tableName,
    structureHash,
    updateCount,
    keyBuildCount,
    mean,
    max,
    perc75,
    perc99,
    perc99_9,
  ] = columns;

  return (
    <>
      <style>{`
        .vuuFilterContainer {
            height: 100%;
        }
    `}</style>
      <FilterProvider>
        <DemoTableContainer>
          <ContextPanelProvider>
            <TableWithTabbedFilterContainerTemplate
              columns={columns}
              dataSource={dataSource}
              SavedFilterPanelProps={SavedFilterPanelProps}
              selectionModel={selectionModel}
            >
              <FormField>
                <FormFieldLabel>ID</FormFieldLabel>
                <FilterContainerColumnFilter
                  TypeaheadProps={typeaheadPropsOne}
                  column={id}
                  table={table}
                />
              </FormField>
              <FormField>
                <FormFieldLabel>Table</FormFieldLabel>
                <FilterContainerColumnFilter
                  TypeaheadProps={typeaheadPropsZero}
                  column={tableName}
                  table={table}
                />
              </FormField>
              <FormField>
                <FormFieldLabel>Structure Hash</FormFieldLabel>
                <FilterContainerColumnFilter
                  TypeaheadProps={typeaheadPropsOne}
                  column={structureHash}
                  table={table}
                />
              </FormField>
              <FormField>
                <FormFieldLabel>Update Count (long)</FormFieldLabel>
                <FilterContainerColumnFilter column={updateCount} />
              </FormField>
              <FormField>
                <FormFieldLabel>Key Build Count</FormFieldLabel>
                <FilterContainerColumnFilter column={keyBuildCount} />
              </FormField>
              <FormField>
                <FormFieldLabel>Mean (scaleddecimal2)</FormFieldLabel>
                <FilterContainerColumnFilter column={mean} />
              </FormField>
              <FormField>
                <FormFieldLabel>Max (long)</FormFieldLabel>
                <FilterContainerColumnFilter column={max} />
              </FormField>
              <FormField>
                <FormFieldLabel>75% (scaleddecimal4)</FormFieldLabel>
                <FilterContainerColumnFilter column={perc75} />
              </FormField>
              <FormField>
                <FormFieldLabel>99% (scaleddecimal6)</FormFieldLabel>
                <FilterContainerColumnFilter column={perc99} />
              </FormField>
              <FormField>
                <FormFieldLabel>99.9% (scaleddecimal8)</FormFieldLabel>
                <FilterContainerColumnFilter column={perc99_9} />
              </FormField>
            </TableWithTabbedFilterContainerTemplate>
          </ContextPanelProvider>
        </DemoTableContainer>
      </FilterProvider>
    </>
  );
};

export const OrdersWithTabbedFilterContainerAndFilterProvider = () => {
  const table = useMemo<TableSchemaTable>(
    () => ({ module: "SIMUL", table: "parentOrders" }),
    [],
  );

  const [
    SavedFilterPanelProps,
    // prettier-ignore
    [vuuCreatedTimestamp, id, ric, side, price, ccy, exchange,quantity, status],
  ] = useMemo<
    [
      TabbedFilterContainerProps["SavedFilterPanelProps"],
      Array<ColumnDescriptor>,
    ]
  >(() => {
    const columns: ColumnDescriptor[] = [
      {
        label: "Vuu Created TS",
        name: "vuuCreatedTimestamp",
        serverDataType: "long",
        type: "time",
      },
      { name: "id", serverDataType: "string" },
      { name: "ric", serverDataType: "string" },
      { name: "side", serverDataType: "string" },
      { name: "price", serverDataType: "double" },
      { name: "ccy", serverDataType: "string" },
      { name: "exchange", serverDataType: "string" },
      { name: "quantity", serverDataType: "double" },
      { name: "status", serverDataType: "string" },
    ];
    return [{ availableColumns: columns }, columns];
  }, []);

  return (
    <>
      <style>{`
        .vuuFilterContainer {
            height: 100%;
        }
    `}</style>
      <FilterProvider>
        <DemoTableContainer>
          <ContextPanelProvider>
            <TableWithTabbedFilterContainerTemplate
              SavedFilterPanelProps={SavedFilterPanelProps}
              table="parentOrders"
            >
              <FormField>
                <FormFieldLabel>Vuu Created</FormFieldLabel>
                <FilterContainerColumnFilter
                  TypeaheadProps={typeaheadPropsOne}
                  column={vuuCreatedTimestamp}
                  operator="between"
                  table={table}
                />
              </FormField>
              <FormField>
                <FormFieldLabel>Order ID</FormFieldLabel>
                <FilterContainerColumnFilter
                  TypeaheadProps={typeaheadPropsOne}
                  column={id}
                  table={table}
                />
              </FormField>
              <FormField>
                <FormFieldLabel>RIC</FormFieldLabel>
                <FilterContainerColumnFilter
                  TypeaheadProps={typeaheadPropsOne}
                  column={ric}
                  table={table}
                />
              </FormField>
              <FormField>
                <FormFieldLabel>Side</FormFieldLabel>
                <FilterContainerColumnFilter
                  TypeaheadProps={typeaheadPropsZero}
                  column={side}
                  table={table}
                  values={["BUY", "SELL"]}
                  variant="toggle"
                />
              </FormField>
              <FormField>
                <FormFieldLabel>Price</FormFieldLabel>
                <FilterContainerColumnFilter column={price} table={table} />
              </FormField>
              <FormField>
                <FormFieldLabel>Quantity</FormFieldLabel>
                <FilterContainerColumnFilter
                  column={quantity}
                  operator="between"
                />
              </FormField>
              <FormField>
                <FormFieldLabel>Currency</FormFieldLabel>
                <FilterContainerColumnFilter
                  TypeaheadProps={typeaheadPropsZero}
                  column={ccy}
                  table={table}
                />
              </FormField>
              <FormField>
                <FormFieldLabel>Exchange</FormFieldLabel>
                <FilterContainerColumnFilter
                  TypeaheadProps={typeaheadPropsZero}
                  column={exchange}
                  table={table}
                />
              </FormField>
              <FormField>
                <FormFieldLabel>Status</FormFieldLabel>
                <FilterContainerColumnFilter
                  TypeaheadProps={typeaheadPropsZero}
                  column={status}
                  table={table}
                />
              </FormField>
            </TableWithTabbedFilterContainerTemplate>
          </ContextPanelProvider>
        </DemoTableContainer>
      </FilterProvider>
    </>
  );
};

export const SingleTabbedFilterContainers = () => {
  const { VuuDataSource } = useData();

  const [SavedFilterPanelProps, [currency]] = useMemo<
    [
      TabbedFilterContainerProps["SavedFilterPanelProps"],
      Array<ColumnDescriptor>,
    ]
  >(() => {
    const columns: ColumnDescriptor[] = [
      { name: "currency", serverDataType: "string" },
    ];
    return [
      {
        availableColumns: columns,
        filterPillPermissions: {
          allowClose: false,
          allowEdit: false,
        },
      },
      columns,
    ];
  }, []);

  const table = useMemo<TableSchemaTable>(
    () => ({ module: "SIMUL", table: "instrumentsExtended" }),
    [],
  );

  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: schema.columns.map(toColumnName),
        table: schema.table,
      }),
    [VuuDataSource],
  );

  return (
    <FilterProvider>
      <DataSourceProvider dataSource={dataSource}>
        <style>{`
        .vuuTabbedFilterContainer {
        width: 300px;
        }
        `}</style>
        <div
          style={{
            display: "flex",
            height: "100vh",
            padding: 20,
            width: "100vw",
          }}
        >
          <TabbedFilterContainer
            data-testid="tc-1"
            filterProviderKey="test1"
            SavedFilterPanelProps={SavedFilterPanelProps}
          >
            <FormField>
              <FormFieldLabel>Currency</FormFieldLabel>
              <FilterContainerColumnFilter
                data-testid="ccy-1"
                TypeaheadProps={typeaheadPropsZero}
                column={currency}
                table={table}
              />
            </FormField>
          </TabbedFilterContainer>
        </div>
      </DataSourceProvider>
    </FilterProvider>
  );
};

type SavedFilters = Record<string, FilterContainerFilterDescriptor[]>;

/**
 * Starts with one saved filter, named 'Sterling'. The saved filters reported
 * by FilterProvider onFiltersSaved are shown below the TabbedFilterContainer.
 */
export const WithReportedSavedFilters = () => {
  const { VuuDataSource } = useData();

  const [currency] = useMemo<ColumnDescriptor[]>(
    () => [{ name: "currency", serverDataType: "string" }],
    [],
  );

  const table = useMemo<TableSchemaTable>(
    () => ({ module: "SIMUL", table: "instrumentsExtended" }),
    [],
  );

  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: schema.columns.map(toColumnName),
        table: schema.table,
      }),
    [VuuDataSource],
  );

  const savedFilters = useMemo<SavedFilters>(
    () => ({
      test1: [
        {
          active: false,
          filter: {
            column: "currency",
            name: "Sterling",
            op: "=",
            value: "GBP",
          },
          id: "filter-1",
        },
      ],
    }),
    [],
  );

  const [reportedFilters, setReportedFilters] = useState<SavedFilters>();

  return (
    <FilterProvider
      savedFilters={savedFilters}
      onFiltersSaved={setReportedFilters}
    >
      <DataSourceProvider dataSource={dataSource}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 12,
            padding: 20,
            width: 300,
          }}
        >
          <TabbedFilterContainer data-testid="tc-1" filterProviderKey="test1">
            <FormField>
              <FormFieldLabel>Currency</FormFieldLabel>
              <FilterContainerColumnFilter
                data-testid="ccy-1"
                TypeaheadProps={typeaheadPropsZero}
                column={currency}
                table={table}
              />
            </FormField>
          </TabbedFilterContainer>
          <pre data-testid="reported-filters">
            {reportedFilters ? JSON.stringify(reportedFilters.test1) : ""}
          </pre>
        </div>
      </DataSourceProvider>
    </FilterProvider>
  );
};
