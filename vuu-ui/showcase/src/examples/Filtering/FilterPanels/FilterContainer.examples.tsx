import { FormField, FormFieldLabel } from "@salt-ds/core";
import { useData } from "@vuu-ui/core";
import { getSchema } from "@vuu-ui/vuu-data-test";
import { TableSchemaTable } from "@vuu-ui/vuu-data-types";
import {
  ColumnFilterProps,
  FilterAppliedHandler,
  FilterContainer,
  FilterContainerColumnFilter,
  FilterContainerProps,
  FilterDisplay,
  FilterProvider,
  useFilterContextMenu,
  useSavedFilters,
} from "@vuu-ui/vuu-filters";
import { ContextMenuProvider } from "@vuu-ui/vuu-context-menu";
import { Table } from "@vuu-ui/vuu-table";
import { DataSourceStats } from "@vuu-ui/vuu-table-extras";
import { ColumnDescriptor } from "@vuu-ui/vuu-table-types";
import {
  ContextPanelProvider,
  IconButton,
  useContextPanel,
} from "@vuu-ui/vuu-ui-controls";
import { useData } from "@vuu-ui/core";
import {
  DataSourceProvider,
  filterAsQuery,
  getColumnsByName,
  getColumnsByNameForFilter,
  toColumnName,
} from "@vuu-ui/vuu-utils";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DemoTableContainer } from "../../Table/DemoTableContainer";
import { FilterContainerFilter } from "@vuu-ui/vuu-filter-types";
import {
  filterColumns,
  InstrumentsExtendedColumnFilters,
  instrumentsExtendedColumns,
} from "../instruments-extended-columns";
import {
  createDataSourceWithTwins,
  withRoundingRuleColumns,
} from "../rounding-rule-columns";

const schema = getSchema("instrumentsExtended");
const filterColumnsByName = getColumnsByNameForFilter(schema);

const typeaheadPropsZero: ColumnFilterProps["TypeaheadProps"] = {
  minCharacterCountToTriggerSuggestions: 0,
  selectOnTab: false,
};
const typeaheadPropsOne: ColumnFilterProps["TypeaheadProps"] = {
  minCharacterCountToTriggerSuggestions: 1,
  selectOnTab: false,
};

const comparisonOperators: ColumnFilterProps["operators"] = [
  "=",
  "!=",
  ">",
  ">=",
  "<",
  "<=",
  "between",
  "between-inclusive",
];

const SimpleFilterContainerTemplate = ({
  filter: filterProp,
  showOperatorPicker = false,
}: Pick<FilterContainerProps, "filter"> &
  Pick<ColumnFilterProps, "showOperatorPicker">) => {
  const { VuuDataSource } = useData();
  const [filter, setFilter] =
    useState<FilterContainerProps["filter"]>(filterProp);

  const [
    columns,
    [vuuCreatedTime, bbg, currency, exchange, lotSize, notional],
  ] = useMemo<[ColumnDescriptor[], ColumnDescriptor[]]>(() => {
    const cols: ColumnDescriptor[] = [
      {
        label: "Vuu Created Time",
        name: "vuuCreatedTime",
        serverDataType: "long",
        type: "time",
      },
      { name: "bbg", serverDataType: "string", label: "BBG" },
      { name: "currency", serverDataType: "string" },
      { name: "exchange", serverDataType: "string" },
      { name: "lotSize", serverDataType: "int" },
      { name: "notional", serverDataType: "scaleddecimal2" },
    ];
    return [cols, cols];
  }, []);

  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: schema.columns.map(toColumnName),
        table: schema.table,
      }),
    [VuuDataSource],
  );

  const table = useMemo<TableSchemaTable>(
    () => ({ module: "SIMUL", table: "instrumentsExtended" }),
    [],
  );

  const onFilterApplied = useCallback<FilterAppliedHandler>(
    (filter) => {
      dataSource.setFilter?.(filter);
      setFilter(filter as FilterContainerProps["filter"]);
    },
    [dataSource],
  );

  const onFilterCleared = useCallback(() => {
    dataSource.clearFilter?.();
    setFilter(undefined);
  }, [dataSource]);

  return (
    <DataSourceProvider dataSource={dataSource}>
      <FilterContainer
        filter={filter}
        onFilterApplied={onFilterApplied}
        onFilterCleared={onFilterCleared}
        style={{
          boxSizing: "border-box",
          height: "100%",
          minHeight: 0,
          overflow: "auto",
          justifyContent: "flex-start",
          display: "flex",
          flexDirection: "column",
          gap: 12,
          padding: 12,
        }}
      >
        <FormField>
          <FormFieldLabel>Created Time</FormFieldLabel>
          <FilterContainerColumnFilter
            TypeaheadProps={typeaheadPropsOne}
            column={vuuCreatedTime}
            defaultOperator={showOperatorPicker ? ">=" : undefined}
            operator={showOperatorPicker ? undefined : "between"}
            operators={["=", ">=", "<=", "between", "between-inclusive"]}
            showOperatorPicker={showOperatorPicker}
            table={table}
          />
        </FormField>
        <FormField>
          <FormFieldLabel>BBG</FormFieldLabel>
          <FilterContainerColumnFilter
            TypeaheadProps={typeaheadPropsOne}
            column={bbg}
            defaultOperator={showOperatorPicker ? "starts" : undefined}
            operators={["=", "!=", "starts", "contains"]}
            showOperatorPicker={showOperatorPicker}
            table={table}
          />
        </FormField>
        <FormField>
          <FormFieldLabel>Currency</FormFieldLabel>
          <FilterContainerColumnFilter
            TypeaheadProps={typeaheadPropsZero}
            column={currency}
            operators={["=", "!="]}
            showOperatorPicker={showOperatorPicker}
            table={table}
          />
        </FormField>
        <FormField>
          <FormFieldLabel>Exchange</FormFieldLabel>
          <FilterContainerColumnFilter
            TypeaheadProps={typeaheadPropsZero}
            column={exchange}
            defaultOperator={showOperatorPicker ? "contains" : undefined}
            showOperatorPicker={showOperatorPicker}
            table={table}
          />
        </FormField>
        <FormField>
          <FormFieldLabel>Lot Size</FormFieldLabel>
          <FilterContainerColumnFilter
            column={lotSize}
            defaultOperator={showOperatorPicker ? ">" : undefined}
            operator={showOperatorPicker ? undefined : "between"}
            operators={comparisonOperators}
            showOperatorPicker={showOperatorPicker}
          />
        </FormField>
        <FormField>
          <FormFieldLabel>Notional</FormFieldLabel>
          <FilterContainerColumnFilter
            column={notional}
            defaultOperator={showOperatorPicker ? ">" : undefined}
            operators={comparisonOperators}
            showOperatorPicker={showOperatorPicker}
          />
        </FormField>
        <FilterDisplay columns={columns} filter={filter} />
        <DataSourceStats dataSource={dataSource} />
        <pre
          data-testid="aggregated-filter-json"
          style={{
            background: "lightgray",
            flexShrink: 0,
            margin: 0,
            maxHeight: 240,
            overflow: "auto",
          }}
        >
          {JSON.stringify(filter, null, 2)}
        </pre>
        <div style={{ flexShrink: 0, minWidth: 0 }}>
          <strong>Vuu filter query</strong>
          <pre
            data-testid="vuu-filter-query"
            style={{ maxHeight: 160, overflow: "auto" }}
          >
            {filter
              ? filterAsQuery(filter, { columnsByName: filterColumnsByName })
              : ""}
          </pre>
        </div>
      </FilterContainer>
    </DataSourceProvider>
  );
};

export const SimpleFilterContainerEmpty = () => (
  <SimpleFilterContainerTemplate />
);
export const WithSimpleFilter = () => (
  <SimpleFilterContainerTemplate
    filter={{ column: "currency", op: "=", value: "GBP" }}
  />
);

/** @title With multi clause filter */
export const WithMultiCLauseFilter = () => (
  <SimpleFilterContainerTemplate
    filter={{
      op: "and",
      filters: [
        { column: "currency", op: "=", value: "GBP" },
        { column: "exchange", op: "=", value: "XLON/SETS" },
        {
          op: "and",
          filters: [
            { column: "lotSize", op: ">", value: 100 },
            { column: "lotSize", op: "<", value: 200 },
          ],
        },
      ],
    }}
  />
);

export const SimpleFilterContainerEmptyWithOperators = () => (
  <SimpleFilterContainerTemplate showOperatorPicker />
);

export const WithSimpleFilterAndOperators = () => (
  <SimpleFilterContainerTemplate
    filter={{ column: "currency", op: "!=", value: "GBP" }}
    showOperatorPicker
  />
);

export const WithMultiClauseFilterAndOperators = () => (
  <SimpleFilterContainerTemplate
    filter={{
      op: "and",
      filters: [
        { column: "bbg", op: "starts", value: "AA" },
        { column: "currency", op: "!=", value: "GBP" },
        { column: "exchange", op: "contains", value: "XLON" },
        {
          op: "and",
          filters: [
            { column: "lotSize", op: ">=", value: 100 },
            { column: "lotSize", op: "<=", value: 200 },
          ],
        },
      ],
    }}
    showOperatorPicker
  />
);

const TableWithFiltersTemplate = () => {
  const showContextPanel = useContextPanel();
  const { VuuDataSource } = useData();
  const [filter, setFilter] =
    useState<FilterContainerProps["filter"]>(undefined);

  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: schema.columns.map(toColumnName),
        table: schema.table,
      }),
    [VuuDataSource],
  );

  const table = useMemo<TableSchemaTable>(
    () => ({ module: "SIMUL", table: "instrumentsExtended" }),
    [],
  );

  const config = useMemo(
    () => ({
      columns: schema.columns,
    }),
    [],
  );

  const onFilterApplied = useCallback<
    FilterAppliedHandler<FilterContainerFilter>
  >(
    (filter) => {
      dataSource.setFilter?.(filter);
      setFilter(filter);
    },
    [dataSource],
  );

  const onFilterCleared = useCallback(() => {
    dataSource.clearFilter?.();
    setFilter(undefined);
  }, [dataSource]);

  const showFilters = useCallback(() => {
    const columnFilterContainer = (
      <DataSourceProvider dataSource={dataSource}>
        <FilterContainer
          filter={filter}
          onFilterApplied={onFilterApplied}
          onFilterCleared={onFilterCleared}
        >
          <FormField>
            <FormFieldLabel>BBG</FormFieldLabel>
            <FilterContainerColumnFilter
              TypeaheadProps={typeaheadPropsOne}
              column={{ name: "bbg", serverDataType: "string" }}
              table={table}
            />
          </FormField>
          <FormField>
            <FormFieldLabel>Currency</FormFieldLabel>
            <FilterContainerColumnFilter
              TypeaheadProps={typeaheadPropsZero}
              column={{ name: "currency", serverDataType: "string" }}
              table={table}
            />
          </FormField>
          <FormField>
            <FormFieldLabel>Exchange</FormFieldLabel>
            <FilterContainerColumnFilter
              TypeaheadProps={typeaheadPropsZero}
              column={{ name: "exchange", serverDataType: "string" }}
              table={table}
            />
          </FormField>
          <FormField>
            <FormFieldLabel>Lot Size</FormFieldLabel>
            <FilterContainerColumnFilter
              column={{ name: "lotSize", serverDataType: "int" }}
              operator="between"
            />
          </FormField>
        </FilterContainer>
      </DataSourceProvider>
    );

    showContextPanel(columnFilterContainer, "filters");
  }, [
    dataSource,
    filter,
    onFilterApplied,
    onFilterCleared,
    showContextPanel,
    table,
  ]);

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
      <Table config={config} dataSource={dataSource} />
    </>
  );
};

export const TableWithFilters = () => {
  return (
    <>
      <style>{`
        .vuuFilterContainer {
            height: 100%;
        }
    `}</style>
      <DemoTableContainer>
        <ContextPanelProvider>
          <TableWithFiltersTemplate />
        </ContextPanelProvider>
      </DemoTableContainer>
    </>
  );
};

export const TimeRangeFilter = () => (
  <>
    <div data-testid="pre-timeinput">
      <input />
    </div>
    <FilterContainer style={{ display: "flex", flexDirection: "column" }}>
      <div>
        <span>Created Time</span>
        <FilterContainerColumnFilter
          column={{
            name: "vuuCreatedTime",
            serverDataType: "epochtimestamp",
            type: "time",
          }}
          operator="between"
        />
      </div>
    </FilterContainer>
  </>
);

/**
 * Scaled decimal columns that display fewer decimals than they hold are shown,
 * and filtered, both rounded and truncated. Values show the underlying value as
 * a tooltip.
 */
const allColumnTypesTableColumns = withRoundingRuleColumns(
  instrumentsExtendedColumns,
  { renderer: true },
);
const allColumnTypesFilterColumns = withRoundingRuleColumns(filterColumns);
const allColumnTypesColumnsByName = getColumnsByNameForFilter(
  schema,
  getColumnsByName(allColumnTypesTableColumns),
);

/**
 * The filter is held by FilterProvider, so the FilterContainer and the Table
 * context menu ('Set filter', 'Add to filter', 'Clear filter' etc) both
 * read and update the same filter.
 */
const AllColumnTypesTemplate = ({
  filter: filterProp,
  showOperatorPicker = false,
}: Pick<FilterContainerProps, "filter"> &
  Pick<ColumnFilterProps, "showOperatorPicker">) => {
  const { clearCurrentFilter, currentFilter, setCurrentFilter } =
    useSavedFilters();
  const filter = currentFilter.filter ?? undefined;

  useEffect(() => {
    if (filterProp) {
      setCurrentFilter(filterProp);
    }
  }, [filterProp, setCurrentFilter]);

  const dataSource = useMemo(
    () => createDataSourceWithTwins(instrumentsExtendedColumns),
    [],
  );

  useMemo(() => {
    if (filter) {
      dataSource.setFilter(filter);
    } else {
      dataSource.clearFilter?.();
    }
  }, [dataSource, filter]);

  const config = useMemo(
    () => ({ columns: allColumnTypesTableColumns, rowSeparators: true }),
    [],
  );

  const filterContextMenuProps = useFilterContextMenu({
    filterColumns: allColumnTypesFilterColumns.map(toColumnName),
  });

  const onFilterApplied = useCallback<FilterAppliedHandler>(
    (filter) => {
      setCurrentFilter(filter as FilterContainerFilter);
    },
    [setCurrentFilter],
  );

  return (
    <DataSourceProvider dataSource={dataSource}>
      <div style={{ display: "flex", gap: 12, height: "100%", padding: 12 }}>
        <FilterContainer
          filter={filter}
          onFilterApplied={onFilterApplied}
          onFilterCleared={clearCurrentFilter}
          style={{
            display: "flex",
            flexDirection: "column",
            flexShrink: 0,
            gap: 12,
            overflow: "auto",
            width: 300,
          }}
        >
          <InstrumentsExtendedColumnFilters
            columns={allColumnTypesFilterColumns}
            showOperatorPicker={showOperatorPicker}
          />
        </FilterContainer>
        <div
          style={{
            display: "flex",
            flex: 1,
            flexDirection: "column",
            gap: 8,
            minWidth: 0,
          }}
        >
          <FilterDisplay columns={allColumnTypesTableColumns} filter={filter} />
          <pre data-testid="vuu-filter-query" style={{ margin: 0 }}>
            {filter
              ? filterAsQuery(filter, {
                  columnsByName: allColumnTypesColumnsByName,
                })
              : ""}
          </pre>
          <DataSourceStats
            dataSource={dataSource}
            style={{ flex: "0 0 32px" }}
          />
          <ContextMenuProvider {...filterContextMenuProps}>
            <Table
              config={config}
              dataSource={dataSource}
              height={500}
              renderBufferSize={20}
              width={1100}
            />
          </ContextMenuProvider>
        </div>
      </div>
    </DataSourceProvider>
  );
};

/**
 * A ColumnFilter for every column type in instrumentsExtended. Scaled decimal
 * columns display fewer decimals than they hold, a value entered as displayed
 * matches every row that displays that value.
 */
export const AllColumnTypes = () => (
  <FilterProvider>
    <AllColumnTypesTemplate />
  </FilterProvider>
);

export const AllColumnTypesWithOperators = () => (
  <FilterProvider>
    <AllColumnTypesTemplate showOperatorPicker />
  </FilterProvider>
);

const fxRateFilter: FilterContainerFilter = {
  column: "fxRate",
  op: "=",
  value: "1.23",
  extendedOptions: {
    type: "ScaledDecimal",
    scale: 6,
    decimals: 2,
    roundingRule: "round",
  },
};

export const AllColumnTypesWithScaledDecimalFilter = () => (
  <FilterProvider>
    <AllColumnTypesTemplate filter={fxRateFilter} showOperatorPicker />
  </FilterProvider>
);

const instrumentsExtendedSchema = getSchema("instrumentsExtended");

/**
 * A Table of instrumentsExtended with a FilterContainer to the left, offering
 * filters on columns of different data types.
 */
export const FilterContainerWithTable = () => {
  const { VuuDataSource } = useData();

  const [columns, [currency, exchange, side, supported, lotSize, price]] =
    useMemo<[ColumnDescriptor[], ColumnDescriptor[]]>(() => {
      const filterColumns: ColumnDescriptor[] = [
        { name: "currency", serverDataType: "string" },
        { name: "exchange", serverDataType: "string" },
        { name: "side", serverDataType: "char" },
        { name: "supported", serverDataType: "boolean" },
        { name: "lotSize", serverDataType: "int" },
        { name: "price", serverDataType: "double" },
      ];
      const tableColumns: ColumnDescriptor[] = [
        { name: "bbg", serverDataType: "string" },
        { name: "description", serverDataType: "string", width: 200 },
        ...filterColumns,
      ];
      return [tableColumns, filterColumns];
    }, []);

  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: instrumentsExtendedSchema.columns.map(toColumnName),
        table: instrumentsExtendedSchema.table,
      }),
    [VuuDataSource],
  );

  const table = instrumentsExtendedSchema.table;

  const config = useMemo(() => ({ columns }), [columns]);

  const onFilterApplied = useCallback<
    FilterAppliedHandler<FilterContainerFilter>
  >(
    (filter) => {
      dataSource.setFilter?.(filter);
    },
    [dataSource],
  );

  const onFilterCleared = useCallback(() => {
    dataSource.clearFilter?.();
  }, [dataSource]);

  return (
    <div style={{ display: "flex", height: "100vh", width: "100vw" }}>
      <DataSourceProvider dataSource={dataSource}>
        <FilterContainer
          onFilterApplied={onFilterApplied}
          onFilterCleared={onFilterCleared}
          style={{
            display: "flex",
            flex: "0 0 280px",
            flexDirection: "column",
            gap: 12,
            justifyContent: "flex-start",
            padding: 12,
          }}
        >
          <FormField data-testid="filter-currency">
            <FormFieldLabel>Currency</FormFieldLabel>
            <FilterContainerColumnFilter
              TypeaheadProps={typeaheadPropsZero}
              column={currency}
              table={table}
            />
          </FormField>
          <FormField data-testid="filter-exchange">
            <FormFieldLabel>Exchange</FormFieldLabel>
            <FilterContainerColumnFilter
              TypeaheadProps={typeaheadPropsZero}
              column={exchange}
              table={table}
            />
          </FormField>
          <FormField data-testid="filter-side">
            <FormFieldLabel>Side</FormFieldLabel>
            <FilterContainerColumnFilter
              column={side}
              table={table}
              values={["B", "S"]}
              variant="toggle"
            />
          </FormField>
          <FormField data-testid="filter-supported">
            <FormFieldLabel>Supported</FormFieldLabel>
            <FilterContainerColumnFilter
              column={supported}
              table={table}
              variant="toggle"
            />
          </FormField>
          <FormField data-testid="filter-lotSize">
            <FormFieldLabel>Lot Size</FormFieldLabel>
            <FilterContainerColumnFilter column={lotSize} />
          </FormField>
          <FormField data-testid="filter-price">
            <FormFieldLabel>Price</FormFieldLabel>
            <FilterContainerColumnFilter column={price} operator=">" />
          </FormField>
          <DataSourceStats dataSource={dataSource} />
        </FilterContainer>
      </DataSourceProvider>
      <div style={{ flex: 1, minWidth: 0 }}>
        <Table config={config} dataSource={dataSource} height="100%" />
      </div>
    </div>
  );
};
