import { Button } from "@salt-ds/core";
import {
  GridLayout,
  GridLayoutItem,
  GridLayoutProvider,
  useGridLayoutHistory,
} from "@vuu-ui/grid-layout";
import { Panel } from "./panels";

const HistoryButtons = () => {
  const { canRedo, canUndo, redo, undo } = useGridLayoutHistory();
  return (
    <div className="docs-toolbar">
      <Button disabled={!canUndo} focusableWhenDisabled onClick={undo}>
        Undo
      </Button>
      <Button disabled={!canRedo} focusableWhenDisabled onClick={redo}>
        Redo
      </Button>
    </div>
  );
};

export const UndoChanges = () => (
  <GridLayoutProvider>
    <HistoryButtons />
    <GridLayout
      className="docs-layout"
      colsAndRows={{ cols: ["1fr", "1fr"], rows: ["1fr"] }}
      id="undo-changes"
    >
      <GridLayoutItem
        data-drop-target
        header
        id="undo-doc-orders"
        resizeable="hv"
        style={{ gridArea: "1/1/2/2" }}
        title="Orders"
      >
        <Panel>Orders</Panel>
      </GridLayoutItem>
      <GridLayoutItem
        data-drop-target
        header
        id="undo-doc-trades"
        resizeable="hv"
        style={{ gridArea: "1/2/2/3" }}
        title="Trades"
      >
        <Panel>Trades</Panel>
      </GridLayoutItem>
    </GridLayout>
  </GridLayoutProvider>
);
