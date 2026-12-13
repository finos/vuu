import type { Filter, FilterState } from "@vuu-ui/vuu-filter-types";
import {
  FilterBar,
  type FilterBarProps,
  type QuickFilterValues,
} from "@vuu-ui/vuu-filters";
import { Table } from "@vuu-ui/vuu-table";
import { DataSourceProvider } from "@vuu-ui/vuu-utils";
import { useCallback, useState } from "react";
import { columns, config, table, useInstruments } from "./sample-data";

const TableWithFilterBar = (
  props: Pick<
    FilterBarProps,
    "QuickFilterProps" | "defaultFilterState" | "variant"
  >,
) => {
  const dataSource = useInstruments();

  const applyFilter = useCallback(
    (filter: Filter) => dataSource.setFilter?.(filter),
    [dataSource],
  );
  const clearFilter = useCallback(
    () => dataSource.clearFilter?.(),
    [dataSource],
  );

  return (
    <DataSourceProvider dataSource={dataSource}>
      <FilterBar
        {...props}
        columnDescriptors={columns}
        onApplyFilter={applyFilter}
        onClearFilter={clearFilter}
        vuuTable={table}
      />
      <Table config={config} dataSource={dataSource} height={300} width={640} />
    </DataSourceProvider>
  );
};

export const QuickFiltersOnly = () => (
  <TableWithFilterBar
    QuickFilterProps={{
      defaultQuickFilterColumns: ["currency", "price"],
    }}
    variant="quick-filters-only"
  />
);

const defaultFilterState: FilterState = {
  filters: [{ column: "price", name: "Over 500", op: ">", value: 500 }],
  activeIndices: [0],
};

export const PillsAndQuickFilters = () => (
  <TableWithFilterBar
    QuickFilterProps={{
      defaultQuickFilterColumns: ["currency"],
    }}
    defaultFilterState={defaultFilterState}
    variant="full-filters"
  />
);

const initialValues: QuickFilterValues = {
  currency: { op: "=", value: "EUR" },
};

export const ControlledValues = () => {
  const [quickFilterColumns, setQuickFilterColumns] = useState([
    "currency",
    "price",
  ]);
  const [quickFilterValues, setQuickFilterValues] = useState(initialValues);

  return (
    <TableWithFilterBar
      QuickFilterProps={{
        onChangeQuickFilterColumns: setQuickFilterColumns,
        onQuickFilterValuesChange: setQuickFilterValues,
        quickFilterColumns,
        quickFilterValues,
      }}
      variant="quick-filters-only"
    />
  );
};
