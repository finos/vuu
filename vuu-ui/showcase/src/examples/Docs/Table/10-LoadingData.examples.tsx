import { Button, Input } from "@salt-ds/core";
import { ArrayDataSource } from "@vuu-ui/vuu-data-local";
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
