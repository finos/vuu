import { useData } from "@vuu-ui/core";
import { getSchema } from "@vuu-ui/vuu-data-test";
import type { DataSource } from "@vuu-ui/vuu-data-types";
import type { ColumnDescriptor, TableConfig } from "@vuu-ui/vuu-table-types";
import { toColumnName } from "@vuu-ui/vuu-utils";
import { useMemo } from "react";
import "./theming-examples.css";

const { table } = getSchema("instruments");

const columns: ColumnDescriptor[] = [
  { label: "RIC", name: "ric", serverDataType: "string", width: 80 },
  { label: "Currency", name: "currency", serverDataType: "string", width: 80 },
  { label: "Exchange", name: "exchange", serverDataType: "string", width: 110 },
];

export const config: TableConfig = { columns, rowSeparators: true };

export const useInstruments = (): DataSource => {
  const { VuuDataSource } = useData();
  return useMemo(
    () => new VuuDataSource({ columns: columns.map(toColumnName), table }),
    [VuuDataSource],
  );
};
