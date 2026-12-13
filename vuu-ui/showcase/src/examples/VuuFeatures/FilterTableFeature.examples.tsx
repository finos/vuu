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
import FilterTableFeature from "../../features/FilterTable.feature";
import { FeaturePanel } from "./FeaturePanel";
import {
  createFilterTableWorkspace,
  filterTableRegistries,
} from "./filterTablePanel";
import { DemoTableContainer } from "../Table/DemoTableContainer";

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
