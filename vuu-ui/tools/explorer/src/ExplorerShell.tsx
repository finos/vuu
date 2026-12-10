import { Button } from "@salt-ds/core";
import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import {
  ApplicationStateProvider,
  LocalStoragePersistenceBackend,
  PortalPersistenceProvider,
  type SavedStateApplicationDescriptor,
  SavedStateProvider,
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
import { Suspense, useCallback, useMemo, useState } from "react";
import { ConnectionStatusPill } from "./ConnectionStatusPill";
import { ExplorerContextPanel } from "./ExplorerContextPanel";
import { ExplorerNav } from "./ExplorerNav";
import { ExplorerStart } from "./ExplorerStart";
import {
  type ColourMode,
  ExplorerUserMenu,
  type ExplorerUserMenuServer,
} from "./ExplorerUserMenu";
import { SaveLayoutDialog } from "./SaveLayoutDialog";
import { SavedStateWorkspaces } from "./SavedStateWorkspaces";
import { vuuTablePanelRegistration } from "./VuuTablePanel";
import { useSyncLayoutOutlines } from "./layouts";

import explorerCss from "./explorer.css";

const APPLICATION_ID = "vuu-explorer";
const APPLICATION_TITLE = "Vuu Explorer";
const APPLICATION_VERSION = 1;

const savedStateApplications: SavedStateApplicationDescriptor[] = [
  {
    clientIdentifier: APPLICATION_ID,
    id: APPLICATION_ID,
    title: APPLICATION_TITLE,
    version: APPLICATION_VERSION,
  },
];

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
  /**
   * Switches to another of `servers`, by its id. With it, the user menu
   * offers the servers to switch to.
   */
  onSwitchServer?: (serverId: string) => void;
  /** The id of the Vuu server signed in to, among `servers`. */
  serverId?: string;
  /** The Vuu server's name, beside the connection state. Default its host. */
  serverLabel?: string;
  /** The Vuu servers Explorer offers, for switching between them. */
  servers?: ExplorerUserMenuServer[];
  /**
   * Keeps workspaces and saved state apart for each Vuu server: a key for
   * the server, such as its websocket url. Without it, they're kept per
   * user only.
   */
  storageScope?: string;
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
 * provider. Workspaces and saved filters are kept in the browser, per user
 * and, with storageScope, per Vuu server.
 */
export const ExplorerShell = ({
  colourMode,
  onColourModeChange,
  onLogout,
  onSwitchServer,
  serverId,
  serverLabel,
  servers,
  storageScope,
  username,
  websocketUrl,
}: ExplorerShellProps) => {
  const storageNamespace = storageScope
    ? `${APPLICATION_ID}:${storageScope}`
    : APPLICATION_ID;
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
        applicationNamespace: storageNamespace,
        userId: username,
      }),
    [storageNamespace, username],
  );
  const persistence = useMemo(
    () =>
      createPortalPersistenceService({
        backend: new LocalStoragePersistenceBackend({
          portalId: storageNamespace,
        }),
        user: username,
      }),
    [storageNamespace, username],
  );
  const applicationState = useMemo(
    () =>
      persistence.getStore(APPLICATION_ID, APPLICATION_VERSION, {
        title: APPLICATION_TITLE,
      }),
    [persistence],
  );

  // Saved state is written in the background: write what's pending before
  // leaving this server, for another server or by logging out.
  const leaveAfterSaving = useCallback(
    async (leave: () => void) => {
      await persistence.flushAll().catch(() => undefined);
      leave();
    },
    [persistence],
  );

  const userMenuProps = {
    colourMode,
    onColourModeChange,
    onLogout: onLogout ? () => void leaveAfterSaving(onLogout) : undefined,
    onSwitchServer: onSwitchServer
      ? (id: string) => void leaveAfterSaving(() => onSwitchServer(id))
      : undefined,
    serverId,
    serverLabel,
    servers,
    serverUrl: websocketUrl,
    username,
  };

  return (
    <PortalPersistenceProvider service={persistence}>
      <ApplicationStateProvider store={applicationState}>
        <SavedStateProvider applications={savedStateApplications}>
          <NotificationsProvider>
            <WorkspaceProvider
              componentRenderers={registries.renderers}
              defaultWorkspace={emptyWorkspaceSnapshot}
              persistenceService={workspacePersistence}
              settingsCodecs={registries.settingsCodecs}
              userId={username}
            >
              <LayoutOutlineSync />
              <SavedStateWorkspaces />
              <div className="vuuExplorer">
                <ExplorerContextPanel>
                  <ExplorerNav
                    footer={
                      <>
                        {websocketUrl ? (
                          <ConnectionStatusPill
                            label={serverLabel}
                            url={websocketUrl}
                          />
                        ) : null}
                        <ExplorerUserMenu {...userMenuProps} />
                      </>
                    }
                    railFooter={
                      <>
                        {websocketUrl ? (
                          <ConnectionStatusPill
                            compact
                            label={serverLabel}
                            url={websocketUrl}
                          />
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
        </SavedStateProvider>
      </ApplicationStateProvider>
    </PortalPersistenceProvider>
  );
};
