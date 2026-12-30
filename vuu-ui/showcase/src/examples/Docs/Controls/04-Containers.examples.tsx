import { Button, Tag, Text, Toolbar, Tooltray } from "@salt-ds/core";
import {
  MeasuredContainer,
  type MeasuredSize,
  OverflowContainer,
  SplitPane,
  type SplitPaneSizes,
} from "@vuu-ui/vuu-ui-controls";
import { useState } from "react";
import "./controls-examples.css";
import "./containers-examples.css";

export const ResizablePanes = () => {
  const [sizes, setSizes] = useState<SplitPaneSizes>();
  return (
    <>
      <style>{`
        .ResizablePanes {
          height: 160px;
          width: 100%;
        }
        .ResizablePanes-filters {
          flex-basis: 180px;
          max-width: 360px;
          min-width: 120px;
        }
        .ResizablePanes-orders {
          flex: 1;
        }
      `}</style>
      <SplitPane className="ResizablePanes" onSplitterMoved={setSizes}>
        <div className="docs-pane ResizablePanes-filters">Filters</div>
        <div className="docs-pane ResizablePanes-orders">Orders</div>
      </SplitPane>
      <Text aria-live="polite">
        {sizes ? sizes.map(Math.round).join(" and ") : "Drag the splitter"}
      </Text>
    </>
  );
};

export const OrdersToolbar = () => {
  const [message, setMessage] = useState("Pick an action");
  const pick = (action: string) => () => setMessage(`Picked ${action}`);
  return (
    <>
      <div className="docs-resizable">
        <Toolbar aria-label="Orders">
          <Tooltray aria-label="Order actions">
            <Button onClick={pick("New")}>New</Button>
            <Button onClick={pick("Amend")}>Amend</Button>
            <Button onClick={pick("Cancel")}>Cancel</Button>
          </Tooltray>
          <Tooltray aria-label="Post-trade" overflowPriority={1}>
            <Button onClick={pick("Allocate")}>Allocate</Button>
            <Button onClick={pick("Export")}>Export</Button>
          </Tooltray>
        </Toolbar>
      </div>
      <Text aria-live="polite">{message}</Text>
    </>
  );
};

const CurrencyTag = ({ label }: { label: string }) => (
  <Tag bordered>{label}</Tag>
);

const currencies = ["EUR", "GBP", "USD", "CAD", "JPY", "CHF", "AUD", "SEK"];

export const TagsThatOverflow = () => (
  <div className="docs-resizable" style={{ width: 260 }}>
    <OverflowContainer>
      {currencies.map((currency) => (
        <CurrencyTag key={currency} label={currency} />
      ))}
    </OverflowContainer>
  </div>
);

export const MeasureTheSpace = () => {
  const [size, setSize] = useState<MeasuredSize>();
  return (
    <div className="docs-measured">
      <MeasuredContainer height="100%" onResize={setSize} width="100%">
        <svg
          aria-label="A line from corner to corner"
          height={size?.height}
          role="img"
          width={size?.width}
        >
          <line
            stroke="currentColor"
            x1={0}
            x2={size?.width}
            y1={size?.height}
            y2={0}
          />
          <text fill="currentColor" x={12} y={24}>
            {size?.width} by {size?.height}
          </text>
        </svg>
      </MeasuredContainer>
    </div>
  );
};
