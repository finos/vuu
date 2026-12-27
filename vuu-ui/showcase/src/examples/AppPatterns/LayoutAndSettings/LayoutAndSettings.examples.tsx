import {
  FlexItem,
  FlexLayout,
  SaltProviderNext,
  SidePanel,
  SidePanelCloseButton,
  SidePanelContent,
  SidePanelHeader,
  SidePanelProvider,
  SidePanelTitle,
  StackLayout,
  useTheme,
} from "@salt-ds/core";
import { LocalDataSourceProvider } from "@vuu-ui/vuu-data-test";
import { NotificationsProvider } from "@vuu-ui/vuu-notifications";
import {
  MemoryWorkspacePersistenceService,
  WorkspaceDragSourceScope,
  WorkspaceHost,
  WorkspaceProvider,
  emptyWorkspaceSnapshot,
} from "@vuu-ui/core/workspace";
import { type ReactNode, useMemo, useState } from "react";
import { filterTableRegistries } from "../../VuuFeatures/filterTablePanel";
import { LayoutComponentsPanel } from "./LayoutComponentsPanel";
import { AppHeader } from "./app-header";
import { defaultSettings, type Settings, SettingsPanel } from "./SettingsPanel";
import {
  systemWorkspaces,
  TablePalette,
  WorkspaceList,
} from "./workspacePalette";

/** Holds workspaces in memory, so they do not survive a page reload. */
const InMemoryWorkspaces = ({ children }: { children: ReactNode }) => {
  const persistenceService = useMemo(
    () => new MemoryWorkspacePersistenceService(),
    [],
  );
  return (
    <LocalDataSourceProvider>
      <NotificationsProvider>
        <WorkspaceProvider
          componentRenderers={filterTableRegistries.renderers}
          defaultWorkspace={emptyWorkspaceSnapshot}
          persistenceService={persistenceService}
          settingsCodecs={filterTableRegistries.settingsCodecs}
          systemWorkspaces={systemWorkspaces}
          userId={persistenceService.scope.userId}
        >
          {children}
        </WorkspaceProvider>
      </NotificationsProvider>
    </LocalDataSourceProvider>
  );
};

const WorkspaceLayoutComponentsPanel = () => (
  <WorkspaceDragSourceScope>
    <LayoutComponentsPanel
      components={<TablePalette />}
      layouts={<WorkspaceList />}
    />
  </WorkspaceDragSourceScope>
);

/**
 * Open a layout, or drag a component into the workspace.
 */
export const TabbedLayoutComponentsWithDragDrop = () => (
  <InMemoryWorkspaces>
    <FlexLayout gap={0} style={{ height: 800 }}>
      <div style={{ border: "solid 1px #ccc", flex: "0 0 292px" }}>
        <WorkspaceLayoutComponentsPanel />
      </div>
      <FlexItem grow={1} style={{ minWidth: 0 }}>
        <WorkspaceHost />
      </FlexItem>
    </FlexLayout>
  </InMemoryWorkspaces>
);

type FlyoutContent = "layouts" | "settings";

/**
 * The header buttons open a panel beside the workspace, with either the
 * layouts and components or the user settings. The settings are held in state,
 * so they do not survive a page reload.
 */
export const FlyoutLayoutAndSettingsWithDragDrop = () => {
  const { mode } = useTheme();
  const [open, setOpen] = useState(false);
  const [content, setContent] = useState<FlyoutContent>("layouts");
  const [settings, setSettings] = useState<Settings>({
    ...defaultSettings,
    mode,
  });

  const show = (nextContent: FlyoutContent) => {
    setContent(nextContent);
    setOpen(true);
  };

  return (
    <SaltProviderNext mode={settings.mode}>
      <InMemoryWorkspaces>
        <SidePanelProvider onOpenChange={setOpen} open={open}>
          <FlexLayout
            gap={0}
            style={{
              background: "var(--salt-container-primary-background)",
              height: "100%",
              padding: 10,
              width: "100%",
            }}
          >
            <StackLayout gap={0} style={{ flex: 1, minWidth: 0 }}>
              <AppHeader
                onShowLayouts={() => show("layouts")}
                onShowSettings={() => show("settings")}
              />
              <FlexItem grow={1} style={{ minHeight: 0 }}>
                <WorkspaceHost />
              </FlexItem>
            </StackLayout>
            <SidePanel>
              <SidePanelHeader>
                <SidePanelTitle>
                  {content === "layouts" ? "Layout & Components" : "Settings"}
                </SidePanelTitle>
                <SidePanelCloseButton />
              </SidePanelHeader>
              <SidePanelContent>
                {content === "layouts" ? (
                  <WorkspaceLayoutComponentsPanel />
                ) : (
                  <SettingsPanel onChange={setSettings} settings={settings} />
                )}
              </SidePanelContent>
            </SidePanel>
          </FlexLayout>
        </SidePanelProvider>
      </InMemoryWorkspaces>
    </SaltProviderNext>
  );
};
