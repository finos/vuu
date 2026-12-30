# Workspaces

A workspace is a layout with a name that a user can keep. `@vuu-ui/core/workspace` shows the user's open workspaces as tabs, saves every change, and brings everything back the next time.

Drag Price into the workspace, or press the button. Then add a second workspace with **+**:

```tsx
const Palette = () => {
  const dragSource = useWorkspaceDragSource(priceTemplate);
  const { addToActiveWorkspace } = useWorkspace();
  return (
    <div className="docs-toolbar">
      <div {...dragSource} className="docs-palette-item">
        Price
      </div>
      <Button onClick={() => addToActiveWorkspace(priceTemplate)}>
        Add a price
      </Button>
    </div>
  );
};

export const WorkspaceApp = () => {
  const persistenceService = useMemo(
    () => new MemoryWorkspacePersistenceService(),
    [],
  );
  return (
    <NotificationsProvider>
      <WorkspaceProvider
        componentRenderers={renderers}
        defaultWorkspace={emptyWorkspaceSnapshot}
        persistenceService={persistenceService}
        settingsCodecs={settingsCodecs}
      >
        <WorkspaceDragSourceScope>
          <Palette />
        </WorkspaceDragSourceScope>
        <div className="docs-layout">
          <WorkspaceHost maximizable startContent="Drop a price here" />
        </div>
      </WorkspaceProvider>
    </NotificationsProvider>
  );
};
```

## The parts

- **WorkspaceProvider** loads and saves the workspaces. Put it near the top of your app.
- **WorkspaceHost** shows the tabs and the open workspace. Give the element around it a height.
- **NotificationsProvider**, from `@vuu-ui/vuu-notifications`, shows a message if loading or saving fails. `WorkspaceProvider` must be inside it.

`WorkspaceProvider` takes these props:

| Prop                  | Purpose                                                                                                  |
| --------------------- | -------------------------------------------------------------------------------------------------------- |
| `componentRenderers`, `settingsCodecs` | How to create the components. See [Describe the components](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/SavingLayouts.md#describe-the-components). |
| `persistenceService`  | Where to save. See [Saving workspaces](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/SavingWorkspaces.md).                                       |
| `userId`              | The signed-in user. If it doesn't match the user of the persistence service, nothing is loaded.          |
| `defaultWorkspace`    | The workspace that a new user starts with. Without it, they see the start screen.                        |
| `systemWorkspaces`    | Workspaces that you supply to everyone. See [System workspaces](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/SavingWorkspaces.md#system-workspaces). |

Create the registries, the service and the default workspace once, at module level or with `useMemo`. If one of them changes, all the workspaces are loaded again.

`WorkspaceHost` takes three optional props:

- **maximizable**: panels can be [maximised](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/PanelHeaders.md#maximise).
- **startContent**: what to show in an empty workspace.
- **tabBarActions**: your own buttons, at the end of the tab bar.

Panels in a workspace always have a header, and users can drag, stack and resize them.

## Opening a component

`addToActiveWorkspace(template)` opens a component in the workspace that is showing. It fills the first empty space, or goes to the right of the last panel. If no workspace is open, it starts a new one.

To let users choose the place, make something they can drag. Call `useWorkspaceDragSource` with the same template, and put `WorkspaceDragSourceScope` around it. Both must be below `WorkspaceProvider`. See [Adding a new panel](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/DragAndDrop.md#adding-a-new-panel) for templates.

## Working with workspaces

`useWorkspace` returns the list of workspaces and the functions that act on them:

| Member                               | What it does                                                             |
| ------------------------------------ | ------------------------------------------------------------------------ |
| `workspaces`                         | Every workspace the user has, open or not, with its `id` and `name`.     |
| `activeWorkspaceId`                  | The one that is showing.                                                 |
| `setActiveWorkspace(id)`             | Shows a workspace, and opens it if necessary.                            |
| `createWorkspace(name)`              | Creates one and shows it. Without a name, it is called Untitled.         |
| `saveActiveWorkspaceAs(name)`        | Saves a copy of the one that is showing. The copy isn't opened.          |
| `duplicateNamedWorkspace(id, name)`  | Copies a workspace and shows the copy.                                   |
| `renameNamedWorkspace(id, name)`     | Renames it, and its tab.                                                 |
| `deleteNamedWorkspace(id)`           | Closes and deletes it.                                                   |
| `status`                             | `"loading"`, `"ready"`, `"empty"` or `"error"`.                          |

These functions are asynchronous. Creating, renaming a tab and opening show a message if they fail. The others reject, so handle the error yourself.

Closing a tab doesn't delete the workspace. It stays in `workspaces`, so give users a list to open it from, as in [Saving workspaces](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/SavingWorkspaces.md).

### Best practices

- Offer a button as well as dragging, for users who can't drag.
- Replace the default `startContent`, which asks the user to drag a Vuu table.
- Give new users a useful `defaultWorkspace`, not an empty one.

## Next steps

- Choose [where workspaces are saved](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/SavingWorkspaces.md).
- See the [Workspace examples](https://finos.github.io/vuu/ui-docs/Layout.md), under **Workspace**.
