import { getSchema, simulModule } from "@vuu-ui/vuu-data-test";
import { FilterBar, FilterBarProps } from "@vuu-ui/vuu-filters";
import {
  StackLayout,
  Tab,
  TabBar,
  TabList,
  Tabs,
  TabTrigger,
} from "@salt-ds/core";
import { GridLayout, GridLayoutItem } from "@vuu-ui/grid-layout";
import { Table, TableProps } from "@vuu-ui/vuu-table";
import { IconButton } from "@vuu-ui/vuu-ui-controls";
import { useCallback, useMemo } from "react";

import "./SimpleApp.css";
import { FilterHandler } from "@vuu-ui/vuu-filter-types";

const classBase = "vuuSimpleApp";

const tabs = ["Orders", "Timeline", "Reports"];

export const SimpleApp = () => {
  const schema = getSchema("instruments");

  const tableProps1 = useMemo<Pick<TableProps, "config" | "dataSource">>(
    () => ({
      config: {
        columns: schema.columns,
        columnDefaultWidth: 200,
        rowSeparators: true,
        zebraStripes: true,
      },
      dataSource: simulModule.createDataSource("instruments"),
      showColumnHeaderMenus: false,
    }),
    [schema],
  );

  const handleApplyFilter = useCallback<FilterHandler>((filter) => {
    console.log(`applyFilter`, {
      filter,
    });
  }, []);

  const handleClearFilter = useCallback(() => {
    console.log(`clearFilter`);
  }, []);

  const filterBarProps: FilterBarProps = {
    columnDescriptors: schema.columns,
    onApplyFilter: handleApplyFilter,
    onClearFilter: handleClearFilter,
    vuuTable: schema.table,
  };
  const tableProps2 = useMemo<Pick<TableProps, "config" | "dataSource">>(
    () => ({
      config: {
        columns: schema.columns,
        columnDefaultWidth: 200,
        rowSeparators: true,
        zebraStripes: true,
      },
      dataSource: simulModule.createDataSource("instruments"),
      showColumnHeaderMenus: false,
    }),
    [schema],
  );

  return (
    <StackLayout
      className={classBase}
      gap={0}
      style={{ height: "100vh", width: "100vw" }}
    >
      <div
        className={`${classBase}-appHeader`}
        style={{
          background: "var(--salt-container-primary-background)",
          borderBottom:
            "solid 1px var(--salt-container-primary-borderColor)",
          display: "grid",
          gridTemplateColumns: "1fr 1fr 1fr",
          height: 38,
        }}
      >
        <span className={`${classBase}-logo`}>Logo</span>
        <Tabs defaultValue="Orders">
          <TabBar>
            <TabList aria-label="Workspace" appearance="transparent">
              {tabs.map((tab) => (
                <Tab key={tab} value={tab}>
                  <TabTrigger>{tab}</TabTrigger>
                </Tab>
              ))}
            </TabList>
          </TabBar>
        </Tabs>
      </div>

      <GridLayout
        colsAndRows={{ cols: ["1fr"], rows: ["1fr", "1fr"] }}
        id={`${classBase}-main`}
        style={{ flex: 1 }}
      >
        <GridLayoutItem
          id="filtered-orders"
          resizeable="v"
          style={{ gridArea: "1/1/2/2" }}
        >
          <StackLayout gap={0} style={{ height: "100%" }}>
            <div className={`${classBase}-toolbar`}>
              <FilterBar {...filterBarProps} />
              <div className={`${classBase}-tooltray`} data-align="right">
                <IconButton
                  appearance="transparent"
                  data-embedded
                  icon="settings"
                  sentiment="neutral"
                  size={20}
                />
              </div>
            </div>
            <Table {...tableProps1} />
          </StackLayout>
        </GridLayoutItem>
        <GridLayoutItem
          id="all-orders"
          resizeable="v"
          style={{ gridArea: "2/1/3/2" }}
        >
          <Table {...tableProps2} />
        </GridLayoutItem>
      </GridLayout>
    </StackLayout>
  );
};
