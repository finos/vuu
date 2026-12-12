import { Card, StackLayout, Text } from "@salt-ds/core";
import { useData } from "@vuu-ui/core";
import { LocalDataSourceProvider } from "@vuu-ui/vuu-data-test";
import { type DataRowFunc, dataRowFactory } from "@vuu-ui/vuu-table";
import type { DataRow } from "@vuu-ui/vuu-table-types";
import { Range } from "@vuu-ui/vuu-utils";
import { useEffect, useState } from "react";

const table = { module: "SIMUL", table: "instrumentPrices" };

const PriceCards = () => {
  const { VuuDataSource } = useData();
  const [rows, setRows] = useState<DataRow[]>([]);

  useEffect(() => {
    const dataSource = new VuuDataSource({
      columns: ["ric", "bid", "ask"],
      table,
    });
    let toDataRow: DataRowFunc;

    dataSource.subscribe({ range: Range(0, 4) }, (message) => {
      if (message.type === "subscribed") {
        const { columns, tableSchema } = message;
        [toDataRow] = dataRowFactory([...columns], tableSchema.columns);
      } else if (message.type === "viewport-update" && message.rows) {
        const updates = message.rows.map((row) => toDataRow(row));
        setRows((current) => {
          const next = current.slice();
          for (const row of updates) {
            next[row.index] = row;
          }
          return next;
        });
      }
    });

    return () => dataSource.unsubscribe();
  }, [VuuDataSource]);

  return (
    <StackLayout direction="row" gap={1}>
      {rows.map(({ ask, bid, key, ric }) => (
        <Card key={key}>
          <Text styleAs="label">{ric}</Text>
          <Text>
            {Number(bid).toFixed(2)} / {Number(ask).toFixed(2)}
          </Text>
        </Card>
      ))}
    </StackLayout>
  );
};

/** A component that reads a data source directly, without a Table. */
export const CustomComponent = () => (
  <LocalDataSourceProvider>
    <PriceCards />
  </LocalDataSourceProvider>
);
