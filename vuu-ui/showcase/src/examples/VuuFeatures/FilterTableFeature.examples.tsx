import type { GridComponentSettingsCodec } from "@vuu-ui/grid-layout";
import { getSchema, type VuuTableName } from "@vuu-ui/vuu-data-test";
import { NotificationsProvider } from "@vuu-ui/vuu-notifications";
import {
  MemoryWorkspacePersistenceService,
  type WorkspaceSnapshotV1,
  WorkspaceHost,
  WorkspaceProvider,
  createWorkspaceComponentRegistries,
} from "@vuu-ui/workspace";
import { Button } from "@salt-ds/core";
import { useMemo, useState } from "react";
import { FlexboxLayout, LayoutProvider, View } from "@vuu-ui/vuu-layout";
import { Feature } from "@vuu-ui/vuu-shell";
import FilterTableFeature from "../../features/FilterTable.feature";
import { VuuBlotterHeader } from "./VuuBlotterHeader";
import { type DynamicFeatureProps, registerComponent } from "@vuu-ui/vuu-utils";
import { DemoTableContainer } from "../Table/DemoTableContainer";

registerComponent("FilterTableFeature", FilterTableFeature, "view");

/** tags=data-consumer */
export const DefaultFilterTableFeature = () => {
  const schema = getSchema("parentOrders");

  return (
    <div style={{ height: "100%" }}>
      <DemoTableContainer>
        <View
          Header={VuuBlotterHeader}
          id="table-next-feature"
          className="vuuTableFeature"
          closeable
          header
          title="Instruments"
        >
          <FilterTableFeature tableSchema={schema} />
        </View>
      </DemoTableContainer>
    </div>
  );
};

/** tags=data-consumer */
export const FilterTableFeatureFlexBox = () => {
  const schema = getSchema("instruments");

  return (
    <LayoutProvider>
      <FlexboxLayout
        style={{ flexDirection: "column", width: "100%", height: "100%" }}
      >
        <View
          Header={VuuBlotterHeader}
          id="table-next-feature-0"
          className="vuuTableFeature"
          closeable
          header
          resizeable
          title="Instruments"
          style={{ flex: 1 }}
        >
          <FilterTableFeature tableSchema={schema} />
        </View>
        <View
          Header={VuuBlotterHeader}
          id="table-next-feature"
          className="vuuTableFeature-1"
          closeable
          header
          resizeable
          title="Instruments"
          style={{ flex: 1 }}
        >
          <FilterTableFeature tableSchema={schema} />
        </View>
      </FlexboxLayout>
    </LayoutProvider>
  );
};

type Environment = "development" | "production";
const env = process.env.NODE_ENV as Environment;
const featurePropsForEnv: Record<Environment, DynamicFeatureProps> = {
  development: {
    url: "/src/features/FilterTable.feature",
  },
  production: {
    url: "/features/TableNext.feature.js",
    css: "/features/TableNext.feature.css",
  },
};

/** tags=data-consumer */
export const FilterTableFeatureAsFeature = () => {
  const { url, css } = featurePropsForEnv[env];
  const tableSchema = getSchema("instruments");

  return (
    <DemoTableContainer>
      <View
        Header={VuuBlotterHeader}
        id="table-next-feature"
        className="vuuTableFeature"
        closeable
        header
        title="Instruments"
        style={{ width: 700, height: 500 }}
      >
        <Feature ComponentProps={{ tableSchema }} url={url} css={css} />
      </View>
    </DemoTableContainer>
  );
};
FilterTableFeatureAsFeature.displayName = "FilterTable";

interface FilterTablePanelSettings {
  readonly table: VuuTableName;
}

const isFilterTablePanelSettings = (
  value: unknown,
): value is FilterTablePanelSettings =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as FilterTablePanelSettings).table === "string";

const filterTablePanelCodec: GridComponentSettingsCodec<FilterTablePanelSettings> =
  {
    decode: (value) =>
      isFilterTablePanelSettings(value)
        ? { ok: true, value }
        : {
            error: {
              code: "INVALID_FILTER_TABLE",
              message: "filter table settings require a table",
              path: "$",
            },
            ok: false,
          },
    encode: (value) => ({ ok: true, value: { ...value } }),
    isSettings: isFilterTablePanelSettings,
    version: 1,
  };

const filterTableRegistries = createWorkspaceComponentRegistries([
  {
    codec: filterTablePanelCodec,
    render: ({ table }, componentId) => (
      <FilterTableFeature
        componentId={componentId}
        tableSchema={getSchema(table)}
        title={table}
      />
    ),
    type: "filter-table",
  },
]);

const filterTableWorkspace: WorkspaceSnapshotV1 = {
  componentState: {},
  layout: {
    components: [
      {
        id: "instruments-panel",
        settings: { table: "instruments" },
        type: "filter-table",
        version: 1,
      },
    ],
    kind: "grid-layout",
    layout: {
      columns: ["1fr"],
      id: "filter-table-workspace",
      items: [
        {
          column: { span: 1, start: 1 },
          header: true,
          id: "instruments-panel",
          row: { span: 1, start: 1 },
          title: "instruments",
        },
      ],
      placeholderIds: [],
      rows: ["1fr"],
      stacks: [],
    },
    version: 2,
  },
  version: 1,
};

/**
 * The feature in a @vuu-ui/workspace panel. Its table and filter settings
 * are saved with the workspace, in memory here. Reload workspace remounts
 * the workspace from what was saved, as reopening the application would.
 *
 * tags=data-consumer
 */
export const FilterTableFeatureInWorkspace = () => {
  const persistenceService = useMemo(
    () => new MemoryWorkspacePersistenceService(),
    [],
  );
  const [generation, setGeneration] = useState(0);
  return (
    <NotificationsProvider>
      <Button onClick={() => setGeneration((n) => n + 1)}>
        Reload workspace
      </Button>
      <WorkspaceProvider
        key={generation}
        componentRenderers={filterTableRegistries.renderers}
        defaultWorkspace={filterTableWorkspace}
        persistenceService={persistenceService}
        settingsCodecs={filterTableRegistries.settingsCodecs}
        userId={persistenceService.scope.userId}
      >
        <div style={{ height: 600, padding: 8, width: 900 }}>
          <WorkspaceHost />
        </div>
      </WorkspaceProvider>
    </NotificationsProvider>
  );
};
