import { Button, Text } from "@salt-ds/core";
import {
  GridLayout,
  type GridLayoutDocument,
  GridLayoutProvider,
} from "@vuu-ui/grid-layout";
import { useState } from "react";
import { renderers, settingsCodecs } from "./panels";

const defaultLayout: GridLayoutDocument = {
  kind: "grid-layout",
  version: 2,
  layout: {
    id: "prices",
    columns: ["1fr", "1fr"],
    rows: ["1fr"],
    items: [
      {
        id: "item-1",
        componentInstanceId: "price-1",
        title: "Vodafone",
        header: true,
        dropTarget: true,
        resizeable: "hv",
        column: { start: 1, span: 1 },
        row: { start: 1, span: 1 },
      },
      {
        id: "item-2",
        componentInstanceId: "price-2",
        title: "Barclays",
        header: true,
        dropTarget: true,
        resizeable: "hv",
        column: { start: 2, span: 1 },
        row: { start: 1, span: 1 },
      },
    ],
    placeholderIds: [],
    stacks: [],
  },
  components: [
    { id: "price-1", type: "price", version: 1, settings: { ric: "VOD.L" } },
    { id: "price-2", type: "price", version: 1, settings: { ric: "BARC.L" } },
  ],
};

const STORAGE_KEY = "docs-saved-layout";

const loadLayout = (): GridLayoutDocument => {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved ? JSON.parse(saved) : defaultLayout;
};

const saveLayout = (layout: GridLayoutDocument) =>
  localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));

export const SaveAndRestore = () => {
  const [layout, setLayout] = useState(loadLayout);
  const [error, setError] = useState("");
  const [resetCount, setResetCount] = useState(0);

  const reset = () => {
    localStorage.removeItem(STORAGE_KEY);
    setLayout(defaultLayout);
    setResetCount((count) => count + 1);
  };

  return (
    <>
      <div className="docs-toolbar">
        <Button onClick={reset}>Reset</Button>
        <Text aria-live="polite">{error}</Text>
      </div>
      <GridLayoutProvider
        componentRenderers={renderers}
        document={layout}
        key={resetCount}
        onDocumentChange={saveLayout}
        onDocumentError={({ message }) => setError(message)}
        settingsCodecs={settingsCodecs}
      >
        <GridLayout className="docs-layout" id={layout.layout.id} />
      </GridLayoutProvider>
    </>
  );
};
