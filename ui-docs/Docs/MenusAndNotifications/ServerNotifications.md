# Server notifications

When the UI asks a Vuu server to do something, the response can carry a notification for the user, such as "Order cancelled" or the reason a request failed. This page shows how to display them. See [RPC, menus and actions](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/RPCAndMenus.md) for how the requests work.

There are two routes, depending on what made the request:

| The request came from                           | The notification is shown by                                |
| ----------------------------------------------- | ----------------------------------------------------------- |
| A menu item that the server defined             | `useVuuMenuActions`, from `@vuu-ui/vuu-table-extras`        |
| Any other call, such as `dataSource.rpcRequest` | `useServerNotifications`, from `@vuu-ui/vuu-notifications`  |

Both need a [`NotificationsProvider`](https://finos.github.io/vuu/ui-docs/Docs/MenusAndNotifications/Notifications.md) above them.

## Menu items

A server can define menu items for a table. `useVuuMenuActions` returns a `menuBuilder` and `menuActionHandler` for them. Right-click an order whose status is New or Partial Exec, and cancel it:

```tsx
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
```

The client knows nothing about cancelling orders. The server sent the menu item, with a filter for which rows it applies to. Picking it sends a request, and the response asks for the toast.

The hook also needs a `ModalProvider`, because some menu items open a dialog.

The `orders` table here is a [test module](https://finos.github.io/vuu/ui-docs/Docs/DataSources/LocalDevelopment.md) in the browser. With a real server the code is the same.

## Other requests

For other requests, the code that made the call gets only the result. The notification arrives separately, as an event from the connection. Call `useServerNotifications` once, in a component near the top of the app:

```tsx
import { ConnectionManager } from "@vuu-ui/vuu-data-remote";
import { useServerNotifications } from "@vuu-ui/vuu-notifications";

const App = () => {
  useServerNotifications(ConnectionManager);
  return <Screens />;
};

<NotificationsProvider>
  <App />
</NotificationsProvider>;
```

In this example, each button stands in for a response from the server:

```tsx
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
```

The toast shows the server's message. Its status and header come from the rest of the action:

| `notificationType` | Status    | Header when the server sends no `title` |
| ------------------ | --------- | --------------------------------------- |
| `Error`            | `error`   | Error                                   |
| `Warning`          | `warning` | Warning                                 |
| `Info`             | `info`    | Information                             |
| None               | `success` | Success                                 |

### Best practices

- Call `useServerNotifications` in one place only. Each use shows its own copy of every toast.
- When a component already shows the error from a failed request, the user sees it twice: in the component and as a toast. Leave the toast to report it, or use an [interceptor](https://finos.github.io/vuu/ui-docs/Docs/MenusAndNotifications/Notifications.md#keep-a-history) to suppress it.
- Write server messages for the user. They are shown as they are.

## Lost connection

`useLostConnection` covers the workspace with a "Connection lost" message while the connection to the server is down, and removes it when the connection returns. Call it once, next to `useServerNotifications`:

```tsx
import { ConnectionManager } from "@vuu-ui/vuu-data-remote";
import { useLostConnection } from "@vuu-ui/vuu-notifications";

useLostConnection(ConnectionManager);
```

## Next steps

- Read how [RPC, menus and actions](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/RPCAndMenus.md) work.
- See more in the [Notifications examples](https://finos.github.io/vuu/ui-docs/MenusAndNotifications.md).
