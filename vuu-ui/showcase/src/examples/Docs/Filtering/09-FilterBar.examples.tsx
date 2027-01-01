import { Text } from "@salt-ds/core";
import type { Filter, FilterState } from "@vuu-ui/vuu-filter-types";
import { FilterBar, FilterEditor } from "@vuu-ui/vuu-filters";
import { Table } from "@vuu-ui/vuu-table";
import { DataSourceProvider } from "@vuu-ui/core";
import { filterAsQuery } from "@vuu-ui/vuu-utils";
import { useCallback, useState } from "react";
import { columns, config, table, useInstruments } from "./sample-data";

const defaultFilterState: FilterState = {
  filters: [
    {
      column: "currency",
      name: "Euro or sterling",
      op: "in",
      values: ["EUR", "GBP"],
    },
    { column: "price", name: "Over 500", op: ">", value: 500 },
  ],
  activeIndices: [0],
};

export const FilterPills = () => {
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
        columnDescriptors={columns}
        defaultFilterState={defaultFilterState}
        onApplyFilter={applyFilter}
        onClearFilter={clearFilter}
        vuuTable={table}
      />
      <Table config={config} dataSource={dataSource} height={300} width={640} />
    </DataSourceProvider>
  );
};

const initialFilter: Filter = {
  op: "and",
  filters: [
    { column: "currency", op: "=", value: "EUR" },
    { column: "price", op: ">", value: 500 },
  ],
};

export const EditAFilter = () => {
  const dataSource = useInstruments();
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const [editCount, setEditCount] = useState(0);

  return (
    <DataSourceProvider dataSource={dataSource}>
      <FilterEditor
        columnDescriptors={columns}
        filter={filter}
        key={editCount}
        onCancel={() => setEditCount((count) => count + 1)}
        onSave={(newFilter) => {
          setFilter(newFilter);
          setEditCount((count) => count + 1);
        }}
        vuuTable={table}
      />
      <Text aria-live="polite">{filterAsQuery(filter)}</Text>
    </DataSourceProvider>
  );
};
