import type { DataSourceConstructorProps } from "@vuu-ui/vuu-data-types";
import { DataProvider, useOptionalVuuConnectionId } from "@vuu-ui/core";
import { useMemo, type ReactNode } from "react";
import ConnectionManager, { DEFAULT_CONNECTION_ID } from "../ConnectionManager";
import { VuuDataSource } from "../VuuDataSource";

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
