# Saving workspaces

Workspaces are saved as the user works, with no Save button. You choose where, with a **persistence service**.

## Choosing a service

| Service                             | Saves to                | Use it for                                      |
| ----------------------------------- | ----------------------- | ----------------------------------------------- |
| `LocalWorkspacePersistenceService`  | The browser's storage   | Apps used on one computer, and getting started. |
| `RemoteWorkspacePersistenceService` | A REST service you run  | Production, so workspaces follow the user.      |
| `MemoryWorkspacePersistenceService` | Memory only             | Examples and tests.                             |

The first two take a **scope**, which keeps apart the workspaces of different apps and users:

```tsx
const persistenceService = new LocalWorkspacePersistenceService({
  applicationNamespace: "my-company",
  applicationId: "trading",
  userId: user.id,
});
```

Create a new service when the user changes. `WorkspaceProvider` then closes the old user's workspaces and loads the new user's.

### A REST service

`RemoteWorkspacePersistenceService` also takes the address, and a function that supplies the request options. The function is called before each request, so a token is always current:

```tsx
const persistenceService = new RemoteWorkspacePersistenceService(scope, {
  baseUrl: "https://example.com/api/workspaces",
  requestInitProvider: async () => ({
    headers: { Authorization: `Bearer ${await getToken()}` },
  }),
});
```

Your server must provide these, below `{baseUrl}/{applicationNamespace}/{applicationId}/{userId}`:

| Path                       | Methods            | Holds                                       |
| -------------------------- | ------------------ | ------------------------------------------- |
| `/application-session`     | GET, PUT, DELETE   | Which workspaces are open, and app settings |
| `/snapshots`               | GET                | A list of all the snapshots                 |
| `/snapshots/{id}`          | GET, PUT, DELETE   | The current state of an open workspace      |
| `/named-workspaces`        | GET                | A list of names and dates, without layouts  |
| `/named-workspaces/{id}`   | GET, PUT, DELETE   | A saved workspace, with its layout          |

Store the JSON and return it as it was sent. Return 404 when there's nothing saved. The user's id is in the path and can be changed by anyone, so the server must check it against the token.

For any other kind of storage, write a class that implements `WorkspacePersistenceService`.

## Listing the workspaces

Open Market overview, change the code, and a Reset button appears. New workspace adds one that you can delete:

```tsx
const marketLayout: GridLayoutDocument = {
  kind: "grid-layout",
  version: 2,
  layout: {
    id: "market",
    columns: ["1fr"],
    rows: ["1fr"],
    items: [
      {
        id: "vodafone",
        title: "Vodafone",
        header: true,
        dropTarget: true,
        resizeable: "hv",
        column: { start: 1, span: 1 },
        row: { start: 1, span: 1 },
      },
    ],
    placeholderIds: [],
    stacks: [],
  },
  components: [
    { id: "vodafone", type: "price", version: 1, settings: { ric: "VOD.L" } },
  ],
};

const systemWorkspaces: NamedWorkspaceDefinitionV1[] = [
  {
    version: 1,
    id: "market-overview",
    name: "Market overview",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    snapshot: { version: 1, layout: marketLayout, componentState: {} },
  },
];

const WorkspaceList = () => {
  const {
    createWorkspace,
    deleteNamedWorkspace,
    resetToDefault,
    setActiveWorkspace,
    workspaces,
  } = useWorkspace();

  return (
    <div className="docs-workspace-list">
      {workspaces.map(({ id, isModified, kind, name }) => (
        <div className="docs-toolbar" key={id}>
          <Button onClick={() => setActiveWorkspace(id)}>{name}</Button>
          {kind === "named" ? (
            <Button
              appearance="transparent"
              onClick={() => deleteNamedWorkspace(id)}
            >
              Delete
            </Button>
          ) : null}
          {isModified ? (
            <Button appearance="transparent" onClick={() => resetToDefault(id)}>
              Reset
            </Button>
          ) : null}
        </div>
      ))}
      <Button onClick={() => createWorkspace()}>New workspace</Button>
    </div>
  );
};

export const WorkspaceLibrary = () => {
  const persistenceService = useMemo(
    () => new MemoryWorkspacePersistenceService(),
    [],
  );
  return (
    <NotificationsProvider>
      <WorkspaceProvider
        componentRenderers={renderers}
        persistenceService={persistenceService}
        settingsCodecs={settingsCodecs}
        systemWorkspaces={systemWorkspaces}
      >
        <div className="docs-workspace-library">
          <WorkspaceList />
          <WorkspaceHost startContent="Open a workspace" />
        </div>
      </WorkspaceProvider>
    </NotificationsProvider>
  );
};
```

Each entry in `workspaces` has a `kind`:

- **named**: the user made it. They can rename and delete it.
- **system**: you supplied it.

### System workspaces

Pass `systemWorkspaces` to give every user the same starting points. They are never changed. When a user edits one, they get a personal copy, and from then on the copy opens in its place. `isModified` is then `true`, and `resetToDefault(id)` throws the copy away.

If you release a new version of a system workspace, users with a personal copy don't see it until they reset.

The easiest way to write the layout for one is to arrange it in the app, then copy the JSON that was saved.

## Saving a component's state

A component in a workspace has two places to save:

|            | Settings                                                                 | Persistent state                          |
| ---------- | ------------------------------------------------------------------------ | ----------------------------------------- |
| Use it for | What makes the component what it is, such as which table it shows        | How the user left it, such as a filter    |
| Read it    | The `render` function receives it                                        | `useComponentPersistentState`             |
| Write it   | [`useGridComponentSettingsUpdater`](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/SavingLayouts.md#saving-a-components-own-settings) | `useComponentPersistentState` |
| Checked    | By its codec                                                             | By you                                    |

`useComponentPersistentState` takes the component's id, which the `render` function receives as its second argument:

```tsx
const Notes = ({ id }: { id: string }) => {
  const [state, setState] = useComponentPersistentState(id);
  return (
    <MultilineInput
      value={typeof state?.value === "string" ? state.value : ""}
      textAreaProps={{
        onChange: (e) =>
          setState({
            componentType: "notes",
            schemaVersion: 1,
            value: e.target.value,
          }),
      }}
    />
  );
};
```

Unlike settings, the component renders again when its state changes. The state is deleted when the panel is closed, and [undo](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/UndoAndRedo.md) doesn't bring it back.

This hook throws an error outside a workspace. For a component that is also used elsewhere, call `useOptionalWorkspacePersistentStateStore`, which returns `undefined` there.

## App settings

For a preference that belongs to the user and not to a workspace, such as the theme, use `setApplicationSetting(key, value)` and `getApplicationSetting(key)` from `useWorkspace`. The value can be any JSON.

`resetApplication` closes every workspace and clears these settings. Workspaces that the user saved are kept.

### Best practices

- Test with a workspace saved by the last release before you ship the next one. Add [migrations](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/SavingLayouts.md#when-settings-change) for anything that changed.
- Limit the size of what components save. The whole workspace is sent on each change.

## Next steps

- Read what is in a [layout document](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/SavingLayouts.md).
- See the [Workspace examples](https://finos.github.io/vuu/ui-docs/Layout.md), under **Workspace**.
