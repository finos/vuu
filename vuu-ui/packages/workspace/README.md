# @vuu-ui/workspace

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
} from "@vuu-ui/workspace";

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
