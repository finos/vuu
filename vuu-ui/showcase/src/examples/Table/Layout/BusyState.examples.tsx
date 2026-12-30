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

const instruments = [
  ["AAPL.OQ", "USD", 227.52],
  ["MSFT.OQ", "USD", 415.1],
  ["NVDA.OQ", "USD", 131.4],
  ["VOD.L", "GBP", 72.1],
  ["BP.L", "GBP", 401.25],
  ["HSBA.L", "GBP", 702.3],
  ["SAP.DE", "EUR", 201.35],
  ["SIE.DE", "EUR", 180.62],
  ["AIR.PA", "EUR", 152.88],
  ["7203.T", "JPY", 2731.5],
  ["6758.T", "JPY", 3120.0],
];

/**
 * An ArrayDataSource that takes two seconds to apply a change of grouping,
 * the way a server can on a large table. It is busy until the grouping is
 * applied.
 */
class SlowGroupingDataSource extends ArrayDataSource {
  get config() {
    return super.config;
  }

  set config(config: ArrayDataSource["config"]) {
    if (JSON.stringify(config.groupBy) === JSON.stringify(super.config.groupBy)) {
      super.config = config;
    } else {
      this.whileBusy(
        new Promise<void>((resolve) => setTimeout(resolve, 2000)),
      ).then(() => {
        super.config = { ...super.config, groupBy: config.groupBy };
      });
    }
  }
}

/**
 * Grouping takes two seconds. The table is busy until the grouped rows
 * arrive; group from the button or from a column header menu.
 */
export const SlowGrouping = () => {
  const dataSource = useMemo(
    () =>
      new SlowGroupingDataSource({
        columnDescriptors: columns.slice(),
        data: instruments,
      }),
    [],
  );
  const config = useMemo<TableConfig>(() => ({ columns: columns.slice() }), []);

  const toggleGrouping = useCallback(() => {
    dataSource.groupBy = dataSource.groupBy?.length ? [] : ["currency"];
  }, [dataSource]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div>
        <Button onClick={toggleGrouping}>Toggle currency grouping</Button>
      </div>
      <Table
        config={config}
        dataSource={dataSource}
        height={300}
        width={400}
      />
    </div>
  );
};
