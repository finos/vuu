import {
  GridLayout,
  GridLayoutProvider,
  type GridLayoutDocument,
  type GridLayoutDocumentError,
} from "@heswell/grid-layout";
import {
  Tab,
  TabBar,
  TabList,
  TabPanel,
  Tabs,
  TabTrigger,
} from "@salt-ds/core";
import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import { IconButton } from "@vuu-ui/vuu-ui-controls";
import {
  type KeyboardEvent,
  type ReactNode,
  type SyntheticEvent,
  useCallback,
  useRef,
  useState,
} from "react";
import {
  WorkspacePersistentStateProvider,
  WorkspacePersistentStateStore,
} from "./WorkspacePersistentState";
import {
  EMPTY_WORKSPACE_GRID,
  RegisterWorkspaceGridCommands,
} from "./WorkspaceGridCommands";
import { emptyWorkspaceSnapshot, useWorkspace } from "./WorkspaceProvider";
import { WorkspaceStartPanel } from "./WorkspaceStartPanel";
import { WorkspaceTabMenu } from "./WorkspaceTabMenu";

import workspaceHostCss from "./WorkspaceHost.css";
import { WORKSPACE_SNAPSHOT_VERSION } from "./workspace-schemas";

const WorkspaceGrid = ({
  controller,
  maximizable,
  startContent,
}: {
  readonly controller: NonNullable<
    ReturnType<typeof useWorkspace>["activeWorkspace"]
  >;
  readonly maximizable: boolean;
  readonly startContent: ReactNode;
}) => {
  const [isEmpty, setIsEmpty] = useState(
    controller.snapshot.layout.components.length === 0,
  );
  const handleDocumentError = useCallback((error: GridLayoutDocumentError) => {
    throw new Error(
      `Invalid workspace document at ${error.path}: ${error.message}`,
    );
  }, []);
  const handleDocumentChange = useCallback(
    (
      document: GridLayoutDocument,
      change: Parameters<typeof controller.handleDocumentChange>[1],
    ) => {
      setIsEmpty(document.components.length === 0);
      controller.handleDocumentChange(document, change);
    },
    [controller],
  );
  return (
    <TabPanel
      className="vuuWorkspaceHost-workspace"
      data-workspace-instance-id={controller.instanceId}
      id={controller.instanceId}
      value={controller.instanceId}
    >
      <WorkspacePersistentStateProvider store={controller.persistentState}>
        <GridLayoutProvider
          componentRenderers={controller.renderers}
          document={controller.snapshot.layout}
          documentController={controller.documentController}
          onDocumentChange={handleDocumentChange}
          onDocumentError={handleDocumentError}
          options={gridLayoutOptions}
          settingsCodecs={controller.settingsCodecs}
        >
          <RegisterWorkspaceGridCommands registryKey={controller.instanceId} />
          <GridLayout
            id={controller.snapshot.layout.layout.id}
            maximizable={maximizable}
            placeholderContent={isEmpty ? startContent : undefined}
          />
        </GridLayoutProvider>
      </WorkspacePersistentStateProvider>
    </TabPanel>
  );
};

/** Panels dropped into a workspace have a header: title, Close, Maximize. */
const gridLayoutOptions = { newChildItem: { header: true } };

const EmptyWorkspaceDropTarget = ({
  startContent,
}: {
  readonly startContent: ReactNode;
}) => {
  const { componentRenderers, createWorkspace, settingsCodecs } =
    useWorkspace();
  const creating = useRef(false);
  const [creationPending, setCreationPending] = useState(false);
  const [generation, setGeneration] = useState(0);
  const [persistentState, setPersistentState] = useState(
    () => new WorkspacePersistentStateStore(),
  );
  const handleDocumentError = useCallback((error: GridLayoutDocumentError) => {
    throw new Error(
      `Invalid empty workspace document at ${error.path}: ${error.message}`,
    );
  }, []);
  const handleDocumentChange = useCallback(
    (document: GridLayoutDocument) => {
      if (creating.current || document.components.length === 0) {
        return;
      }
      creating.current = true;
      setCreationPending(true);
      void createWorkspace(undefined, {
        componentState: persistentState.getSnapshot(),
        layout: document,
        version: WORKSPACE_SNAPSHOT_VERSION,
      }).catch(() => {
        creating.current = false;
        setCreationPending(false);
        setPersistentState(new WorkspacePersistentStateStore());
        setGeneration((current) => current + 1);
      });
    },
    [createWorkspace, persistentState],
  );

  if (!componentRenderers || !settingsCodecs) {
    return (
      <div className="vuuWorkspaceHost-state" role="alert">
        Workspace component registries are not configured.
      </div>
    );
  }

  if (creationPending) {
    return (
      <div className="vuuWorkspaceHost-empty">
        <div className="vuuWorkspaceHost-state" role="status">
          Creating workspace…
        </div>
      </div>
    );
  }

  return (
    <div className="vuuWorkspaceHost-empty">
      <WorkspacePersistentStateProvider store={persistentState}>
        <GridLayoutProvider
          componentRenderers={componentRenderers}
          key={generation}
          onDocumentChange={handleDocumentChange}
          onDocumentError={handleDocumentError}
          options={gridLayoutOptions}
          settingsCodecs={settingsCodecs}
        >
          <RegisterWorkspaceGridCommands registryKey={EMPTY_WORKSPACE_GRID} />
          <GridLayout
            className="vuuWorkspaceHost-emptyGrid"
            colsAndRows={{ cols: ["1fr"], rows: ["1fr"] }}
            id={emptyWorkspaceSnapshot.layout.layout.id}
            placeholderContent={startContent}
          />
        </GridLayoutProvider>
      </WorkspacePersistentStateProvider>
    </div>
  );
};

export interface WorkspaceHostProps {
  /**
   * Whether panel headers in each workspace offer Maximize / Restore, see
   * GridLayout `maximizable`. Default: false.
   */
  readonly maximizable?: boolean;
  /**
   * Shown in an empty workspace, which is also where a dragged panel can be
   * dropped. Default: a prompt to add a table.
   */
  readonly startContent?: ReactNode;
  /** Rendered at the end of the tab bar, e.g. a Save layout button. */
  readonly tabBarActions?: ReactNode;
}

export const WorkspaceHost = ({
  maximizable = false,
  startContent = <WorkspaceStartPanel />,
  tabBarActions,
}: WorkspaceHostProps = {}) => {
  const targetWindow = useWindow();
  useComponentCssInjection({
    testId: "vuu-workspace-host",
    css: workspaceHostCss,
    window: targetWindow,
  });
  const {
    activeWorkspaceInstanceId,
    closeWorkspace,
    controllers,
    createWorkspace,
    error,
    renameNamedWorkspace,
    renameWorkspace,
    selectWorkspace,
    status,
    workspaces,
  } = useWorkspace();
  // A tab of a named workspace renames the workspace, so its name is the
  // same wherever it is listed. Other tabs, e.g. of a system workspace,
  // rename only the tab.
  const isNamed = (id: string | undefined): id is string =>
    workspaces.some(
      (workspace) => workspace.id === id && workspace.kind === "named",
    );
  const handleChange = useCallback(
    (_: SyntheticEvent | null, instanceId: string) => {
      void selectWorkspace(instanceId);
    },
    [selectWorkspace],
  );
  const handleAddTab = useCallback(() => {
    void createWorkspace().catch(() => undefined);
  }, [createWorkspace]);
  const handleTriggerKeyDown = useCallback(
    (evt: KeyboardEvent<HTMLButtonElement>, instanceId: string) => {
      if (evt.key === "Delete" || evt.key === "Backspace") {
        evt.preventDefault();
        void closeWorkspace(instanceId);
      }
    },
    [closeWorkspace],
  );

  if (status === "loading") {
    return (
      <div className="vuuWorkspaceHost-state" role="status">
        Loading workspaces…
      </div>
    );
  }
  if (status === "error") {
    return (
      <div className="vuuWorkspaceHost-state" role="alert">
        {error?.message ?? "Unable to load workspaces"}
      </div>
    );
  }
  return (
    <Tabs
      className="vuuWorkspaceHost vuu-workspace-tabs"
      onChange={handleChange}
      value={activeWorkspaceInstanceId ?? ""}
    >
      <TabBar className="vuuWorkspaceHost-tabBar">
        <TabList aria-label="Workspace Tabs" appearance="transparent">
          {controllers.map(({ definitionId, instanceId, name }) => (
            <Tab
              className="vuuWorkspaceHost-tab"
              data-workspace-instance-id={instanceId}
              key={instanceId}
              value={instanceId}
            >
              <TabTrigger
                onKeyDown={(evt) => handleTriggerKeyDown(evt, instanceId)}
              >
                {name}
              </TabTrigger>
              <WorkspaceTabMenu
                label={name}
                onClose={() => void closeWorkspace(instanceId)}
                onRename={(title) =>
                  void (
                    isNamed(definitionId)
                      ? renameNamedWorkspace(definitionId, title)
                      : renameWorkspace(instanceId, title)
                  ).catch(() => undefined)
                }
              />
            </Tab>
          ))}
        </TabList>
        <IconButton
          appearance="transparent"
          aria-label="Create Tab"
          className="vuuWorkspaceHost-addTab"
          icon="add"
          onClick={handleAddTab}
          sentiment="neutral"
        />
        {tabBarActions ? (
          <div className="vuuWorkspaceHost-tabBarActions">{tabBarActions}</div>
        ) : null}
      </TabBar>
      <div className="vuuWorkspaceHost-content">
        {status === "empty" ? (
          <EmptyWorkspaceDropTarget startContent={startContent} />
        ) : (
          controllers.map((controller) => (
            <WorkspaceGrid
              controller={controller}
              key={controller.instanceId}
              maximizable={maximizable}
              startContent={startContent}
            />
          ))
        )}
      </div>
    </Tabs>
  );
};
