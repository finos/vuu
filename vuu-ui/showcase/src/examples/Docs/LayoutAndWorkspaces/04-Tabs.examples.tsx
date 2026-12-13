import {
  GridLayout,
  GridLayoutItem,
  GridLayoutProvider,
  GridLayoutStackedItem,
} from "@vuu-ui/grid-layout";
import { Panel, priceTemplate, renderers, settingsCodecs } from "./panels";

export const StackedPanels = () => (
  <GridLayoutProvider
    componentRenderers={renderers}
    settingsCodecs={settingsCodecs}
  >
    <GridLayout
      className="docs-layout"
      colsAndRows={{ cols: ["2fr", "1fr"], rows: ["1fr"] }}
      id="stacked-panels"
    >
      <GridLayoutStackedItem
        allowAddTab
        getNewComponent={() => priceTemplate}
        id="blotters"
        resizeable="hv"
        showMenu
        style={{ gridArea: "1/1/2/2" }}
      />
      <GridLayoutItem
        data-drop-target
        header
        id="stack-orders"
        resizeable="hv"
        stackId="blotters"
        title="Orders"
      >
        <Panel>Orders</Panel>
      </GridLayoutItem>
      <GridLayoutItem
        data-drop-target
        header
        id="stack-trades"
        resizeable="hv"
        stackId="blotters"
        title="Trades"
      >
        <Panel>Trades</Panel>
      </GridLayoutItem>
      <GridLayoutItem
        data-drop-target
        header
        id="stack-news"
        resizeable="hv"
        style={{ gridArea: "1/2/2/3" }}
        title="News"
      >
        <Panel>News</Panel>
      </GridLayoutItem>
    </GridLayout>
  </GridLayoutProvider>
);
