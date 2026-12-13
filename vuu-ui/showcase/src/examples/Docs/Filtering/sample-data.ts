import { useData } from "@vuu-ui/core";
import { getSchema } from "@vuu-ui/vuu-data-test";
import type { DataSource } from "@vuu-ui/vuu-data-types";
import { useSavedFilters } from "@vuu-ui/vuu-filters";
import type { ColumnDescriptor, TableConfig } from "@vuu-ui/vuu-table-types";
import { toColumnName } from "@vuu-ui/vuu-utils";
import { useEffect, useMemo } from "react";
import "./filter-examples.css";

export const { table } = getSchema("instrumentsExtended");

export const currency: ColumnDescriptor = {
  label: "Currency",
  name: "currency",
  serverDataType: "string",
};

export const exchange: ColumnDescriptor = {
  label: "Exchange",
  name: "exchange",
  serverDataType: "string",
};

export const price: ColumnDescriptor = {
  label: "Price",
  name: "price",
  serverDataType: "double",
  type: { name: "number", formatting: { decimals: 2, zeroPad: true } },
};

export const supported: ColumnDescriptor = {
  label: "Supported",
  name: "supported",
  serverDataType: "boolean",
};

export const tradeDate: ColumnDescriptor = {
  label: "Trade date",
  name: "tradeDate",
  serverDataType: "epochtimestamp",
  type: "date",
};

export const columns: ColumnDescriptor[] = [
  { label: "RIC", name: "ric", serverDataType: "string", width: 90 },
  { ...currency, width: 90 },
  { ...exchange, width: 130 },
  { ...price, width: 90 },
  { ...supported, width: 100 },
  { ...tradeDate, width: 110 },
];

export const config: TableConfig = { columns, rowSeparators: true };

export const useInstruments = (): DataSource => {
  const { VuuDataSource } = useData();
  return useMemo(
    () => new VuuDataSource({ columns: columns.map(toColumnName), table }),
    [VuuDataSource],
  );
};

/** Applies the current filter of the FilterProvider to a data source. */
export const useApplyCurrentFilter = (dataSource: DataSource) => {
  const { currentFilter } = useSavedFilters();

  useEffect(() => {
    if (currentFilter.filter) {
      dataSource.setFilter?.(currentFilter.filter);
    } else {
      dataSource.clearFilter?.();
    }
  }, [currentFilter, dataSource]);
};
