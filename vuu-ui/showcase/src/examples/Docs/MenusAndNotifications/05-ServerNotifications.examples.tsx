import { Button } from "@salt-ds/core";
import { useData } from "@vuu-ui/core";
import { ContextMenuProvider } from "@vuu-ui/vuu-context-menu";
import { useVuuMenuActions } from "@vuu-ui/vuu-table-extras";
import { getSchema, LocalDataSourceProvider } from "@vuu-ui/vuu-data-test";
import {
  NotificationsProvider,
  useServerNotifications,
} from "@vuu-ui/vuu-notifications";
import type { ShowNotificationAction } from "@vuu-ui/vuu-protocol-types";
import { Table } from "@vuu-ui/vuu-table";
import type { TableConfig } from "@vuu-ui/vuu-table-types";
import { ModalProvider } from "@vuu-ui/vuu-ui-controls";
import { EventEmitter, toColumnName } from "@vuu-ui/vuu-utils";
import { useMemo } from "react";
import "./menu-examples.css";

const { columns, table } = getSchema("orders");

const config: TableConfig = {
  columns: columns.filter(({ name }) =>
    ["orderId", "ric", "side", "quantity", "status"].includes(name),
  ),
  rowSeparators: true,
};

const OrdersTable = () => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(
    () => new VuuDataSource({ columns: columns.map(toColumnName), table }),
    [VuuDataSource],
  );
  const menuProps = useVuuMenuActions({ dataSource });

  return (
    <ContextMenuProvider {...menuProps}>
      <Table config={config} dataSource={dataSource} height={300} width={410} />
    </ContextMenuProvider>
  );
};

export const CancelOrder = () => (
  <LocalDataSourceProvider>
    <ModalProvider>
      <NotificationsProvider>
        <OrdersTable />
      </NotificationsProvider>
    </ModalProvider>
  </LocalDataSourceProvider>
);

// Stands in for ConnectionManager, so the example needs no server
const server = new EventEmitter<{
  "server-notification": (action: ShowNotificationAction) => void;
}>();

const serverActions: ShowNotificationAction[] = [
  {
    message: "Order 1001 not found",
    notificationType: "Error",
    title: "Failed to process cancelOrder request",
    type: "SHOW_NOTIFICATION_ACTION",
  },
  {
    message: "Order 1001 is partly filled",
    notificationType: "Warning",
    type: "SHOW_NOTIFICATION_ACTION",
  },
  { message: "Order 1001 cancelled", type: "SHOW_NOTIFICATION_ACTION" },
];

const ServerResponses = () => {
  useServerNotifications(server);

  return (
    <div className="docs-row">
      {serverActions.map((action) => (
        <Button
          key={action.message}
          onClick={() => server.emit("server-notification", action)}
        >
          {action.notificationType ?? "No type"}
        </Button>
      ))}
    </div>
  );
};

export const RpcNotifications = () => (
  <NotificationsProvider>
    <ServerResponses />
  </NotificationsProvider>
);
