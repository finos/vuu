import { Text } from "@salt-ds/core";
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
  WorkspaceHost,
  WorkspacePersistenceProvider,
  WorkspaceProvider,
  createWorkspaceComponentRegistries,
  emptyWorkspaceSnapshot,
  type WorkspaceSnapshotV1,
} from "@vuu-ui/core/workspace";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { ConnectionStatusPill } from "./ConnectionStatusPill";
import { ExplorerContextPanel } from "./ExplorerContextPanel";
import { ExplorerDataFormatting } from "./ExplorerDataFormatting";
import { ExplorerNav } from "./ExplorerNav";
import { ExplorerStart } from "./ExplorerStart";
import {
  type ColourMode,
  type ExplorerTheme,
  ExplorerUserMenu,
} from "./ExplorerUserMenu";
import { type SavedFilters, useSeedSavedFilters } from "./savedFilters";
import { SavedStateWorkspaces } from "./SavedStateWorkspaces";
import { vuuTablePanelRegistration } from "./VuuTablePanel";

import { ScopedWorkspacePersistenceService } from "./scopedWorkspacePersistence";
import { WorkspaceLinks } from "./WorkspaceLinks";
import { WorkspaceScopeContext } from "./WorkspaceScopeContext";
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

export interface ExplorerShellProps {
  /**
   * The colour mode chosen. With onColourModeChange, the user menu offers
   * Light, Dark and System.
   */
  colourMode?: ColourMode;
  onColourModeChange?: (mode: ColourMode) => void;
  /** The theme chosen. With onThemeChange, the user menu offers it. */
  theme?: ExplorerTheme;
  onThemeChange?: (theme: ExplorerTheme) => void;
  /** Adds Log out to the user menu. */
  onLogout?: () => void;
  /**
   * The application the Vuu server serves. Workspaces and saved state are
   * kept per app; without it, per user only.
   */
  app?: string;
  /**
   * The environment the Vuu server is deployed in, among the app's
   * `environments`. With more than one, a workspace can be kept for this
   * environment only, rather than for the app in every environment.
   */
  environment?: string;
  /** How many environments the app is deployed in. Default 1. */
  environmentCount?: number;
  /**
   * The Vuu server's saved filters, added to the user's saved filters the
   * first time each is listed.
   */
  savedFilters?: SavedFilters;
  /** The Vuu server's name, under the user's. Default is its host. */
  serverLabel?: string;
  username: string;
  /** The app's version, shown at the foot of the side panel. */
  version?: string;
  /**
   * The Vuu server's websocket url. With it, the side panel shows the state
   * of the connection.
   */
  websocketUrl?: string;
}

/**
 * The Explorer application: tables and workspaces in a side panel, and
 * tabs of workspaces of table panels. Tables and data come from the
 * enclosing data provider. Workspaces save themselves as they change; they
 * and saved filters are kept in the browser, per user and, with app, per
 * app, or per app and environment.
 */
export const ExplorerShell = ({
  colourMode,
  onColourModeChange,
  onThemeChange,
  theme,
  app,
  environment,
  environmentCount = 1,
  onLogout,
  savedFilters,
  serverLabel,
  username,
  version,
  websocketUrl,
}: ExplorerShellProps) => {
  const storageNamespace = app ? `${APPLICATION_ID}:${app}` : APPLICATION_ID;
  // Workspaces can be kept per environment when the app has several.
  const workspaceEnvironment =
    app && environmentCount > 1 ? environment : undefined;
  const targetWindow = useWindow();
  useComponentCssInjection({
    css: explorerCss,
    testId: "vuu-explorer",
    window: targetWindow,
  });
  const workspacePersistence = useMemo(
    () =>
      new ScopedWorkspacePersistenceService({
        app,
        applicationId: APPLICATION_ID,
        environment: workspaceEnvironment,
        namespace: APPLICATION_ID,
        userId: username,
      }),
    [app, username, workspaceEnvironment],
  );
  // The workspace a new session starts with. The first session in another
  // of the app's environments starts with none, on the start page, when the
  // app has workspaces already: another would be added to them each time.
  const [startingWorkspace, setStartingWorkspace] = useState<
    { snapshot?: WorkspaceSnapshotV1 } | undefined
  >(workspaceEnvironment ? undefined : { snapshot: emptyWorkspaceSnapshot });
  useEffect(() => {
    if (!workspaceEnvironment) {
      setStartingWorkspace({ snapshot: emptyWorkspaceSnapshot });
      return;
    }
    let current = true;
    setStartingWorkspace(undefined);
    workspacePersistence.listNamedWorkspaceMetadata().then(
      (workspaces) => {
        if (current) {
          setStartingWorkspace(
            workspaces.length > 0 ? {} : { snapshot: emptyWorkspaceSnapshot },
          );
        }
      },
      () => {
        if (current) setStartingWorkspace({ snapshot: emptyWorkspaceSnapshot });
      },
    );
    return () => {
      current = false;
    };
  }, [workspaceEnvironment, workspacePersistence]);
  const workspaceScope = useMemo(
    () =>
      app && workspaceEnvironment
        ? {
            app,
            environment: workspaceEnvironment,
            service: workspacePersistence,
          }
        : undefined,
    [app, workspaceEnvironment, workspacePersistence],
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
  useSeedSavedFilters(applicationState, savedFilters);

  // Saved state is written in the background: write what's pending before
  // logging out.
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
    onThemeChange,
    theme,
    onLogout: onLogout ? () => void leaveAfterSaving(onLogout) : undefined,
    serverLabel,
    serverUrl: websocketUrl,
    username,
  };

  if (!startingWorkspace) {
    return null;
  }

  return (
    <WorkspaceScopeContext.Provider value={workspaceScope}>
      <WorkspacePersistenceProvider service={workspacePersistence}>
        <PortalPersistenceProvider service={persistence}>
          <ApplicationStateProvider store={applicationState}>
            <SavedStateProvider applications={savedStateApplications}>
              <ExplorerDataFormatting>
                <NotificationsProvider>
                  <WorkspaceProvider
                    componentRenderers={registries.renderers}
                    defaultWorkspace={startingWorkspace.snapshot}
                    persistenceService={workspacePersistence}
                    settingsCodecs={registries.settingsCodecs}
                    userId={username}
                  >
                    <SavedStateWorkspaces />
                    <WorkspaceLinks app={app}>
                      <div className="vuuExplorer">
                        <ExplorerContextPanel>
                          <ExplorerNav
                            footer={
                              <>
                                <ExplorerUserMenu {...userMenuProps} />
                                {websocketUrl || version ? (
                                  <div className="vuuExplorerNav-status">
                                    {websocketUrl ? (
                                      <ConnectionStatusPill
                                        label={serverLabel}
                                        url={websocketUrl}
                                      />
                                    ) : null}
                                    {version ? (
                                      <Text
                                        aria-label={`Version ${version}`}
                                        className="vuuExplorerNav-version"
                                        color="secondary"
                                        styleAs="label"
                                      >
                                        v{version}
                                      </Text>
                                    ) : null}
                                  </div>
                                ) : null}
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
                              <WorkspaceHost startContent={<ExplorerStart />} />
                            </Suspense>
                          </main>
                        </ExplorerContextPanel>
                      </div>
                    </WorkspaceLinks>
                  </WorkspaceProvider>
                </NotificationsProvider>
              </ExplorerDataFormatting>
            </SavedStateProvider>
          </ApplicationStateProvider>
        </PortalPersistenceProvider>
      </WorkspacePersistenceProvider>
    </WorkspaceScopeContext.Provider>
  );
};
