# Developing without a server

`@vuu-ui/vuu-data-test` runs a small stand-in for a Vuu server in the browser. It
has modules, tables that tick, joins, RPC services, menus, visual links and edit
sessions. The examples in this showcase run on it, and so can your components
and their tests. The [Testing](https://finos.github.io/vuu/ui-docs/Docs/Testing.md) guide covers the tests.

```bash
npm install --save-dev @vuu-ui/vuu-data-test
```

## Use the test modules

Render your component inside `LocalDataSourceProvider`, and create data sources
from `useData()` as usual:

```tsx
import { LocalDataSourceProvider } from "@vuu-ui/vuu-data-test";

<LocalDataSourceProvider>
  <Instruments />
</LocalDataSourceProvider>;
```

These modules are ready to use. `SIMUL` and `BASKET` follow the example server's
modules of the same name:

| Module   | Tables                                                                                          |
| -------- | ----------------------------------------------------------------------------------------------- |
| `SIMUL`  | Instruments, prices and orders. `prices` and `instrumentPrices` tick, and `instruments` can be edited. |
| `BASKET` | Baskets, their constituents and basket trading.                                                 |
| `TEST`   | Tables for particular cases: many columns, dates, editing, linking, trees.                      |

A `NOTIFICATIONS` module, with a `notifications` table, is there when you
create one. `SimulatedNotificationsModule()` adds a notification every few
seconds, and `SimulatedNotificationsModule({ simulate: false })` adds them only
when you call its `publish`, for example
`notifications.publish({ title: "Order filled" })`.

`getSchema("instruments")` returns a table's schema without waiting for the
server API. The
[test module examples](https://finos.github.io/vuu/ui-docs/DataSources.md) show each module's tables.

### In a production build

The test modules are dropped from a production build if nothing refers to them,
and creating a data source then throws `module SIMUL not found`. A development
server keeps them all. If you build an application that runs on local data, such
as a demo, load the package with `import()`, as
[Providing data to an app](https://finos.github.io/vuu/ui-docs/Docs/DataSources/ProvidingData.md) shows.

## Write your own module

To develop against your own tables, write a module for them. This one has a
single table of FX rates that tick, and an RPC service that resets them:

```tsx
import {
  buildDataColumnMapFromSchema,
  type RpcService,
  type ServiceHandler,
  tableContainer,
  VuuModule,
} from "@vuu-ui/vuu-data-test";
import type { TableSchema } from "@vuu-ui/vuu-data-types";

type FxTableName = "fxRates";

export const fxSchemas: Record<FxTableName, TableSchema> = {
  fxRates: {
    columns: [
      { name: "pair", serverDataType: "string" },
      { name: "bid", serverDataType: "double" },
      { name: "ask", serverDataType: "double" },
    ],
    key: "pair",
    table: { module: "FX", table: "fxRates" },
  },
};

// One row per pair, with the values in the order of the schema's columns
const openingRates = (): [string, number, number][] => [
  ["EURUSD", 1.0852, 1.0854],
  ["GBPUSD", 1.2711, 1.2714],
  ["USDJPY", 151.32, 151.35],
];

class FxModule extends VuuModule<FxTableName> {
  protected schemas = fxSchemas;
  protected tables = {
    fxRates: tableContainer.createTable(
      fxSchemas.fxRates,
      openingRates(),
      buildDataColumnMapFromSchema(fxSchemas.fxRates),
    ),
  };
  protected menus = undefined;
  protected menuServices = undefined;
  protected visualLinks = undefined;

  #resetRates: ServiceHandler = async () => {
    for (const [pair, bid, ask] of openingRates()) {
      this.tables.fxRates.update(pair, "bid", bid);
      this.tables.fxRates.update(pair, "ask", ask);
    }
    return { type: "SUCCESS_RESULT", data: undefined };
  };

  protected services: Record<FxTableName, RpcService[]> = {
    fxRates: [{ rpcName: "resetRates", service: this.#resetRates }],
  };

  /** Moves every rate by up to 0.1%. */
  tick() {
    const { fxRates } = this.tables;
    const { ask, bid, pair } = fxRates.map;
    for (const row of fxRates.data) {
      const key = String(row[pair]);
      const move = 1 + (Math.random() - 0.5) / 500;
      fxRates.update(key, "bid", Number(row[bid]) * move);
      fxRates.update(key, "ask", Number(row[ask]) * move);
    }
  }
}

export const fxModule = new FxModule("FX");
```

- Creating the module registers it. Import the file before you render, and
  `LocalDataSourceProvider` finds the module by name.
- Create tables with `tableContainer.createTable`, and give each a name that no
  other module uses: the container finds tables by name alone.
- `insert`, `update`, `updateRow` and `delete` on a table update every data
  source on it. The example calls `fxModule.tick()` from a timer.
- The component has nothing local in it. It creates its data source from
  `useData()`, and calls the service as it would on a server:

```tsx
const dataSource = useMemo(
  () =>
    new VuuDataSource({
      columns: ["pair", "bid", "ask"],
      table: { module: "FX", table: "fxRates" },
    }),
  [VuuDataSource],
);

const resetRates = () =>
  dataSource.rpcRequest?.({
    params: {},
    rpcName: "resetRates",
    type: "RPC_REQUEST",
  });
```

A module can do more of what a server does:

| To add                  | Use                                                                                              |
| ----------------------- | ------------------------------------------------------------------------------------------------ |
| A join table            | `tableContainer.createJoinTable`, with the two tables and the column that joins them.            |
| A menu                  | `menus` for the menu, `menuServices` for what its items do.                                      |
| Visual links            | `visualLinks`, for the columns that link one table to another.                                   |
| Edit sessions           | `editableTables` and `sessionTableDefs`. `validateEdit` rejects a value, as a server would. See [Testing](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/Testing.md) in the Data editing guide. |

`SimulModule`, in the package's source, has an example of each.

A module can also run code at points in a table's life:

| Override                  | Called                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------ |
| `beforeCreateDataSource`  | With the table's name, before a data source is created on it. Use it to start ticking or load rows only when something subscribes. |
| `beforeSessionSave`       | With the source table and the session table, before an edit session's changes are saved. Throw to reject the save; the error message is returned to the UI. |
| `afterSessionSave`        | With the same tables, after the changes are saved.                                         |
| `includeDefaultServices`  | A getter. Return `false` to leave out the services every module has, such as `addRow`, `deleteRow` and the edit session services, so the module offers only its own. |

## Restrict rows by user

A Vuu server can show each user only the rows they may see. To simulate that,
give a module `permissionFunctions`: for a table, a function that receives the
viewport, with the user it belongs to, and returns a `PermissionFilter`. The
filter applies on top of any filter the UI sets.

```tsx
import { PermissionFilter, type PermissionFunction } from "@vuu-ui/vuu-data-test";

const deskOfUser: Record<string, string> = { alice: "Rates", bob: "FX" };

const ownDeskOnly: PermissionFunction = ({ user }) =>
  PermissionFilter("desk", new Set([deskOfUser[user.name] ?? ""]));

class OrdersModule extends VuuModule<"orders"> {
  // ...schemas, tables and the rest, as above
  protected permissionFunctions = { orders: ownDeskOnly };
}
```

`PermissionFilter` takes one of:

- a column and a `Set` of the values that may be seen, compared as strings, as above;
- a function of the row, `(row) => row.get("desk") === "Rates"`;
- a list of `PermissionFilter`s, all of which a row must pass.

There is no sign-in on local data, so set the user with `setCurrentUser`. It
applies to data sources created after the call, so set it before the
component renders. `setCurrentUser()` restores the default user, `user`.

```ts
import { setCurrentUser } from "@vuu-ui/vuu-data-test";

setCurrentUser("alice");
setCurrentUser({ name: "bob", authorizations: ["admin"] });
```

Rows that change are added to and removed from each user's view as they come
into and out of the filter. Session tables, such as an edit session's, are not
filtered.

## More than one server

An app can use more than one Vuu server, each with its own modules. To simulate
that, create a local server for each with `createLocalVuuServer`, and give the
components that use a server that server's `DataSourceProvider`:

```tsx
import {
  basketModule,
  createLocalVuuServer,
  simulModule,
  SimulatedNotificationsModule,
} from "@vuu-ui/vuu-data-test";

const tradingServer = createLocalVuuServer({
  connectionId: "trading",
  modules: [simulModule, SimulatedNotificationsModule()],
});
const basketServer = createLocalVuuServer({
  connectionId: "baskets",
  modules: [basketModule, SimulatedNotificationsModule()],
});

<tradingServer.DataSourceProvider>
  <Orders />
</tradingServer.DataSourceProvider>;
```

- Each server publishes only its own modules' tables: `getTableList` on
  `trading` lists `SIMUL` and `NOTIFICATIONS` tables, and a data source on a
  `BASKET` table fails there.
- Each server uses the module instances it was given, so the two
  `NOTIFICATIONS` modules above have separate notifications.
  `LocalDataSourceProvider`, which finds modules by name, sees the one created
  last.
- `connectionId` names the server, matching the connection a module's
  configuration names.

## Where it differs from a server

The local modules are for development and tests. They are not a full server:

- A row that ticks stays where it is. It isn't moved to its new place in the
  sort, or added to a filter it now matches, until the sort or filter next
  changes. Group totals aren't recalculated as rows change.
- `rpcCall` on the server API isn't supported. `rpcRequest` on a data source is.
- Nothing is sent over a network, so there are no delays, disconnections or
  authentication to see. Test those against a server.
