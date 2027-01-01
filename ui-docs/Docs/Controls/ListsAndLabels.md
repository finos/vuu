# Lists, labels and small controls

The smaller controls: reordering a list, renaming something in place, showing details on hover, and buttons and prices.

## Reordering a list

`SortableList` is a Salt `ListBox` whose items can be dragged:

```tsx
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
```

Give each `SortableOption` an `id` and its current `index`. After a drop, `onReorderListItems` gets all the ids in their new order. Keep that order, and render the options from it.

Items can only be moved by dragging. If the user also needs to choose which items are in the list, or to reorder with the keyboard, use an [`ItemPicker`](https://finos.github.io/vuu/ui-docs/Docs/Controls/Pickers.md).

### Dragging in your own component

`SortableList` is built on [dnd-kit](https://dndkit.com). `@vuu-ui/vuu-utils/react` exports the parts it uses, `DragDropProvider` and `useSortable`, for when you need the same thing in a component of your own:

```tsx
import { useSortable } from "@vuu-ui/vuu-utils/react";

const Card = ({ id, index }: { id: string; index: number }) => {
  const { ref } = useSortable({ id, index });
  return <div ref={ref}>{id}</div>;
};
```

Put the cards inside a `DragDropProvider`, and act on the drop in its `onDragEnd`.

## Renaming in place

`EditableLabel` shows text, and turns into an input when the user edits it:

```tsx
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
```

It has no way to start editing by itself. You decide what does, here a button, and set `editing`.

Enter keeps the new text, and so does leaving the input. Escape brings back the old one. In each case `onExitEditMode` is called with the original text and the edited text, and you set `editing` back to `false`.

## Details in an overlay

`HoverOverlay` shows something next to an element, when the user points at it or clicks it:

```tsx
export const OrderSummary = () => (
  <HoverOverlay placement="right" trigger={<Button>3 orders</Button>}>
    <Text>2 filled, 1 new</Text>
    <Button>Show orders</Button>
  </HoverOverlay>
);
```

Unlike a tooltip, the overlay can hold controls, and the pointer can move into it. For a line of text, use a Salt `Tooltip`.

| Prop          | Effect                                                                            |
| ------------- | --------------------------------------------------------------------------------- |
| `trigger`     | The element it belongs to.                                                        |
| `placement`   | Which side it opens on. The default is `"right"`.                                 |
| `openOn`      | `"hover"`, the default, or `"click"`.                                             |

It opens after a short delay, and closes a moment after the pointer leaves. While it's open, the rest of the page can't be reached with the keyboard.

Use a button as the trigger, so that keyboard users can open it too.

## Small controls

```tsx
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
```

- **`IconButton`** is a Salt `Button` that shows a Vuu icon. `icon` is the name of [an icon](https://finos.github.io/vuu/ui-docs/Docs/Theming/Icons.md).
- **`ToggleIconButton`** shows whether something is expanded. You keep the state and pass it as `isExpanded`.
- **`CycleStateButton`** moves to the next of its `values` with each click. It suits two or three values. For more, use a Salt `Dropdown`.
- **`Icon`** is the icon alone, as `<Icon name="settings" />`.

A button that shows only an icon needs an `aria-label`. An `Icon` is hidden from screen readers unless you give it one.

## Prices

`PriceTicker` shows a price, and whether it last went up or down:

```tsx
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
```

`decimals` sets how many to show, and `showArrow` adds the arrow. Without the arrow, only the colour shows the direction.

In a table, use a [cell renderer](https://finos.github.io/vuu/ui-docs/Docs/Table/CellRenderers.md) instead. It's made for many prices changing at once.

### Best practices

- Show the arrow on a price. Not everyone can tell the two colours apart.
- Don't put anything in a `HoverOverlay` that the user can't find elsewhere. Nothing on screen shows that it's there.
- Check the new name in `onExitEditMode`. The example keeps the old name if the new one is empty.

## Next steps

- [Offer actions in a menu](https://finos.github.io/vuu/ui-docs/MenusAndNotifications.md).
- See more in the [Controls examples](https://finos.github.io/vuu/ui-docs/Controls.md).
