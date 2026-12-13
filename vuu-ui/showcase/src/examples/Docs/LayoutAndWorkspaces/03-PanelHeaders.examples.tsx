import { Button, Text } from "@salt-ds/core";
import {
  GridLayout,
  GridLayoutHeaderContribution,
  GridLayoutItem,
  useGridLayoutItemMaximizable,
} from "@vuu-ui/grid-layout";
import { Icon } from "@vuu-ui/vuu-ui-controls";
import { useState } from "react";
import { Panel } from "./panels";

const Orders = () => {
  const [linked, setLinked] = useState(true);
  return (
    <Panel>
      <GridLayoutHeaderContribution location="start">
        <Icon name="folder" />
      </GridLayoutHeaderContribution>
      <GridLayoutHeaderContribution location="center">
        <Text styleAs="label">12 open</Text>
      </GridLayoutHeaderContribution>
      {linked ? (
        <GridLayoutHeaderContribution location="end">
          <Icon aria-label="Linked to Instruments" name="link" />
        </GridLayoutHeaderContribution>
      ) : null}
      <Button onClick={() => setLinked((isLinked) => !isLinked)}>
        {linked ? "Remove link" : "Add link"}
      </Button>
    </Panel>
  );
};

export const HeaderContent = () => (
  <GridLayout
    className="docs-layout"
    colsAndRows={{ cols: ["1fr", "1fr"], rows: ["1fr"] }}
    id="header-content"
  >
    <GridLayoutItem
      header
      id="header-orders"
      resizeable="hv"
      style={{ gridArea: "1/1/2/2" }}
      title="Orders"
    >
      <Orders />
    </GridLayoutItem>
    <GridLayoutItem
      header
      id="header-trades"
      resizeable="hv"
      style={{ gridArea: "1/2/2/3" }}
      title="Trades"
    >
      <Panel>The default header</Panel>
    </GridLayoutItem>
  </GridLayout>
);

const OrderTicket = () => {
  useGridLayoutItemMaximizable(false);
  return <Panel>Can't be maximised</Panel>;
};

export const Maximise = () => {
  const [maximizedId, setMaximizedId] = useState<string>();

  return (
    <>
      <Text aria-live="polite">Maximised: {maximizedId ?? "none"}</Text>
      <GridLayout
        className="docs-layout"
        colsAndRows={{ cols: ["2fr", "1fr"], rows: ["1fr"] }}
        id="maximise"
        maximizable
        onMaximizedChange={setMaximizedId}
      >
        <GridLayoutItem
          header
          id="max-orders"
          resizeable="hv"
          style={{ gridArea: "1/1/2/2" }}
          title="Orders"
        >
          <Panel>Double-click the header</Panel>
        </GridLayoutItem>
        <GridLayoutItem
          header
          id="max-ticket"
          resizeable="hv"
          style={{ gridArea: "1/2/2/3" }}
          title="Order ticket"
        >
          <OrderTicket />
        </GridLayoutItem>
      </GridLayout>
    </>
  );
};
