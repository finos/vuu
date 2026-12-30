# Tabs

Panels can share a space, with a tab for each. Users make a stack by dropping one panel on the header of another. You can also start with one.

Drag a tab to reorder it, or drag it out to make it a panel again. Press **+** to add one:

```tsx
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
```

## Creating a stack

Give each `GridLayoutItem` the same `stackId`. There are two ways to say where the stack goes:

- Add a `GridLayoutStackedItem` with that `id` and a `gridArea`, as above. Use this when you want its options.
- Leave it out, and give each item in the stack the same `gridArea`.

Each item still needs a `title`, which becomes its tab. The header isn't shown while a panel is stacked, but keep `header`: it returns when the tab is dragged out.

## Options

These props go on `GridLayoutStackedItem`:

| Prop              | Effect                                                                                  |
| ----------------- | --------------------------------------------------------------------------------------- |
| `showMenu`        | Adds a menu to each tab, with **Close** and **Rename**.                                 |
| `allowAddTab`     | Adds a **+** button. The user is asked for a name, then the tab is created.             |
| `getNewComponent` | Returns the [template](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/DragAndDrop.md#adding-a-new-panel) for the new tab. `allowAddTab` needs it. |
| `maximizable`     | Whether the stack can be maximised. The default is the `GridLayout`'s setting.          |

Without `showMenu`, users can't close a tab. They have to drag it out first.

## How stacks behave

- Only the selected tab's component is shown. The others are unmounted, and lose any state they hold in React. When a tab is selected again, its component starts from its [saved settings](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/SavingLayouts.md#saving-a-components-own-settings). In a workspace, it can also keep [persistent state](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/SavingWorkspaces.md#saving-a-components-state).
- A stack has at least two tabs. When one is left, it becomes an ordinary panel again.
- A stack that a user makes by dragging has none of the options above.
- The selected tab is saved with the layout. Selecting a tab can't be undone with [undo](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/UndoAndRedo.md).

A component can add to its own tab, for example to show an unread count. See [Adding to the header](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/PanelHeaders.md#adding-to-the-header).

## Next steps

- [Save the layout](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/SavingLayouts.md), with its tabs.
- For tabs that each hold a whole layout, use [workspaces](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/Workspaces.md).
