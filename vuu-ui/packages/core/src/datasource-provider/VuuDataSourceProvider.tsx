import type { DataSourceConstructorProps } from "@vuu-ui/vuu-data-types";
import { useMemo, type ReactNode } from "react";
import {
  ConnectionManager,
  DEFAULT_CONNECTION_ID,
  VuuDataSource,
} from "@vuu-ui/vuu-data-remote";
import { DataProvider } from "../data-context/DataProvider";
import { useOptionalVuuConnectionId } from "../auth/AuthenticationProvider";

/**
 * Supplies the standard VUU data-source implementation. Authentication and
 * websocket lifecycle are handled by AuthenticationProvider.
 */
export const VuuDataSourceProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const connectionId = useOptionalVuuConnectionId() ?? DEFAULT_CONNECTION_ID;
  const BoundVuuDataSource = useMemo(
    () =>
      class ConnectionScopedVuuDataSource extends VuuDataSource {
        constructor(props: DataSourceConstructorProps) {
          super({ ...props, connectionId });
        }
      },
    [connectionId],
  );
  const getServerAPI = useMemo(
    () => () => ConnectionManager.serverAPIFor(connectionId),
    [connectionId],
  );

  return (
    <DataProvider
      VuuDataSource={BoundVuuDataSource}
      getServerAPI={getServerAPI}
      isLocalData={false}
    >
      {children}
    </DataProvider>
  );
};
