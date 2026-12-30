# Drag and drop

Users can rearrange a layout by dragging, and add new panels to it.

## Moving a panel

Drag a panel by its header and drop it on another:

```tsx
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
```

A panel needs `header` to be dragged, and `data-drop-target` to be dropped on. A highlight shows where the panel will go:

| Drop on                            | Result                                               |
| ---------------------------------- | ---------------------------------------------------- |
| One side of a panel                | The space is split, and the panel takes that half.   |
| The centre of a panel              | The two panels swap places.                          |
| The header of a panel              | The two are stacked, as [tabs](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/Tabs.md).       |
| An empty space                     | The panel fills it.                                  |
| The outer edge of the layout       | The panel is docked. This needs `dockable`.          |

Press Escape while dragging to cancel.

A panel can be split only in the directions it can be [resized](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/LayoutBasics.md#resizing): left and right need `"h"`, top and bottom need `"v"`.

### Docking

With `dockable` on the `GridLayout`, a panel dropped at the outer edge takes the whole of that side. In the example, drop News on the far right to give it a column of its own, the full height of the layout.

A tab can't be docked directly. Drag it out of its stack first.

## Adding a new panel

To let users add panels, describe the new panel with a **template**. Drag Price into the layout, or press the button:

```tsx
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
```

A template gives the type of component to create and its first settings:

```tsx
export const priceTemplate: TypedComponentTemplate = {
  label: "Price",
  component: { type: "price", version: 1, settings: { ric: "VOD.L" } },
};
```

`componentRenderers` and `settingsCodecs` say how to turn a type into a component. They are the same two objects that [saving a layout](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/SavingLayouts.md#describe-the-components) uses, and that page shows how to create them.

- `useWorkspaceDragSource`, from `@vuu-ui/core/workspace`, returns the props that make an element draggable. It works with any `GridLayout`, not only in a workspace.
- Put `WorkspaceDragSourceScope` around drag sources that are outside the grid.
- `options={{ newChildItem: { header: true } }}` gives new panels a header. Without it, users can't move or close them.

A template dropped on the centre of a panel replaces it.

## Without dragging

Not everyone can drag, so offer another way too. `useGridLayoutCommands` returns functions that act on a layout, given its `id`. Call it anywhere below the same `GridLayoutProvider`.

`insertTemplate` adds a panel in one of three ways:

| Placement                                | Result                                                   |
| ---------------------------------------- | -------------------------------------------------------- |
| `{ kind: "split", position, targetId }`  | Splits the target. `position` is a side, such as `"east"`. |
| `{ kind: "stack", targetId }`            | Adds a tab to the target, and selects it.                |
| `{ kind: "replace", targetId }`          | Replaces the target, or fills an empty space.            |

`getContentItemIds` and `getPlaceholderIds` return the panels and empty spaces to choose from. `insertTemplate` throws an error if the panel can't go there.

The commands are `undefined` until the `GridLayout` has mounted.

### Best practices

- Put `data-drop-target` on every panel that users can move. If one is left out, they can't drop beside it.
- Give every palette item a button or a menu item that does the same thing.
- Add [undo](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/UndoAndRedo.md). Drops often land in the wrong place.

## Next steps

- [Stack panels as tabs](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/Tabs.md).
- See more in the [Layout examples](https://finos.github.io/vuu/ui-docs/Layout.md), under **Grid layout**.
