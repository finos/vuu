import { Button } from "@salt-ds/core";
import { useData } from "@vuu-ui/core";
import { LocalDataSourceProvider } from "@vuu-ui/vuu-data-test";
import { Table } from "@vuu-ui/vuu-table";
import type { TableConfig } from "@vuu-ui/vuu-table-types";
import { toColumnName } from "@vuu-ui/vuu-utils";
import { useEffect, useMemo } from "react";
import { fxModule, fxSchemas } from "./fx-module";

const { columns, table } = fxSchemas.fxRates;

const FxRates = () => {
  const { VuuDataSource } = useData();

  const dataSource = useMemo(
    () => new VuuDataSource({ columns: columns.map(toColumnName), table }),
    [VuuDataSource],
  );

  const config = useMemo<TableConfig>(() => ({ columns: [...columns] }), []);

  const resetRates = () =>
    dataSource.rpcRequest?.({
      params: {},
      rpcName: "resetRates",
      type: "RPC_REQUEST",
    });

  return (
    <>
      <Table config={config} dataSource={dataSource} height={140} width={400} />
      <Button onClick={resetRates}>Reset rates</Button>
    </>
  );
};

/** A Table on a test module of your own, with rates that tick. */
export const CustomModule = () => {
  useEffect(() => {
    const timer = setInterval(() => fxModule.tick(), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <LocalDataSourceProvider>
      <FxRates />
    </LocalDataSourceProvider>
  );
};
