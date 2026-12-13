import { Button, Text } from "@salt-ds/core";
import {
  CycleStateButton,
  EditableLabel,
  type ExitEditModeHandler,
  HoverOverlay,
  IconButton,
  PriceTicker,
  SortableList,
  SortableOption,
  ToggleIconButton,
} from "@vuu-ui/vuu-ui-controls";
import { useEffect, useState } from "react";
import "./controls-examples.css";
import "./lists-examples.css";

const initialColumns = ["ric", "price", "quantity", "side", "status"];

export const ReorderColumns = () => {
  const [columns, setColumns] = useState(initialColumns);
  return (
    <>
      <SortableList
        aria-label="Columns"
        bordered
        onReorderListItems={(ids) => setColumns(ids as string[])}
        style={{ width: 200 }}
      >
        {columns.map((column, index) => (
          <SortableOption id={column} index={index} key={column} value={column} />
        ))}
      </SortableList>
      <Text aria-live="polite">{columns.join(", ")}</Text>
    </>
  );
};

export const RenameALayout = () => {
  const [name, setName] = useState("Morning");
  const [editing, setEditing] = useState(false);

  const handleExitEditMode: ExitEditModeHandler = (original, edited) => {
    setName(edited?.trim() || original || "");
    setEditing(false);
  };

  return (
    <div className="docs-row" style={{ height: 28 }}>
      <EditableLabel
        editing={editing}
        onChange={setName}
        onExitEditMode={handleExitEditMode}
        value={name}
      />
      <IconButton
        aria-label="Rename"
        appearance="transparent"
        disabled={editing}
        icon="edit"
        onClick={() => setEditing(true)}
      />
    </div>
  );
};

export const OrderSummary = () => (
  <HoverOverlay placement="right" trigger={<Button>3 orders</Button>}>
    <Text>2 filled, 1 new</Text>
    <Button>Show orders</Button>
  </HoverOverlay>
);

export const SmallControls = () => {
  const [expanded, setExpanded] = useState(false);
  const [side, setSide] = useState("BUY");
  return (
    <div className="docs-row">
      <IconButton aria-label="Settings" icon="settings" />
      <ToggleIconButton
        aria-expanded={expanded}
        aria-label="Details"
        isExpanded={expanded}
        onClick={() => setExpanded((isExpanded) => !isExpanded)}
      />
      <CycleStateButton
        onChange={(value) => setSide(`${value}`)}
        value={side}
        values={["BUY", "SELL"]}
      />
    </div>
  );
};

export const TickingPrice = () => {
  const [price, setPrice] = useState(100);
  useEffect(() => {
    const timer = setInterval(
      () => setPrice((current) => current + Math.random() - 0.5),
      1000,
    );
    return () => clearInterval(timer);
  }, []);
  return <PriceTicker decimals={2} price={price} showArrow />;
};
