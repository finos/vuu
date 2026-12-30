import { Button } from "@salt-ds/core";
import { ArrayDataSource } from "@vuu-ui/vuu-data-local";
import { Table } from "@vuu-ui/vuu-table";
import type { TableConfig } from "@vuu-ui/vuu-table-types";
import { type ComponentType, useCallback, useMemo, useRef } from "react";

const columns = [
  { name: "ric", serverDataType: "string", width: 100 },
  { name: "currency", serverDataType: "string", width: 100 },
  { name: "price", serverDataType: "double", width: 100 },
] as const;

const data = [
  ["AAPL.OQ", "USD", 227.52],
  ["VOD.L", "GBP", 72.1],
  ["SAP.DE", "EUR", 201.35],
];

const NoRows = () => <div>No rows</div>;

/**
 * A Table whose data source is busy from Start until Finish, for tests of
 * the busy state.
 */
export const BusyTable = ({
  BusyDisplay,
  empty = false,
  showColumnHeaders,
}: {
  BusyDisplay?: ComponentType;
  empty?: boolean;
  showColumnHeaders?: boolean;
}) => {
  const finishRef = useRef<() => void>(undefined);
  const dataSource = useMemo(
    () =>
      new ArrayDataSource({
        columnDescriptors: columns.slice(),
        data: empty ? [] : data,
      }),
    [empty],
  );
  const config = useMemo<TableConfig>(() => ({ columns: columns.slice() }), []);

  const start = useCallback(() => {
    dataSource.whileBusy(
      new Promise<void>((resolve) => {
        finishRef.current = resolve;
      }),
    );
  }, [dataSource]);

  const finish = useCallback(() => finishRef.current?.(), []);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", gap: 8 }}>
        <Button onClick={start}>Start</Button>
        <Button onClick={finish}>Finish</Button>
      </div>
      <Table
        BusyDisplay={BusyDisplay}
        EmptyDisplay={NoRows}
        config={config}
        data-testid="busy-table"
        dataSource={dataSource}
        height={200}
        showColumnHeaders={showColumnHeaders}
        width={400}
      />
    </div>
  );
};

const CustomBusy = () => <div data-testid="custom-busy">Working…</div>;

export const BusyTableWithBusyDisplay = () => (
  <BusyTable BusyDisplay={CustomBusy} />
);
