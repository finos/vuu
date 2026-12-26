import { useData } from "@vuu-ui/core";
import { Table } from "@vuu-ui/vuu-table";
import { Accent, FlexItem, SaltProviderNext, StackLayout } from "@salt-ds/core";
import { toColumnName } from "@vuu-ui/vuu-utils";
import { useMemo, useState } from "react";
import { TableSchema } from "@vuu-ui/vuu-data-types";

import "@vuu-ui/vuu-icons/index.css";
import "@vuu-ui/vuu-theme/index.css";
import "./App.css";

const accentPurple = "purple" as Accent;

export const App = () => {
  const { VuuDataSource, getServerAPI } = useData();
  const [schema, setSchema] = useState<TableSchema | undefined>(undefined);

  useMemo(async () => {
    const serverAPI = await getServerAPI();
    const schema = await serverAPI.getTableSchema({
      module: "SIMUL",
      table: "instruments",
    });
    setSchema(schema);
  }, [getServerAPI]);

  const dataSource = useMemo(() => {
    return schema
      ? new VuuDataSource({
          columns: schema?.columns.map(toColumnName),
          table: schema.table,
        })
      : undefined;
  }, [VuuDataSource, schema]);

  const tableConfig = {
    columns: schema?.columns ?? [],
  };

  return (
    <SaltProviderNext
      accent={accentPurple}
      corner="rounded"
      theme="vuu-theme"
      density="high"
      mode="light"
    >
      <StackLayout gap={0} style={{ height: "100vh", width: "100vw" }}>
        <FlexItem grow={1} style={{ minHeight: 0 }}>
          {dataSource ? (
            <Table config={tableConfig} dataSource={dataSource} />
          ) : null}
        </FlexItem>
      </StackLayout>
    </SaltProviderNext>
  );
};
