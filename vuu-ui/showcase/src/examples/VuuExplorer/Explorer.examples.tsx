import { ExplorerShell } from "@vuu-ui/explorer";
import { LocalDataSourceProvider } from "@vuu-ui/vuu-data-test";

/**
 * Vuu Explorer on the showcase's local test tables: tables and saved layouts
 * in the side panel, tables dragged into workspace tabs. Workspaces and saved
 * layouts are kept in this browser's localStorage.
 *
 * tags=data-consumer
 */
export const VuuExplorer = () => (
  <LocalDataSourceProvider>
    <div style={{ height: "100vh" }}>
      <ExplorerShell username="showcase-user" />
    </div>
  </LocalDataSourceProvider>
);
