import { GridLayout, GridLayoutItem } from "@vuu-ui/grid-layout";
import { Panel } from "./panels";

export const TradingScreen = () => (
  <GridLayout
    className="docs-layout"
    colsAndRows={{ cols: ["2fr", "1fr"], rows: ["48px", "1fr", "1fr"] }}
    id="trading-screen"
  >
    <GridLayoutItem id="toolbar" style={{ gridArea: "1/1/2/3" }}>
      <Panel>Toolbar</Panel>
    </GridLayoutItem>
    <GridLayoutItem
      header
      id="orders"
      resizeable="h"
      style={{ gridArea: "2/1/4/2" }}
      title="Orders"
    >
      <Panel>Orders</Panel>
    </GridLayoutItem>
    <GridLayoutItem
      header
      id="prices"
      minHeight={100}
      resizeable="h"
      style={{ gridArea: "2/2/3/3" }}
      title="Prices"
    >
      <Panel>Prices</Panel>
    </GridLayoutItem>
    <GridLayoutItem
      header
      id="news"
      resizeable="hv"
      style={{ gridArea: "3/2/4/3" }}
      title="News"
    >
      <Panel>News</Panel>
    </GridLayoutItem>
  </GridLayout>
);
