import {
  FlexItem,
  FlexLayout,
  SidePanel,
  SidePanelCloseButton,
  SidePanelContent,
  SidePanelHeader,
  SidePanelProvider,
  SidePanelTitle,
  StackLayout,
} from "@salt-ds/core";
import { LocalDataSourceProvider, simulSchemas } from "@vuu-ui/vuu-data-test";
import { NotificationsProvider } from "@vuu-ui/vuu-notifications";
import type { SettingsSchema } from "@vuu-ui/vuu-shell";
import {
  ApplicationProvider,
  FeatureList,
  LayoutList,
  PersistenceProvider,
  WorkspaceProvider as ShellWorkspaceProvider,
  StaticPersistenceManager,
  UserSettingsPanel,
} from "@vuu-ui/vuu-shell";
import {
  type GetFeaturePaths,
  getFilterTableFeatures,
} from "@vuu-ui/vuu-utils";
import {
  MemoryWorkspacePersistenceService,
  WorkspaceDragSourceScope,
  WorkspaceHost,
  WorkspaceProvider,
  emptyWorkspaceSnapshot,
} from "@vuu-ui/workspace";
import { type ReactNode, useMemo, useState } from "react";
import layoutMetadata from "../../_test-data/layoutMetadata";
import { filterTableRegistries } from "../../VuuFeatures/filterTablePanel";
import { LayoutComponentsPanel } from "./LayoutComponentsPanel";
import { AppHeader } from "./app-header";
import {
  systemWorkspaces,
  TablePalette,
  WorkspaceList,
} from "./workspacePalette";

const getFeaturePath: GetFeaturePaths = ({ fileName }) => ({
  url: `/src/features/${fileName}.feature`,
});

const features = getFilterTableFeatures(
  Object.values(simulSchemas),
  getFeaturePath,
);

/** The vuu-shell LayoutList and FeatureList in tabs. */
export const TabbedLayoutComponents = () => {
  const demoPersistenceManager = useMemo(
    () => new StaticPersistenceManager({ layoutMetadata }),
    [],
  );

  return (
    <PersistenceProvider persistenceManager={demoPersistenceManager}>
      <ShellWorkspaceProvider>
        <div style={{ width: 292 }}>
          <LayoutComponentsPanel
            components={<FeatureList features={features} />}
            layouts={<LayoutList />}
          />
        </div>
      </ShellWorkspaceProvider>
    </PersistenceProvider>
  );
};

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

const applicationSettingsSchema: SettingsSchema = {
  properties: [
    {
      name: "themeMode",
      label: "Mode",
      values: ["light", "dark"],
      defaultValue: "light",
      type: "string",
    },
    {
      name: "dateFormatPattern",
      label: "Date Formatting",
      values: ["dd/mm/yyyy", "mm/dd/yyyy", "dd MMMM yyyy"],
      defaultValue: "dd/mm/yyyy",
      type: "string",
    },
    {
      name: "region",
      label: "Region",
      values: [
        { value: "us", label: "US" },
        { value: "apac", label: "Asia Pacific" },
        { value: "emea", label: "Europe, Middle East & Africa" },
      ],
      defaultValue: "apac",
      type: "string",
    },
    {
      name: "greyscale",
      label: "Greyscale",
      defaultValue: false,
      type: "boolean",
    },
  ],
};

type FlyoutContent = "layouts" | "settings";

/**
 * The header buttons open a panel beside the workspace, with either the
 * layouts and components or the user settings.
 */
export const FlyoutLayoutAndSettingsWithDragDrop = () => {
  const demoPersistenceManager = useMemo(
    () => new StaticPersistenceManager({}),
    [],
  );
  const [open, setOpen] = useState(false);
  const [content, setContent] = useState<FlyoutContent>("layouts");

  const show = (nextContent: FlyoutContent) => {
    setContent(nextContent);
    setOpen(true);
  };

  return (
    <PersistenceProvider persistenceManager={demoPersistenceManager}>
      <ApplicationProvider userSettingsSchema={applicationSettingsSchema}>
        <InMemoryWorkspaces>
          <SidePanelProvider onOpenChange={setOpen} open={open}>
            <FlexLayout
              gap={0}
              style={{ height: "100%", padding: 10, width: "100%" }}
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
                    <UserSettingsPanel />
                  )}
                </SidePanelContent>
              </SidePanel>
            </FlexLayout>
          </SidePanelProvider>
        </InMemoryWorkspaces>
      </ApplicationProvider>
    </PersistenceProvider>
  );
};
