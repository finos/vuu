# @vuu-ui/core

<!-- vuu-docs:start -->
<!-- Written by npm run showcase:readmes, from the Package map and API index pages of the Vuu UI docs. Edit those pages, not this section. -->

The data context (`DataProvider`, `useData`), authentication, saved state (`usePersistedState`), and the [context panel](https://github.com/finos/vuu/blob/main/vuu-ui/showcase/src/examples/Docs/LayoutAndWorkspaces/09-ContextPanel.mdx) (`ShellContextPanel`, `ModuleContextPanel`, `useContextPanel`).

```bash
npm install @vuu-ui/core
```

**Main exports:** `DataProvider`, `useData`, `VuuDataSourceProvider`, `usePersistedState`, `ShellContextPanel`, `useContextPanel`

**Documented in:** [Your first table](https://github.com/finos/vuu/blob/main/vuu-ui/showcase/src/examples/Docs/00-GettingStarted/03-FirstTable.mdx), [Providing data](https://github.com/finos/vuu/blob/main/vuu-ui/showcase/src/examples/Docs/02-DataSources/04-ProvidingData.mdx), [Context panel](https://github.com/finos/vuu/blob/main/vuu-ui/showcase/src/examples/Docs/LayoutAndWorkspaces/09-ContextPanel.mdx), [Column settings](https://github.com/finos/vuu/blob/main/vuu-ui/showcase/src/examples/Docs/Table/13-ColumnSettings.mdx)

Vuu UI components are built on [Salt](https://www.saltdesignsystem.com/). The [Vuu UI guides](https://github.com/finos/vuu/blob/main/vuu-ui/showcase/src/examples/Docs/00-GettingStarted/Index.mdx) cover every package. The guides are also published as markdown for AI assistants, indexed by [llms.txt](https://finos.github.io/vuu/ui-docs/llms.txt), see [AI assistants](https://github.com/finos/vuu/blob/main/vuu-ui/showcase/src/examples/Docs/00-GettingStarted/07-AIAssistants.mdx).
<!-- vuu-docs:end -->

Core VUU authentication and data-context APIs are exported from
`@vuu-ui/core` and can be registered as a shared Module Federation dependency.

Portal host and remote-module APIs are exported separately from
`@vuu-ui/core/portal` so portal dependencies are not included in the shared
module.

See [the portal design](./docs/portal-design.md) for details.

See [workspace components](./docs/workspace-components.md) for the
`portal-module` and `vuu-table` workspace item types, the workspace palette
and `usePortalDragSource`.

## Data context

`DataProvider` supplies the data source class and the server API to Vuu
components. `useData` reads them.

```tsx
import { DataProvider, useData } from "@vuu-ui/core";
import { VuuDataSource, getServerAPI } from "@vuu-ui/vuu-data-remote";

const App = () => (
  <DataProvider VuuDataSource={VuuDataSource} getServerAPI={getServerAPI}>
    <MyTable />
  </DataProvider>
);

const MyTable = () => {
  const { VuuDataSource } = useData();
  // ...
};
```

`DataProvider`, `useData` and `DataContext` are also exported from
`@vuu-ui/vuu-utils`. They are the same context, so either import works with Vuu
components. In an application, import them from `@vuu-ui/core`.

## Saved state

`usePersistedState` returns a `load`/`save` pair for saving a component's
state as named JSON values, so it can be restored next time.

```tsx
import { usePersistedState } from "@vuu-ui/core";

const SORT_KEY = "table/sort";

const Orders = () => {
  const { load, save } = usePersistedState();
  const [sort, setSort] = useState(() => load<SortDef>(SORT_KEY) ?? NO_SORT);
  const handleSortChange = (nextSort: SortDef) => {
    setSort(nextSort);
    save(nextSort, SORT_KEY, { label: "Sort order", group: "Table" });
  };
  // ...
};
```

- `load` is synchronous. Until the store has loaded, `usePersistedState`
  suspends, so render the component inside a `Suspense` boundary.
- `save` is debounced and asynchronous, and never causes a render. The
  component owns its state; saving is an after-effect of changing it.
- Without an enclosing `ApplicationStateProvider`, `load` returns `undefined`
  and `save` does nothing.

An application supplies the store. A `PortalPersistenceService` keeps one
document per user, application and application version in a
`PersistenceBackend` (`LocalStoragePersistenceBackend` and
`InMemoryPersistenceBackend` are provided). `getStore` returns the store for
one application, and `ApplicationStateProvider` supplies it to the components
inside:

```tsx
const service = createPortalPersistenceService({
  backend: new LocalStoragePersistenceBackend(),
  user: "alice",
});
const store = service.getStore("my-app", 1);

const App = () => (
  <ApplicationStateProvider store={store}>
    <Suspense fallback={null}>
      <Orders />
    </Suspense>
  </ApplicationStateProvider>
);
```

## Workspaces

Workspaces built on `@vuu-ui/grid-layout`. A workspace is a grid layout of
components plus the saved state of each component. Workspaces are opened,
saved and restored through a `WorkspacePersistenceService`.

```tsx
import { NotificationsProvider } from "@vuu-ui/vuu-notifications";
import {
  LocalWorkspacePersistenceService,
  WorkspaceHost,
  WorkspaceProvider,
  createWorkspaceComponentRegistries,
  emptyWorkspaceSnapshot,
} from "@vuu-ui/core/workspace";

const registries = createWorkspaceComponentRegistries(myRegistrations);

const App = ({ persistenceService, userId }) => (
  <NotificationsProvider>
    <WorkspaceProvider
      componentRenderers={registries.renderers}
      defaultWorkspace={emptyWorkspaceSnapshot}
      persistenceService={persistenceService}
      settingsCodecs={registries.settingsCodecs}
      userId={userId}
    >
      <WorkspaceHost />
    </WorkspaceProvider>
  </NotificationsProvider>
);
```

- `WorkspaceProvider` loads the user's open workspaces and saved (named)
  workspaces, and saves changes. `useWorkspace` reads and changes them.
- `WorkspaceHost` shows the open workspaces as Salt tabs. Each tab has a menu
  with Rename and Close, and Create Tab adds an empty workspace.
- `useComponentPersistentState(componentInstanceId)` reads and writes the saved
  state of one component in a workspace. The state is saved with the workspace
  and removed when the component is removed.
- Persistence services: `LocalWorkspacePersistenceService` (localStorage),
  `RemoteWorkspacePersistenceService` (a REST service) and
  `MemoryWorkspacePersistenceService` (in memory, for examples and tests).

## Authentication

Two ways to get the token a Vuu server's websocket login needs:

- **Username and password.** `authenticateWithUsernamePassword(restUrl, username, password)` posts them to the server's auth endpoint and returns the Vuu token.
- **Identity provider (Keycloak).** `KeycloakAuthHandler` signs the user in through Keycloak (`authUrl`, `realm`, `clientId`). `exchangeVuuToken(identityToken, target)` then posts the Keycloak token to the Vuu server's auth endpoint as `Authorization: Bearer <token>` and returns a Vuu session. The server must validate that token and issue its own.

```ts
const authHandler = new KeycloakAuthHandler(authConfig);
const { user } = await authHandler.authenticate();
const { token } = await exchangeVuuToken(await authHandler.getIdentityToken(), {
  connectionId: "vuu",
  restUrl: authConfig.restUrl,
  websocketUrl: authConfig.websocketUrl,
});
await ConnectionManager.connect({ token, url: authConfig.websocketUrl });
```

`exchangeVuuToken` reports failures as `VuuTokenExchangeError`, with a `failure` of `authentication-rejected`, `authorization-denied`, `service-unavailable` or `exchange-failed`. `IdentityProviderUnavailableError` means Keycloak could not be reached.
