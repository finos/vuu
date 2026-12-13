import { useData } from "@vuu-ui/core";
import { getSchema } from "@vuu-ui/vuu-data-test";
import { FilterTable } from "@vuu-ui/vuu-datatable";
import type { TableConfig } from "@vuu-ui/vuu-table-types";
import { toColumnName } from "@vuu-ui/vuu-utils";
import { useMemo } from "react";

const { columns, table } = getSchema("instruments");

const config: TableConfig = {
  columns: columns.slice(0, 5),
  rowSeparators: true,
};

export const WithFilterBar = () => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(
    () =>
      new VuuDataSource({ columns: config.columns.map(toColumnName), table }),
    [VuuDataSource],
  );

  return (
    <FilterTable
      FilterBarProps={{
        QuickFilterProps: {
          defaultQuickFilterColumns: ["currency", "exchange"],
        },
        variant: "quick-filters-only",
        vuuTable: table,
      }}
      style={{ height: 360 }}
      TableProps={{ config, dataSource }}
    />
  );
};
