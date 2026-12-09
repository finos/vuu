import {
  Tab,
  TabBar,
  TabList,
  TabPanel,
  Tabs,
  TabTrigger,
} from "@salt-ds/core";
import { IconButton } from "@vuu-ui/vuu-ui-controls";
import { useState } from "react";
import { LayoutsPanel } from "./LayoutsPanel";
import { TablesPanel } from "./TablesPanel";

type NavTab = "tables" | "layouts";

/**
 * The side panel: Vuu tables and My layouts. It collapses to a rail of
 * icon buttons.
 */
export const ExplorerNav = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [tab, setTab] = useState<NavTab>("tables");

  const expandTo = (nextTab: NavTab) => {
    setTab(nextTab);
    setCollapsed(false);
  };

  if (collapsed) {
    return (
      <nav aria-label="Explorer" className="vuuExplorerNav-rail">
        <IconButton
          appearance="transparent"
          aria-label="Expand side panel"
          icon="chevron-double-right"
          onClick={() => setCollapsed(false)}
          sentiment="neutral"
        />
        <IconButton
          appearance="transparent"
          aria-label="Vuu tables"
          icon="box"
          onClick={() => expandTo("tables")}
          sentiment="neutral"
        />
        <IconButton
          appearance="transparent"
          aria-label="My layouts"
          icon="tabs"
          onClick={() => expandTo("layouts")}
          sentiment="neutral"
        />
      </nav>
    );
  }

  return (
    <nav aria-label="Explorer" className="vuuExplorerNav">
      <Tabs
        className="vuuExplorerNav-tabs"
        onChange={(_evt, value) => setTab(value as NavTab)}
        value={tab}
      >
        <TabBar className="vuuExplorerNav-tabBar">
          <TabList appearance="transparent">
            <Tab value="tables">
              <TabTrigger>Vuu Tables</TabTrigger>
            </Tab>
            <Tab value="layouts">
              <TabTrigger>My Layouts</TabTrigger>
            </Tab>
          </TabList>
          <IconButton
            appearance="transparent"
            aria-label="Collapse side panel"
            icon="chevron-double-left"
            onClick={() => setCollapsed(true)}
            sentiment="neutral"
          />
        </TabBar>
        <TabPanel className="vuuExplorerNav-panel" value="tables">
          <TablesPanel />
        </TabPanel>
        <TabPanel className="vuuExplorerNav-panel" value="layouts">
          <LayoutsPanel />
        </TabPanel>
      </Tabs>
    </nav>
  );
};
