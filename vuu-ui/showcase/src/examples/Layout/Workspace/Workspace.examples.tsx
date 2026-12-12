import { NotificationsProvider } from "@vuu-ui/vuu-notifications";
import {
  PersistenceProvider,
  Shell,
  StaticPersistenceManager,
  getStackWorkspaceJSON,
} from "@vuu-ui/vuu-shell";
import type { TypedComponentTemplate } from "@vuu-ui/grid-layout";
import {
  MemoryWorkspacePersistenceService,
  WorkspaceDragSourceScope,
  WorkspaceHost,
  WorkspaceProvider,
  createWorkspaceComponentRegistries,
  emptyWorkspaceSnapshot,
  jsonValueWorkspaceComponentCodec,
  useWorkspace,
  useWorkspaceDragSource,
} from "@vuu-ui/workspace";
import { IconButton } from "@vuu-ui/vuu-ui-controls";
import { Button, FlexLayout, StackLayout } from "@salt-ds/core";
import { useMemo, useState } from "react";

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

const noteRegistries = createWorkspaceComponentRegistries([
  {
    codec: jsonValueWorkspaceComponentCodec,
    render: (settings) => (
      <div data-testid="note" style={{ padding: 8 }}>
        {String(settings)}
      </div>
    ),
    type: "note",
  },
]);

const noteTemplate: TypedComponentTemplate = {
  component: { settings: "A note", type: "note", version: 1 },
  label: "Note",
};

const NotePaletteItem = () => {
  const dragSource = useWorkspaceDragSource(noteTemplate);
  return (
    <div {...dragSource} data-testid="note-palette-item" style={{ padding: 8 }}>
      {noteTemplate.label}
    </div>
  );
};

/**
 * A palette outside the workspace: drag Note into the workspace to add a
 * note panel.
 */
export const WorkspaceDragSource = () => {
  const persistenceService = useMemo(
    () => new MemoryWorkspacePersistenceService(),
    [],
  );
  return (
    <NotificationsProvider>
      <WorkspaceProvider
        componentRenderers={noteRegistries.renderers}
        defaultWorkspace={emptyWorkspaceSnapshot}
        persistenceService={persistenceService}
        settingsCodecs={noteRegistries.settingsCodecs}
        userId={persistenceService.scope.userId}
      >
        <div style={{ display: "flex", gap: 8, height: 400, width: 800 }}>
          <WorkspaceDragSourceScope>
            <div style={{ width: 120 }}>
              <NotePaletteItem />
            </div>
          </WorkspaceDragSourceScope>
          <div style={{ flex: 1 }}>
            <WorkspaceHost />
          </div>
        </div>
      </WorkspaceProvider>
    </NotificationsProvider>
  );
};

const AddNoteButton = ({
  label,
  onAdded,
}: {
  label: string;
  onAdded: () => void;
}) => {
  const { addToActiveWorkspace } = useWorkspace();
  return (
    <Button
      onClick={() => {
        addToActiveWorkspace({
          component: { settings: `From ${label}`, type: "note", version: 1 },
          label,
        });
        onAdded();
      }}
    >
      Add {label} note to workspace
    </Button>
  );
};

const views = [
  { icon: "user", label: "Home" },
  { icon: "eye", label: "Preview" },
  { icon: "tabs", label: "Workspace" },
] as const;

type ViewName = (typeof views)[number]["label"];

/**
 * Icon buttons down the left switch between two pages and the workspace. The
 * button on each page adds a note to the workspace, then shows it. The
 * workspace stays mounted while hidden, as addToActiveWorkspace needs it.
 */
export const WorkspaceWithLeftNavigation = () => {
  const persistenceService = useMemo(
    () => new MemoryWorkspacePersistenceService(),
    [],
  );
  const [view, setView] = useState<ViewName>("Home");
  return (
    <NotificationsProvider>
      <WorkspaceProvider
        componentRenderers={noteRegistries.renderers}
        defaultWorkspace={emptyWorkspaceSnapshot}
        persistenceService={persistenceService}
        settingsCodecs={noteRegistries.settingsCodecs}
        userId={persistenceService.scope.userId}
      >
        <FlexLayout gap={1} style={{ height: 500, width: 800 }}>
          <StackLayout gap={1} style={{ padding: 8 }}>
            {views.map(({ icon, label }) => (
              <IconButton
                aria-label={label}
                aria-pressed={view === label}
                appearance={view === label ? "solid" : "transparent"}
                icon={icon}
                key={label}
                onClick={() => setView(label)}
                sentiment="neutral"
              />
            ))}
          </StackLayout>
          {view !== "Workspace" ? (
            <FlexLayout align="center" justify="center" style={{ flex: 1 }}>
              <AddNoteButton
                key={view}
                label={view}
                onAdded={() => setView("Workspace")}
              />
            </FlexLayout>
          ) : null}
          <div
            style={{
              display: view === "Workspace" ? undefined : "none",
              flex: 1,
            }}
          >
            <WorkspaceHost />
          </div>
        </FlexLayout>
      </WorkspaceProvider>
    </NotificationsProvider>
  );
};
