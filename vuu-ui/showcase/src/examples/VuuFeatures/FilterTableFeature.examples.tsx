import { GridLayout, GridLayoutItem } from "@vuu-ui/grid-layout";
import { getSchema } from "@vuu-ui/vuu-data-test";
import { NotificationsProvider } from "@vuu-ui/vuu-notifications";
import {
  MemoryWorkspacePersistenceService,
  WorkspaceHost,
  WorkspaceProvider,
} from "@vuu-ui/workspace";
import { Button } from "@salt-ds/core";
import { useMemo, useState } from "react";
import { Feature } from "@vuu-ui/vuu-shell";
import FilterTableFeature from "../../features/FilterTable.feature";
import { FeaturePanel } from "./FeaturePanel";
import {
  createFilterTableWorkspace,
  filterTableRegistries,
} from "./filterTablePanel";
import { type DynamicFeatureProps, registerComponent } from "@vuu-ui/vuu-utils";
import { DemoTableContainer } from "../Table/DemoTableContainer";

registerComponent("FilterTableFeature", FilterTableFeature, "view");

const instrumentsWorkspace = createFilterTableWorkspace("instruments");

/** tags=data-consumer */
export const DefaultFilterTableFeature = () => {
  const schema = getSchema("parentOrders");

  return (
    <div style={{ height: "100%" }}>
      <DemoTableContainer>
        <FeaturePanel title="Parent Orders">
          <FilterTableFeature tableSchema={schema} />
        </FeaturePanel>
      </DemoTableContainer>
    </div>
  );
};

/** tags=data-consumer */
export const FilterTableFeatureFlexBox = () => {
  const schema = getSchema("instruments");

  return (
    <GridLayout
      colsAndRows={{ cols: ["1fr"], rows: ["1fr", "1fr"] }}
      id="filter-table-features"
      style={{ height: "100%", width: "100%" }}
    >
      <GridLayoutItem
        header
        id="filter-table-1"
        resizeable="v"
        style={{ gridArea: "1/1/2/2" }}
        title="Instruments"
      >
        <FilterTableFeature tableSchema={schema} />
      </GridLayoutItem>
      <GridLayoutItem
        header
        id="filter-table-2"
        resizeable="v"
        style={{ gridArea: "2/1/3/2" }}
        title="Instruments"
      >
        <FilterTableFeature tableSchema={schema} />
      </GridLayoutItem>
    </GridLayout>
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
      <FeaturePanel title="Instruments" height={500} width={700}>
        <Feature ComponentProps={{ tableSchema }} url={url} css={css} />
      </FeaturePanel>
    </DemoTableContainer>
  );
};
FilterTableFeatureAsFeature.displayName = "FilterTable";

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
        defaultWorkspace={instrumentsWorkspace}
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
