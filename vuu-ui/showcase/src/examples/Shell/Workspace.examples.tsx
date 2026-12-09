import { NotificationsProvider } from "@vuu-ui/vuu-notifications";
import {
  PersistenceProvider,
  Shell,
  StaticPersistenceManager,
  getStackWorkspaceJSON,
} from "@vuu-ui/vuu-shell";
import {
  MemoryWorkspacePersistenceService,
  WorkspaceHost,
  WorkspaceProvider,
  createWorkspaceComponentRegistries,
  emptyWorkspaceSnapshot,
} from "@vuu-ui/workspace";
import { useMemo } from "react";

const user = { username: "why-the-lucky-stiff", token: "test-token" };

export const DefaultLayoutNoStoredState = () => {
  const demoPersistenceManager = useMemo(
    () => new StaticPersistenceManager({}),
    [],
  );
  return (
    <PersistenceProvider persistenceManager={demoPersistenceManager}>
      <Shell user={user}></Shell>
    </PersistenceProvider>
  );
};

export const DefaultLayoutNoStoredStateLoadDelay = () => {
  const demoPersistenceManager = useMemo(
    () => new StaticPersistenceManager({ applicationLoadDelay: 5000 }),
    [],
  );
  return (
    <PersistenceProvider persistenceManager={demoPersistenceManager}>
      <Shell user={user}></Shell>
    </PersistenceProvider>
  );
};

export const CustomDefaultLayoutNoStoredState = () => {
  const demoPersistenceManager = useMemo(
    () => new StaticPersistenceManager({}),
    [],
  );
  const layoutJSON = useMemo(
    () => ({
      type: "div",
      props: {
        style: { backgroundColor: "yellow", height: "100%" },
      },
    }),
    [],
  );
  return (
    <PersistenceProvider persistenceManager={demoPersistenceManager}>
      <Shell workspaceProps={{ layoutJSON }} user={user}></Shell>
    </PersistenceProvider>
  );
};

export const DefaultLayoutStoredState = () => {
  const demoPersistenceManager = useMemo(
    () =>
      new StaticPersistenceManager({
        applicationJSON: {
          workspaceJSON: {
            ...getStackWorkspaceJSON(),
            children: [
              {
                type: "div",
                props: {
                  title: "Blue",
                  style: { backgroundColor: "blue", height: "100%" },
                },
              },
              {
                type: "div",
                props: {
                  title: "Red",
                  style: { backgroundColor: "red", height: "100%" },
                },
              },
            ],
          },
        },
      }),
    [],
  );
  return (
    <PersistenceProvider persistenceManager={demoPersistenceManager}>
      <Shell user={user}></Shell>
    </PersistenceProvider>
  );
};

export const CustomLayoutStoredState = () => {
  const layoutJSON = useMemo(
    () => ({
      type: "div",
      props: {
        style: { backgroundColor: "yellow", height: "100%" },
      },
    }),
    [],
  );

  const demoPersistenceManager = useMemo(
    () =>
      new StaticPersistenceManager({
        applicationJSON: {
          workspaceJSON: {
            ...getStackWorkspaceJSON(),
            props: {
              ...getStackWorkspaceJSON().props,
              active: 1,
            },
            children: [
              {
                type: "div",
                props: {
                  title: "Red",
                  style: { backgroundColor: "red", height: "100%" },
                },
              },
              {
                type: "div",
                props: {
                  title: "Blue",
                  style: { backgroundColor: "blue", height: "100%" },
                },
              },
            ],
          },
        },
      }),
    [],
  );
  return (
    <PersistenceProvider persistenceManager={demoPersistenceManager}>
      <Shell workspaceProps={{ layoutJSON }} user={user}></Shell>
    </PersistenceProvider>
  );
};

const workspaceRegistries = createWorkspaceComponentRegistries([]);

/**
 * The workspace tabs on their own, saved in memory. Create Tab adds a
 * workspace; each tab's menu offers Rename and Close.
 */
export const WorkspaceTabs = () => {
  const persistenceService = useMemo(
    () => new MemoryWorkspacePersistenceService(),
    [],
  );
  return (
    <NotificationsProvider>
      <WorkspaceProvider
        componentRenderers={workspaceRegistries.renderers}
        defaultWorkspace={emptyWorkspaceSnapshot}
        persistenceService={persistenceService}
        settingsCodecs={workspaceRegistries.settingsCodecs}
        userId={persistenceService.scope.userId}
      >
        <div style={{ height: 400, padding: 8, width: 700 }}>
          <WorkspaceHost />
        </div>
      </WorkspaceProvider>
    </NotificationsProvider>
  );
};
