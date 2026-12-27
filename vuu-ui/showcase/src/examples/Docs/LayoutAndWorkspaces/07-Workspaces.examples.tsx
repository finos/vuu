import { Button } from "@salt-ds/core";
import { NotificationsProvider } from "@vuu-ui/vuu-notifications";
import {
  emptyWorkspaceSnapshot,
  MemoryWorkspacePersistenceService,
  useWorkspace,
  useWorkspaceDragSource,
  WorkspaceDragSourceScope,
  WorkspaceHost,
  WorkspaceProvider,
} from "@vuu-ui/core/workspace";
import { useMemo } from "react";
import { priceTemplate, renderers, settingsCodecs } from "./panels";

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
