# Panel headers

With `header`, a panel has a title and a close button. The component inside the panel can add to this, and the layout can offer a button to maximise.

## Adding to the header

Wrap content in `GridLayoutHeaderContribution`, and it's shown in the header of the panel that holds the component:

```tsx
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
```

The content still belongs to your component. It can use its state and context, and it goes away when you stop rendering it.

`location` says where it goes:

| Location                | Where                                                       |
| ----------------------- | ----------------------------------------------------------- |
| `"start"`               | Before the title.                                           |
| `"title"`               | In place of the title.                                      |
| `"center"`              | In the middle.                                              |
| `"end"`                 | Before the buttons. This is the default.                    |
| `"tab-start"`, `"tab-end"` | On the panel's own tab, when it's [stacked](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/Tabs.md). |

When a panel is stacked, `"start"`, `"center"` and `"end"` go in the tab bar, and show only while that tab is selected. `"title"` shows nothing.

When several components add to the same place, `order` sets the sequence, lowest first.

`useGridLayoutItem` tells a component about the panel it's in: its `id`, its `title`, and whether it's `stacked`. Outside a panel it returns `undefined`, and contributions show nothing. So the same component works in a layout or on a page of its own.

Dragging a button, link or input in the header doesn't drag the panel. For anything else that has its own drag behaviour, add the `data-no-drag` attribute.

## Maximise

Set `maximizable` on the `GridLayout`, and each header has a button that makes the panel fill the layout. Double-clicking the header does the same. The button, another double-click or Escape puts it back:

```tsx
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
```

- `maximizable={false}` on a `GridLayoutItem` leaves the button off that panel.
- `useGridLayoutItemMaximizable(false)` does the same from inside the panel, for a component that has a fixed size.
- `onMaximizedChange` is called with the id of the maximised panel, or `undefined` when it's put back.
- `maximize(id)` and `restore()`, from [`useGridLayoutCommands`](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/DragAndDrop.md#without-dragging), do it from code.

The other panels stay mounted but hidden, so they keep their state. A maximised panel isn't part of the saved layout, and can't be undone with [undo](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/UndoAndRedo.md).

## Styling

Set these CSS variables on the `GridLayout` or anything above it:

| Variable                                       | Changes                                        |
| ---------------------------------------------- | ---------------------------------------------- |
| `--vuuGridLayoutItemHeader-height`             | The height. The default is 25px.               |
| `--vuuGridLayoutItemHeader-background`         | The background.                                |
| `--vuuGridLayoutItemHeader-background-active`  | The background while focus is in the panel.    |
| `--vuuGridLayoutItemHeader-color`              | The text colour.                               |
| `--vuuGridLayoutItemHeader-borderColor`        | The line below the header.                     |
| `--vuuGridLayoutItemHeader-title-fontWeight`   | The weight of the title.                       |
| `--vuuGridLayoutItem-borderColor`              | The border around the panel.                   |

### Best practices

- Keep headers short. Show one or two facts that users need while the panel is in the background.
- Give icons an `aria-label` when they carry meaning.
- Set `background-active`, so users can see which panel has the keyboard.

## Next steps

- [Stack panels as tabs](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/Tabs.md).
- See more in the [Layout examples](https://finos.github.io/vuu/ui-docs/Layout.md), under **Grid layout**.
