import { Button } from "@salt-ds/core";
import {
  GridLayout,
  GridLayoutItem,
  GridLayoutProvider,
  useGridLayoutCommands,
} from "@vuu-ui/grid-layout";
import {
  useWorkspaceDragSource,
  WorkspaceDragSourceScope,
} from "@vuu-ui/core/workspace";
import { Panel, priceTemplate, renderers, settingsCodecs } from "./panels";

export const MovePanels = () => (
  <GridLayout
    className="docs-layout"
    colsAndRows={{ cols: ["1fr", "1fr"], rows: ["1fr", "1fr"] }}
    dockable
    id="move-panels"
  >
    <GridLayoutItem
      data-drop-target
      header
      id="move-orders"
      resizeable="hv"
      style={{ gridArea: "1/1/2/2" }}
      title="Orders"
    >
      <Panel>Orders</Panel>
    </GridLayoutItem>
    <GridLayoutItem
      data-drop-target
      header
      id="move-trades"
      resizeable="hv"
      style={{ gridArea: "1/2/2/3" }}
      title="Trades"
    >
      <Panel>Trades</Panel>
    </GridLayoutItem>
    <GridLayoutItem
      data-drop-target
      header
      id="move-news"
      resizeable="hv"
      style={{ gridArea: "2/1/3/3" }}
      title="News"
    >
      <Panel>News</Panel>
    </GridLayoutItem>
  </GridLayout>
);

const Palette = () => {
  const dragSource = useWorkspaceDragSource(priceTemplate);
  const commands = useGridLayoutCommands("add-panels");

  const addPrice = () => {
    const targetId = commands?.getContentItemIds().at(-1);
    if (targetId) {
      commands?.insertTemplate(priceTemplate, {
        kind: "split",
        position: "east",
        targetId,
      });
    }
  };

  return (
    <div className="docs-toolbar">
      <div {...dragSource} className="docs-palette-item">
        Price
      </div>
      <Button onClick={addPrice}>Add a price</Button>
    </div>
  );
};

export const AddPanels = () => (
  <GridLayoutProvider
    componentRenderers={renderers}
    options={{ newChildItem: { header: true } }}
    settingsCodecs={settingsCodecs}
  >
    <WorkspaceDragSourceScope>
      <Palette />
    </WorkspaceDragSourceScope>
    <GridLayout
      className="docs-layout"
      colsAndRows={{ cols: ["1fr"], rows: ["1fr"] }}
      id="add-panels"
    >
      <GridLayoutItem
        data-drop-target
        header
        id="add-orders"
        resizeable="hv"
        style={{ gridArea: "1/1/2/2" }}
        title="Orders"
      >
        <Panel>Orders</Panel>
      </GridLayoutItem>
    </GridLayout>
  </GridLayoutProvider>
);
