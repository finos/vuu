import {
  Tab,
  TabBar,
  TabList,
  TabPanel,
  Tabs,
  TabTrigger,
} from "@salt-ds/core";
import { type CSSProperties, useMemo } from "react";
import { SimulTable } from "./SimulTableTemplate";
import { useSessionDataSource } from "@vuu-ui/vuu-data-react";
import { getSchema } from "@vuu-ui/vuu-data-test";
import { toColumnName } from "@vuu-ui/vuu-utils";
import { DataSource } from "@vuu-ui/vuu-data-types";

const schema = getSchema("instruments");

// SimulTable sizes itself to the viewport. Shrink it to fit the panel.
const tableContainerStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  height: 460,
  overflow: "hidden",
};

/** tags=data-consumer */
export const TwoTabbedTables = () => {
  const { getDataSource } = useSessionDataSource();

  const [dataSource1, dataSource2] = useMemo<[DataSource, DataSource]>(() => {
    return [
      getDataSource("ds1", {
        columns: schema.columns.map(toColumnName),
        table: schema.table,
      }),
      getDataSource("ds2", {
        columns: schema.columns.map(toColumnName),
        table: schema.table,
      }),
    ];
  }, [getDataSource]);

  return (
    <Tabs
      defaultValue="instruments-1"
      style={{
        border: "solid 1px var(--salt-container-secondary-borderColor)",
        height: 500,
        margin: 10,
        width: 600,
      }}
    >
      <TabBar>
        <TabList>
          <Tab value="instruments-1">
            <TabTrigger>Instruments 1</TabTrigger>
          </Tab>
          <Tab value="instruments-2">
            <TabTrigger>Instruments 2</TabTrigger>
          </Tab>
        </TabList>
      </TabBar>
      <TabPanel value="instruments-1">
        <div style={tableContainerStyle}>
          <SimulTable dataSource={dataSource1} height="100%" width="100%" />
        </div>
      </TabPanel>
      <TabPanel value="instruments-2">
        <div style={tableContainerStyle}>
          <SimulTable dataSource={dataSource2} height="100%" width="100%" />
        </div>
      </TabPanel>
    </Tabs>
  );
};
