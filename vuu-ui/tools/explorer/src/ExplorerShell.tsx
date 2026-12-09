import { Button, Text } from "@salt-ds/core";
import {
  ApplicationStateProvider,
  LocalStoragePersistenceBackend,
  createPortalPersistenceService,
} from "@vuu-ui/core";
import { VuuDataSourceProvider } from "@vuu-ui/vuu-data-react";
import { NotificationsProvider } from "@vuu-ui/vuu-notifications";
import {
  LocalWorkspacePersistenceService,
  WorkspaceHost,
  WorkspaceProvider,
  createWorkspaceComponentRegistries,
  emptyWorkspaceSnapshot,
} from "@vuu-ui/workspace";
import { Suspense, useMemo, useState } from "react";
import { ExplorerNav } from "./ExplorerNav";
import { SaveLayoutDialog } from "./SaveLayoutDialog";
import { vuuTablePanelRegistration } from "./VuuTablePanel";

const APPLICATION_ID = "vuu-explorer";
const APPLICATION_VERSION = 1;

const registries = createWorkspaceComponentRegistries([
  vuuTablePanelRegistration,
]);

export interface ExplorerShellProps {
  onLogout: () => void;
  username: string;
}

/**
 * Workspaces and saved filters are kept in the browser, per user.
 */
export const ExplorerShell = ({ onLogout, username }: ExplorerShellProps) => {
  const [saveLayoutOpen, setSaveLayoutOpen] = useState(false);
  const workspacePersistence = useMemo(
    () =>
      new LocalWorkspacePersistenceService({
        applicationId: APPLICATION_ID,
        applicationNamespace: APPLICATION_ID,
        userId: username,
      }),
    [username],
  );
  const applicationState = useMemo(
    () =>
      createPortalPersistenceService({
        backend: new LocalStoragePersistenceBackend({
          portalId: APPLICATION_ID,
        }),
        user: username,
      }).getStore(APPLICATION_ID, APPLICATION_VERSION),
    [username],
  );

  return (
    <VuuDataSourceProvider>
      <ApplicationStateProvider store={applicationState}>
        <NotificationsProvider>
          <WorkspaceProvider
            componentRenderers={registries.renderers}
            defaultWorkspace={emptyWorkspaceSnapshot}
            persistenceService={workspacePersistence}
            settingsCodecs={registries.settingsCodecs}
            userId={username}
          >
            <div className="vuuExplorer">
              <header className="vuuExplorer-header">
                <Text styleAs="h3">Vuu Explorer</Text>
                <span className="vuuExplorer-user">
                  <Text>{username}</Text>
                  <Button appearance="transparent" onClick={onLogout}>
                    Log out
                  </Button>
                </span>
              </header>
              <ExplorerNav />
              <main className="vuuExplorer-main">
                <Suspense fallback={null}>
                  <WorkspaceHost
                    tabBarActions={
                      <Button
                        appearance="bordered"
                        onClick={() => setSaveLayoutOpen(true)}
                        sentiment="neutral"
                      >
                        Save layout
                      </Button>
                    }
                  />
                </Suspense>
              </main>
              <SaveLayoutDialog
                onClose={() => setSaveLayoutOpen(false)}
                open={saveLayoutOpen}
              />
            </div>
          </WorkspaceProvider>
        </NotificationsProvider>
      </ApplicationStateProvider>
    </VuuDataSourceProvider>
  );
};
