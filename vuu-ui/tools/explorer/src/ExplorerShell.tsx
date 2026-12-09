import { Button } from "@salt-ds/core";
import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import {
  ApplicationStateProvider,
  LocalStoragePersistenceBackend,
  createPortalPersistenceService,
} from "@vuu-ui/core";
import { NotificationsProvider } from "@vuu-ui/vuu-notifications";
import {
  LocalWorkspacePersistenceService,
  WorkspaceHost,
  WorkspaceProvider,
  createWorkspaceComponentRegistries,
  emptyWorkspaceSnapshot,
} from "@vuu-ui/workspace";
import { Suspense, useMemo, useState } from "react";
import { ConnectionStatusPill } from "./ConnectionStatusPill";
import { ExplorerContextPanel } from "./ExplorerContextPanel";
import { ExplorerNav } from "./ExplorerNav";
import { ExplorerStart } from "./ExplorerStart";
import { type ColourMode, ExplorerUserMenu } from "./ExplorerUserMenu";
import { SaveLayoutDialog } from "./SaveLayoutDialog";
import { vuuTablePanelRegistration } from "./VuuTablePanel";
import { useSyncLayoutOutlines } from "./layouts";

import explorerCss from "./explorer.css";

const APPLICATION_ID = "vuu-explorer";
const APPLICATION_VERSION = 1;

const registries = createWorkspaceComponentRegistries([
  vuuTablePanelRegistration,
]);

const LayoutOutlineSync = () => {
  useSyncLayoutOutlines();
  return null;
};

export interface ExplorerShellProps {
  /**
   * The colour mode chosen. With onColourModeChange, the user menu offers
   * Light, Dark and System.
   */
  colourMode?: ColourMode;
  onColourModeChange?: (mode: ColourMode) => void;
  /** Adds Log out to the user menu. */
  onLogout?: () => void;
  username: string;
  /**
   * The Vuu server's websocket url. With it, the side panel shows the state
   * of the connection.
   */
  websocketUrl?: string;
}

/**
 * The Explorer application: tables and saved layouts in a side panel,
 * workspaces of table panels. Tables and data come from the enclosing data
 * provider. Workspaces and saved filters are kept in the browser, per user.
 */
export const ExplorerShell = ({
  colourMode,
  onColourModeChange,
  onLogout,
  username,
  websocketUrl,
}: ExplorerShellProps) => {
  const targetWindow = useWindow();
  useComponentCssInjection({
    css: explorerCss,
    testId: "vuu-explorer",
    window: targetWindow,
  });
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

  const userMenuProps = {
    colourMode,
    onColourModeChange,
    onLogout,
    username,
  };

  return (
    <ApplicationStateProvider store={applicationState}>
      <NotificationsProvider>
        <WorkspaceProvider
          componentRenderers={registries.renderers}
          defaultWorkspace={emptyWorkspaceSnapshot}
          persistenceService={workspacePersistence}
          settingsCodecs={registries.settingsCodecs}
          userId={username}
        >
          <LayoutOutlineSync />
          <div className="vuuExplorer">
            <ExplorerContextPanel>
              <ExplorerNav
                footer={
                  <>
                    {websocketUrl ? (
                      <ConnectionStatusPill url={websocketUrl} />
                    ) : null}
                    <ExplorerUserMenu {...userMenuProps} />
                  </>
                }
                railFooter={
                  <>
                    {websocketUrl ? (
                      <ConnectionStatusPill compact url={websocketUrl} />
                    ) : null}
                    <ExplorerUserMenu {...userMenuProps} compact />
                  </>
                }
              />
              <main className="vuuExplorer-main">
                <Suspense fallback={null}>
                  <WorkspaceHost
                    startContent={<ExplorerStart />}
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
            </ExplorerContextPanel>
          </div>
        </WorkspaceProvider>
      </NotificationsProvider>
    </ApplicationStateProvider>
  );
};
