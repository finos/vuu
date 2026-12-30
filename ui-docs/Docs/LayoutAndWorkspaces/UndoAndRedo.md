# Undo and redo

Every `GridLayout` remembers the user's changes, so a panel closed by mistake can be brought back. Close, move or resize a panel, then undo it:

```tsx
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
```

The keyboard works without any code, when focus is in the layout:

| Keys                                    | Action |
| --------------------------------------- | ------ |
| Ctrl+Z, or Cmd+Z                        | Undo   |
| Ctrl+Shift+Z, Cmd+Shift+Z, or Ctrl+Y    | Redo   |

In a text field, these keys undo the user's typing instead.

For buttons, call `useGridLayoutHistory` in a component below a `GridLayoutProvider`. It returns `undo`, `redo`, `canUndo` and `canRedo`.

## What can be undone

| Can be undone                                   | Can't be undone                     |
| ----------------------------------------------- | ----------------------------------- |
| Closing, moving, docking and adding panels      | Selecting a tab                     |
| Stacking, reordering and renaming tabs          | Maximising                          |
| Resizing                                        | What happens inside a panel         |

- Several presses of an arrow key on the same line, in quick succession, count as one step.
- A panel that comes back is a new instance of the component. It has its latest [saved settings](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/SavingLayouts.md#saving-a-components-own-settings), but not its React state.
- The last 50 changes are kept. Set `historyLimit` on the `GridLayoutProvider` to change this.
- The history isn't saved. It starts empty when the page loads.

## Layouts inside layouts

All the layouts below one `GridLayoutProvider` share a history. Undo reverses the latest change, in whichever layout it was made. A provider inside another uses the outer one's history.

In a [workspace](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/Workspaces.md), each workspace tab has a history of its own.

## Next steps

- [Save the layout](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/SavingLayouts.md). An undo is saved like any other change.
