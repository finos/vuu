# RPC, menus and actions

Besides serving data, a Vuu server runs actions for the UI: cancel these
orders, send this basket, recalculate this position. The UI asks for one with a
remote procedure call (RPC). The server can also tell the UI which actions it
offers on a table, as menus. Whatever the action does, its response can carry
an _action_ telling the UI what to do next, such as showing a notification.

## RPC on a viewport

`rpcRequest` on a data source calls a named server function in the context of
that data source's viewport. The server knows the viewport's table and which
rows the user has selected:

```tsx
// cancelOrders stands for a function your server module provides
const result = await dataSource.rpcRequest?.({
  type: "RPC_REQUEST",
  rpcName: "cancelOrders",
  params: { reason: "client request" },
});

if (result?.type === "SUCCESS_RESULT") {
  // result.data holds what the function returned
} else if (result?.type === "ERROR_RESULT") {
  // result.errorMessage says why it failed
}
```

`rpcName` is the name of a function the server's module provides; `params`
are its arguments. The server's built-in functions include those that edit
rows, such as `editCell`, `addRow` and `deleteRow`, and the
[session tables](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/SessionTables.md) functions. The editing components call
those for you.

When a function fails, the server also sends a notification, which
`@vuu-ui/vuu-notifications` can show the user as a toast. See
[Server notifications](https://finos.github.io/vuu/ui-docs/Docs/MenusAndNotifications/ServerNotifications.md).

See [RPC](https://vuu.finos.org/desktop/docs/rpc/rpc) and
[Services](https://vuu.finos.org/desktop/docs/rpc/service) in the server docs.

## Menus

A server module can declare menus on a table. When a data source subscribes,
the server sends the menus for its viewport, and the data source keeps them in
`dataSource.menu`. Each menu item names the RPC it calls, and the context it
belongs in:

| Context          | Shown when the user right-clicks       | The server receives       |
| ---------------- | -------------------------------------- | ------------------------- |
| `selected-rows`  | a selected row                          | the selected rows         |
| `row`            | a row                                   | that row                  |
| `cell`           | a cell                                  | that row and column       |
| `grid`           | the table                               | the viewport              |

An item can also have a `filter`, an expression in the
[filter language](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterLanguage.md) that a row must match
for the item to show, so "Cancel order" appears only on open orders.

To show the server's menu items in a `Table`'s context menu, wrap the table in
a `ContextMenuProvider`, from `@vuu-ui/vuu-context-menu`, with the menu builder
and handler from `useVuuMenuActions`:

```tsx
import { ContextMenuProvider } from "@vuu-ui/vuu-context-menu";
import { useVuuMenuActions } from "@vuu-ui/vuu-table-extras";

const { menuBuilder, menuActionHandler } = useVuuMenuActions({ dataSource });

<ContextMenuProvider
  menuActionHandler={menuActionHandler}
  menuBuilder={menuBuilder}
>
  <Table config={config} dataSource={dataSource} />
</ContextMenuProvider>;
```

The builder offers the items whose context and filter match what the user
right-clicked. When the user picks one, the handler sends it to the server with
`dataSource.menuRpcCall`, and acts on the response.

See [Menu items](https://vuu.finos.org/desktop/docs/rpc/Menu_items)
in the server docs, and
[Context menus](https://finos.github.io/vuu/ui-docs/Docs/MenusAndNotifications/ContextMenus.md) for context menus
in the UI.

## Actions

The response to a menu item or RPC can carry an action, telling the UI what to
do with the result:

| Action                     | What the UI does                                                                          |
| -------------------------- | ----------------------------------------------------------------------------------------- |
| `SHOW_NOTIFICATION_ACTION` | Shows a notification, with an optional type (info, warning, error; success if none), a title and a message. |
| `OPEN_DIALOG_ACTION`       | Opens a table, usually a [session table](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/SessionTables.md) the action created, in a dialog or form. |
| `CLOSE_DIALOG_ACTION`      | Nothing yet: the UI doesn't act on it.                                                    |
| `NO_ACTION`                | Nothing.                                                                                  |

So one menu item on the server can, for example, copy the selected orders into
a session table and have the UI open them in a form to amend, without any code
in the UI for that action.

Don't confuse these actions with the `vuuAction` column. That is a column of
edit session tables that marks deleted rows; see the [Data editing
guide](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/Concepts.md).
