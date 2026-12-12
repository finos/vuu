import { getSchema } from "@vuu-ui/vuu-data-test";
import { StackLayout } from "@salt-ds/core";
import { GridLayout, GridLayoutItem } from "@vuu-ui/grid-layout";
import { Table } from "@vuu-ui/vuu-table";
import { DataSourceStats } from "@vuu-ui/vuu-table-extras";
import { useData } from "@vuu-ui/core";
import { toColumnName } from "@vuu-ui/vuu-utils";
import { useMemo } from "react";

const parentSchema = getSchema("LinkParent");
const childSchema = getSchema("LinkChild");

const tableContainerStyle = { flex: "1 1 auto" };
const footerContainerStyle = { flex: "0 0 32px" };

/** tags=data-consumer */
export const FlexLayoutTables = () => {
  const { VuuDataSource } = useData();

  const [ds1, ds3] = useMemo(() => {
    return [
      new VuuDataSource({
        columns: parentSchema.columns.map(toColumnName),
        table: { module: "TEST", table: "LinkParent" },
        viewport: "parent-table",
      }),
      new VuuDataSource({
        columns: childSchema.columns.map(toColumnName),
        table: { module: "TEST", table: "LinkChild" },
        viewport: "child-table",
        visualLink: {
          link: {
            fromColumn: "parentId",
            toColumn: "id",
            toTable: "parent-table",
          },
          parentClientVpId: "parent-table",
          parentVpId: "parent-table",
        },
      }),
    ];
  }, [VuuDataSource]);

  return (
    <GridLayout
      colsAndRows={{ cols: ["1fr"], rows: ["1fr", "1fr"] }}
      id="visual-linking"
      style={{ height: "100%", width: "100%" }}
    >
      <GridLayoutItem
        id="parent-table"
        resizeable="v"
        style={{ gridArea: "1/1/2/2" }}
      >
        <StackLayout gap={0}>
          <div style={tableContainerStyle}>
            <Table
              config={{
                columns: parentSchema.columns,
                columnDefaultWidth: 150,
              }}
              dataSource={ds1}
            />
          </div>
          <div style={footerContainerStyle}>
            <DataSourceStats dataSource={ds1} />
          </div>
        </StackLayout>
      </GridLayoutItem>
      <GridLayoutItem
        id="child-table"
        resizeable="v"
        style={{ gridArea: "2/1/3/2" }}
      >
        <StackLayout gap={0}>
          <div style={tableContainerStyle}>
            <Table
              config={{ columns: childSchema.columns, columnDefaultWidth: 150 }}
              dataSource={ds3}
            />
          </div>
          <div style={footerContainerStyle}>
            <DataSourceStats dataSource={ds3} />
          </div>
        </StackLayout>
      </GridLayoutItem>
    </GridLayout>
  );
};
