# What Vuu is

Vuu is a data server for user interfaces. It holds tables of data, such as
instruments, prices, orders or positions, and serves views of those tables to
many UI clients at once. The UI never downloads a whole table. It subscribes to
a _viewport_: the rows it can show right now, with the columns, sort, filter and
grouping it wants. The server keeps that viewport up to date as the data
changes.

## The server owns the data

Each client opens one websocket connection to one Vuu server. Over that
connection, every component that shows data has its own viewport:

```text
  Vuu server                                 Browser
  +---------------------------+              +--------------------------+
  | table: orders  (1M rows)  |  viewport 1  | Orders blotter           |
  |   sort, filter, group     | <==========> |   rows 200-260 visible   |
  |                           |              |                          |
  | table: prices  (50k rows) |  viewport 2  | Price grid               |
  |   sort, filter, group     | <==========> |   rows 0-40 visible      |
  +---------------------------+   websocket  +--------------------------+
```

This is why a Vuu table with a million rows scrolls as smoothly as one with
thirty. The browser holds only the rows on screen plus a small buffer. When the
user scrolls, the UI asks for a new range. When the user sorts or filters, the
server does the work and sends back the new rows. Only rows that change are sent
again.

Tables on the server are designed around what the UI needs. A server table can
join others, so a blotter can show orders and prices together without the
client joining anything.

## The data source

In the UI, a viewport is a `DataSource`. Components don't talk to the server.
They take a data source and ask it for rows:

- `range`: the rows the component can see. A table sets this as it scrolls.
- `sort`, `filter`, `groupBy`, `aggregations`: how the server should arrange the
  rows.
- `columns`: the columns to send.
- `subscribe` and `unsubscribe`: start and stop receiving rows.
- `select`, `menuRpcCall`, `rpcRequest`: selection and actions run on the server.

`VuuDataSource`, from `@vuu-ui/vuu-data-remote`, is the data source for a Vuu
server table. Other data sources implement the same interface with data held in
the browser: `ArrayDataSource`, `JsonDataSource` and `TreeDataSource` from
`@vuu-ui/vuu-data-local`. A component written against `DataSource` works with
any of them, which is how the examples in this showcase run with no server.

## Where components get data sources

An application doesn't usually create `VuuDataSource` directly. It takes the
data source class from the data context, with `useData()` from `@vuu-ui/core`:

```tsx
import { useData } from "@vuu-ui/core";

const { VuuDataSource } = useData();
const dataSource = useMemo(
  () => new VuuDataSource({ table: { module: "SIMUL", table: "instruments" } }),
  [VuuDataSource],
);
```

In the application, the data context gives the real `VuuDataSource`, connected
to the server. In tests and in this showcase, `LocalDataSourceProvider` gives a
local one that serves the same tables from in-browser test modules. The
component is the same in both. [Connecting to a Vuu
server](https://finos.github.io/vuu/ui-docs/Docs/GettingStarted/ConnectingToAServer.md) shows how to set up the context.

## Next

- [Package map](https://finos.github.io/vuu/ui-docs/Docs/GettingStarted/PackageMap.md): the packages you'll use.
- [Your first table](https://finos.github.io/vuu/ui-docs/Docs/GettingStarted/FirstTable.md): put a data source in a `Table`.
- [Vuu concepts](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts.md): tables, viewports, session
  tables, RPC and menus, visual links and calculated columns, in more depth.
