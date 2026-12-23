import { Button, Input, Switch } from "@salt-ds/core";
import { ArrayDataSource } from "@vuu-ui/vuu-data-local";
import {
  buildDataColumnMapFromSchema,
  Table as LocalTable,
  TickingArrayDataSource,
} from "@vuu-ui/vuu-data-test";
import type { TableSchema } from "@vuu-ui/vuu-data-types";
import { noScrolling, type ScrollingAPI, Table } from "@vuu-ui/vuu-table";
import type { TableConfig } from "@vuu-ui/vuu-table-types";
import type { VuuRange } from "@vuu-ui/vuu-protocol-types";
import { useEffect, useMemo, useRef, useState } from "react";
import { generateStockData, stockColumns } from "./sample-data";

import "./10-LoadingData.css";

const config: TableConfig = {
  columns: stockColumns.slice(0, 8),
  rowSeparators: true,
  zebraStripes: true,
};

const useLargeDataSource = () =>
  useMemo(
    () =>
      new ArrayDataSource({
        columnDescriptors: stockColumns,
        data: generateStockData(100_000),
        keyColumn: "ric",
      }),
    [],
  );

export const LargeDataset = () => {
  const dataSource = useLargeDataSource();
  const [range, setRange] = useState<VuuRange>({ from: 0, to: 0 });

  useEffect(() => {
    const handleRange = ({ from, to }: VuuRange) => setRange({ from, to });
    dataSource.on("range", handleRange);
    return () => {
      dataSource.removeListener("range", handleRange);
    };
  }, [dataSource]);

  return (
    <div className="docs-loading-data">
      <Table config={config} dataSource={dataSource} height={350} width={680} />
      <div aria-live="polite">
        {`Rows in view: ${range.from.toLocaleString()} to ${range.to.toLocaleString()}, of 100,000`}
      </div>
    </div>
  );
};

export const ScrollToRow = () => {
  const dataSource = useLargeDataSource();
  const scrollingApi = useRef<ScrollingAPI>(noScrolling);
  const [rowNumber, setRowNumber] = useState("50000");

  return (
    <div className="docs-loading-data">
      <div className="docs-loading-data-controls">
        <Input
          bordered
          inputProps={{ "aria-label": "Row number", inputMode: "numeric" }}
          onChange={(evt) =>
            setRowNumber((evt.target as HTMLInputElement).value)
          }
          value={rowNumber}
        />
        <Button
          onClick={() => {
            const index = Number.parseInt(rowNumber, 10);
            if (!Number.isNaN(index)) {
              scrollingApi.current.scrollToIndex(index);
            }
          }}
        >
          Go to row
        </Button>
      </div>
      <Table
        config={config}
        dataSource={dataSource}
        height={350}
        scrollingApiRef={scrollingApi}
        width={680}
      />
    </div>
  );
};

const logSchema: TableSchema = {
  columns: [
    { name: "id", serverDataType: "int" },
    { name: "message", serverDataType: "string" },
  ],
  key: "id",
  table: { module: "DOCS", table: "orderLog" },
};

const logConfig: TableConfig = {
  columns: [
    { name: "id", serverDataType: "int", width: 60 },
    { name: "message", serverDataType: "string", width: 300 },
  ],
};

const logRow = (id: number) => [id, `Order ${1000 + id} filled`];

/** A table that rows can be added to, and a data source that shows them. */
const useOrderLog = () =>
  useMemo(() => {
    const table = new LocalTable(
      logSchema,
      Array.from({ length: 40 }, (_, id) => logRow(id)),
      buildDataColumnMapFromSchema(logSchema),
    );
    const dataSource = new TickingArrayDataSource({
      columnDescriptors: logConfig.columns,
      keyColumn: "id",
      table,
    });
    return { dataSource, table };
  }, []);

export const FollowNewRows = () => {
  const { dataSource, table } = useOrderLog();
  const [follow, setFollow] = useState(true);

  const addRows = (count: number) => {
    for (let i = 0; i < count; i++) {
      table.insert(logRow(table.data.length));
    }
  };

  return (
    <div className="docs-loading-data">
      <div className="docs-loading-data-controls">
        <Button onClick={() => addRows(1)}>Add a row</Button>
        <Button onClick={() => addRows(10)}>Add 10 rows</Button>
        <Switch
          checked={follow}
          label="Follow new rows"
          onChange={(evt) => setFollow(evt.target.checked)}
        />
      </div>
      <Table
        config={logConfig}
        dataSource={dataSource}
        followNewRows={follow}
        height={300}
        width={400}
      />
    </div>
  );
};
