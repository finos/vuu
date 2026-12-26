import { type Accent, SaltProviderNext } from "@salt-ds/core";
import {
  ApplicationStateProvider,
  createPortalPersistenceService,
  LocalStoragePersistenceBackend,
  ModalProvider,
  PortalPersistenceProvider,
  useAuthenticatedUser,
  useLogout,
  useVuuConnectionId,
} from "@vuu-ui/core";
import {
  ConnectionManager,
  VuuDataSourceProvider,
} from "@vuu-ui/vuu-data-remote";
import {
  NotificationsProvider,
  useServerNotifications,
  useLostConnection,
} from "@vuu-ui/vuu-notifications";
import { DragDropProvider } from "@vuu-ui/vuu-ui-controls";
import {
  registerComponent,
  ShellContext,
  VuuShellLocation,
} from "@vuu-ui/vuu-utils";
import {
  createWorkspaceComponentRegistries,
  emptyWorkspaceSnapshot,
  LocalWorkspacePersistenceService,
  WorkspaceHost,
  WorkspaceProvider,
} from "@vuu-ui/workspace";
import { useMemo } from "react";
import { AppContextPanel } from "./AppContextPanel";
import { AppNav } from "./AppNav";
import { AppToolbar } from "./AppToolbar";
import { getDefaultColumnConfig } from "./columnMetaData";
import { featurePanelRegistration } from "./FeaturePanel";
import { ConfirmSelectionPanel } from "./order-management/cancel-confirm-prompt/ConfirmSelectionPanel";
import { useThemeMode } from "./useThemeMode";

import "./App.css";

const APPLICATION_ID = "app-vuu-example";
const APPLICATION_VERSION = 1;

// The server names this component when it asks for confirmation of an
// operation on selected rows.
registerComponent("cancel-confirm", ConfirmSelectionPanel, "view");

// The vuu-theme defines a purple accent, which Salt's Accent type omits.
const vuuPurple = "purple" as Accent;

const registries = createWorkspaceComponentRegistries([
  featurePanelRegistration,
]);

const dragSources = {
  "basket-instruments": { dropTargets: "basket-constituents" },
};

const shellContext = { getDefaultColumnConfig };

/** Reports a lost connection, and messages sent by the server. */
const ServerNotifications = () => {
  const connectionId = useVuuConnectionId();
  useLostConnection(ConnectionManager.connectionStatusSourceFor(connectionId));
  useServerNotifications(ConnectionManager);
  return null;
};

export const App = () => {
  const { userName: username } = useAuthenticatedUser();
  const logout = useLogout();
  const { themeMode, toggleThemeMode } = useThemeMode(username);

  const workspacePersistence = useMemo(
    () =>
      new LocalWorkspacePersistenceService({
        applicationId: APPLICATION_ID,
        applicationNamespace: APPLICATION_ID,
        userId: username,
      }),
    [username],
  );
  const persistence = useMemo(
    () =>
      createPortalPersistenceService({
        backend: new LocalStoragePersistenceBackend({
          portalId: APPLICATION_ID,
        }),
        user: username,
      }),
    [username],
  );
  const applicationState = useMemo(
    () => persistence.getStore(APPLICATION_ID, APPLICATION_VERSION),
    [persistence],
  );

  return (
    <SaltProviderNext
      accent={vuuPurple}
      corner="rounded"
      density="high"
      mode={themeMode}
      theme="vuu-theme"
    >
      <PortalPersistenceProvider service={persistence}>
        <ApplicationStateProvider store={applicationState}>
          <NotificationsProvider>
            <ModalProvider>
              <ShellContext.Provider value={shellContext}>
                <VuuDataSourceProvider>
                  <DragDropProvider dragSources={dragSources}>
                    <WorkspaceProvider
                      componentRenderers={registries.renderers}
                      defaultWorkspace={emptyWorkspaceSnapshot}
                      persistenceService={workspacePersistence}
                      settingsCodecs={registries.settingsCodecs}
                      userId={username}
                    >
                      <ServerNotifications />
                      <AppContextPanel>
                        <AppNav />
                        {/* The id places the lost connection notice. */}
                        <main
                          className="vuuApp-main"
                          id={VuuShellLocation.WorkspaceContainer}
                        >
                          <WorkspaceHost
                            tabBarActions={
                              <AppToolbar
                                logout={logout}
                                onToggleThemeMode={toggleThemeMode}
                                themeMode={themeMode}
                                username={username}
                              />
                            }
                          />
                        </main>
                      </AppContextPanel>
                    </WorkspaceProvider>
                  </DragDropProvider>
                </VuuDataSourceProvider>
              </ShellContext.Provider>
            </ModalProvider>
          </NotificationsProvider>
        </ApplicationStateProvider>
      </PortalPersistenceProvider>
    </SaltProviderNext>
  );
};
