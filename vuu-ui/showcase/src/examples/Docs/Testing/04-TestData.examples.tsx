import { Banner, BannerContent, Button } from "@salt-ds/core";
import { useData } from "@vuu-ui/core";
import { LocalDataSourceProvider } from "@vuu-ui/vuu-data-test";
import { Table } from "@vuu-ui/vuu-table";
import type { TableConfig } from "@vuu-ui/vuu-table-types";
import { isRpcSuccess, toColumnName } from "@vuu-ui/vuu-utils";
import { useMemo, useState } from "react";
import { deskSchemas } from "./desk-module";
import "./testing-examples.css";

const { columns, table } = deskSchemas.positions;
const config: TableConfig = { columns: [...columns] };

const PositionsTable = () => {
  const { VuuDataSource } = useData();
  const [ric, setRic] = useState("");
  const [error, setError] = useState<string>();

  const dataSource = useMemo(
    () => new VuuDataSource({ columns: columns.map(toColumnName), table }),
    [VuuDataSource],
  );

  const closePosition = async () => {
    const result = await dataSource.rpcRequest?.({
      params: { ric },
      rpcName: "closePosition",
      type: "RPC_REQUEST",
    });
    setError(isRpcSuccess(result) ? undefined : result?.errorMessage);
  };

  return (
    <>
      <Table
        config={config}
        dataSource={dataSource}
        height={140}
        onSelect={(row) => setRic(row ? `${row.ric}` : "")}
        selectionModel="single"
        width={400}
      />
      <Button disabled={ric === ""} onClick={closePosition}>
        Close position
      </Button>
      {error ? (
        <Banner role="alert" status="error">
          <BannerContent>{error}</BannerContent>
        </Banner>
      ) : null}
    </>
  );
};

/** Three positions, always the same. Closing SHEL.L fails, because it is locked. */
export const Positions = () => (
  <LocalDataSourceProvider>
    <PositionsTable />
  </LocalDataSourceProvider>
);
