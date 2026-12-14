import { ToggleButton, ToggleButtonGroup } from "@salt-ds/core";
import { useData } from "@vuu-ui/core";
import { getSchema, LocalDataSourceProvider } from "@vuu-ui/vuu-data-test";
import { Table } from "@vuu-ui/vuu-table";
import type { TableConfig } from "@vuu-ui/vuu-table-types";
import { useMemo, useState } from "react";
import { currencyFilter } from "./currency-filter";
import "./testing-examples.css";

const { table } = getSchema("instruments");

const config: TableConfig = {
  columns: [
    { name: "ric", serverDataType: "string" },
    { name: "currency", serverDataType: "string" },
    { name: "exchange", serverDataType: "string", width: 160 },
  ],
};

const Instruments = () => {
  const { VuuDataSource } = useData();
  const [currency, setCurrency] = useState("All");

  const dataSource = useMemo(
    () =>
      new VuuDataSource({ columns: ["ric", "currency", "exchange"], table }),
    [VuuDataSource],
  );

  const selectCurrency = (value: string) => {
    setCurrency(value);
    dataSource.filter = currencyFilter(value);
  };

  return (
    <>
      <ToggleButtonGroup
        aria-label="Currency"
        onChange={(e) => selectCurrency(e.currentTarget.value)}
        value={currency}
      >
        {["All", "EUR", "GBP", "USD"].map((value) => (
          <ToggleButton key={value} value={value}>
            {value}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <Table config={config} dataSource={dataSource} height={240} width={420} />
    </>
  );
};

/** A table of instruments, with buttons that filter it by currency. */
export const InstrumentsByCurrency = () => (
  <LocalDataSourceProvider>
    <Instruments />
  </LocalDataSourceProvider>
);
