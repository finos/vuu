# Layout and workspaces

Build a screen from panels that users can resize, move, stack as tabs, and save.

There are two packages. Choose by how much you need:

| You want                                                      | Use                                              |
| ------------------------------------------------------------- | ------------------------------------------------ |
| A few panels that never move                                  | Salt layout components, such as `BorderLayout`   |
| Panels that users can resize, drag, dock, stack or maximise   | `GridLayout`, from `@vuu-ui/grid-layout`         |
| Several of those screens, in tabs, saved for each user        | `WorkspaceHost`, from `@vuu-ui/core/workspace`        |

A workspace is a `GridLayout` with saving added, so the GridLayout chapters apply to workspaces too.

## GridLayout

- [Layout basics](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/LayoutBasics.md): columns, rows, items and resizing.
- [Drag and drop](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/DragAndDrop.md): moving panels, docking them, and adding new ones.
- [Panel headers](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/PanelHeaders.md): adding to a header, and maximising.
- [Tabs](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/Tabs.md): stacking panels in one place.
- [Undo and redo](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/UndoAndRedo.md): reversing changes to a layout.
- [Saving layouts](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/SavingLayouts.md): the layout document, component settings and errors.

## Workspaces

- [Workspaces](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/Workspaces.md): tabs of layouts, and opening components in them.
- [Saving workspaces](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/SavingWorkspaces.md): where they are saved, named and system workspaces, and component state.

## Context panel

- [Context panel](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/ContextPanel.md): a drawer for details and settings, shared by the app or given to a module.

See the [Layout examples](https://finos.github.io/vuu/ui-docs/Layout.md) for many more arrangements.
