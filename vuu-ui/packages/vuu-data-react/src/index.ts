import { ConnectionManager } from "@vuu-ui/vuu-data-remote";
import { useLostConnection as useLostConnectionToSource } from "@vuu-ui/vuu-notifications";

/** @deprecated import from @vuu-ui/core */
export {
  useSessionDataSource,
  useVuuTables,
  VuuDataSourceProvider,
} from "@vuu-ui/core";

/** @deprecated use `useLostConnection(ConnectionManager)` from @vuu-ui/vuu-notifications */
export const useLostConnection = () =>
  useLostConnectionToSource(ConnectionManager);
