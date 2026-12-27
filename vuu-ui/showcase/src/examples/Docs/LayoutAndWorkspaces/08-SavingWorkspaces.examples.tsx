import { Button } from "@salt-ds/core";
import type { GridLayoutDocument } from "@vuu-ui/grid-layout";
import { NotificationsProvider } from "@vuu-ui/vuu-notifications";
import {
  MemoryWorkspacePersistenceService,
  type NamedWorkspaceDefinitionV1,
  useWorkspace,
  WorkspaceHost,
  WorkspaceProvider,
} from "@vuu-ui/core/workspace";
import { useMemo } from "react";
import { renderers, settingsCodecs } from "./panels";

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
