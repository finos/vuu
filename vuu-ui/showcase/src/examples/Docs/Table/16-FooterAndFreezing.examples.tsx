import { Button } from "@salt-ds/core";
import { useData } from "@vuu-ui/core";
import { getSchema } from "@vuu-ui/vuu-data-test";
import { Table } from "@vuu-ui/vuu-table";
import {
  DataSourceStats,
  FreezeControl,
  FrozenBanner,
  TableFooter,
  TableFooterTray,
} from "@vuu-ui/vuu-table-extras";
import type { TableConfig } from "@vuu-ui/vuu-table-types";
import { toColumnName } from "@vuu-ui/vuu-utils";
import { useCallback, useEffect, useMemo, useState } from "react";

import "./16-FooterAndFreezing.css";

const instruments = getSchema("instruments");

const instrumentsConfig: TableConfig = {
  columns: instruments.columns.slice(0, 5),
  rowSeparators: true,
};

export const WithFooter = () => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: instrumentsConfig.columns.map(toColumnName),
        table: instruments.table,
      }),
    [VuuDataSource],
  );
  const clearSelection = useCallback(() => {
    dataSource.select?.({ type: "DESELECT_ALL" });
  }, [dataSource]);

  return (
    <div className="docs-table-with-footer">
      <Table
        config={instrumentsConfig}
        dataSource={dataSource}
        height="auto"
        selectionModel="checkbox"
        width="100%"
      />
      <TableFooter>
        <DataSourceStats dataSource={dataSource} />
        <TableFooterTray>
          <Button appearance="transparent" onClick={clearSelection}>
            Clear selection
          </Button>
        </TableFooterTray>
      </TableFooter>
    </div>
  );
};

const orders = getSchema("parentOrders");

const ordersConfig: TableConfig = {
  columns: [
    { name: "id", label: "Order", serverDataType: "string", width: 120 },
    { name: "ric", label: "RIC", serverDataType: "string" },
    { name: "side", label: "Side", serverDataType: "string", width: 70 },
    { name: "quantity", label: "Quantity", serverDataType: "double" },
    { name: "price", label: "Price", serverDataType: "double" },
    { name: "status", label: "Status", serverDataType: "string" },
  ],
  rowSeparators: true,
};

export const WithFreezeControl = () => {
  const { VuuDataSource } = useData();
  const [receiving, setReceiving] = useState(false);
  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: [
          ...ordersConfig.columns.map(toColumnName),
          "idAsInt",
          "vuuCreatedTimestamp",
        ],
        sort: { sortDefs: [{ column: "idAsInt", sortType: "D" }] },
        table: orders.table,
      }),
    [VuuDataSource],
  );

  useEffect(() => {
    if (receiving) {
      dataSource.rpcRequest?.({
        params: {},
        rpcName: "startGeneratingNewOrders",
        type: "RPC_REQUEST",
      });
      return () => {
        dataSource.rpcRequest?.({
          params: {},
          rpcName: "stopGeneratingNewOrders",
          type: "RPC_REQUEST",
        });
      };
    }
  }, [dataSource, receiving]);

  return (
    <div className="docs-freeze">
      <div className="docs-freeze-toolbar">
        <Button onClick={() => setReceiving((isReceiving) => !isReceiving)}>
          {receiving ? "Stop new orders" : "Start new orders"}
        </Button>
        <FreezeControl dataSource={dataSource} newItemsLabel="New orders" />
      </div>
      <FrozenBanner dataSource={dataSource} />
      <Table
        config={ordersConfig}
        dataSource={dataSource}
        height={300}
        width="100%"
      />
    </div>
  );
};
