import { useOptionalVuuConnectionId } from "@vuu-ui/core";
import {
  ConnectionManager,
  DEFAULT_CONNECTION_ID,
} from "@vuu-ui/vuu-data-remote";
import { useLostConnection as useLostConnectionToSource } from "@vuu-ui/vuu-notifications";

/** @deprecated import from @vuu-ui/core */
export { useSessionDataSource, useVuuTables } from "@vuu-ui/core";

/** @deprecated import from @vuu-ui/vuu-data-remote */
export { VuuDataSourceProvider } from "@vuu-ui/vuu-data-remote";

/** @deprecated use `useLostConnection` from @vuu-ui/vuu-notifications, with `ConnectionManager.connectionStatusSourceFor(connectionId)` */
export const useLostConnection = () => {
  const connectionId = useOptionalVuuConnectionId() ?? DEFAULT_CONNECTION_ID;
  useLostConnectionToSource(
    ConnectionManager.connectionStatusSourceFor(connectionId),
  );
};
