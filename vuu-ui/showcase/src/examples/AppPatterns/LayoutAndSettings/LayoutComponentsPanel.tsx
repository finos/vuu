import { Tab, TabBar, TabList, TabPanel, Tabs, TabTrigger } from "@salt-ds/core";
import type { ReactNode } from "react";

import "./LayoutComponentsPanel.css";

const classBase = "vuuLayoutComponentsPanel";

export interface LayoutComponentsPanelProps {
  /** The components that can be added to a layout. */
  components: ReactNode;
  /** The layouts that can be opened. */
  layouts: ReactNode;
}

export const LayoutComponentsPanel = ({
  components,
  layouts,
}: LayoutComponentsPanelProps) => (
  <div className={classBase}>
    <Tabs defaultValue="layouts">
      <TabBar>
        <TabList>
          <Tab value="layouts">
            <TabTrigger>Layouts</TabTrigger>
          </Tab>
          <Tab value="components">
            <TabTrigger>Components</TabTrigger>
          </Tab>
        </TabList>
      </TabBar>
      <TabPanel value="layouts">{layouts}</TabPanel>
      <TabPanel value="components">{components}</TabPanel>
    </Tabs>
  </div>
);
