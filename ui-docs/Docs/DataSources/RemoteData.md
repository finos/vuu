# Remote data

`VuuDataSource`, from `@vuu-ui/vuu-data-remote`, is the data source for a table
on a Vuu server. This page covers what it does beyond the
[DataSource interface](https://finos.github.io/vuu/ui-docs/Docs/DataSources/TheDataSource.md). To sign in and open the
connection, see
[Connecting to a Vuu server](https://finos.github.io/vuu/ui-docs/Docs/GettingStarted/ConnectingToAServer.md).

Take `VuuDataSource` from `useData()` rather than importing it, so that the
component also runs with [local data](https://finos.github.io/vuu/ui-docs/Docs/DataSources/LocalDevelopment.md):

```tsx
const { VuuDataSource } = useData();

const dataSource = useMemo(
  () => new VuuDataSource({ table: { module: "SIMUL", table: "instruments" } }),
  [VuuDataSource],
);
```

## Constructor options

As well as the table and the opening config:

| Option                | What it does                                                                                        |
| --------------------- | --------------------------------------------------------------------------------------------------- |
| `autosubscribeColumns` | Columns to subscribe to even when the component doesn't ask for them, for example one that a cell renderer or row style reads. |
| `baseFilterSpec`      | A filter that always applies, underneath the user's own.                                            |
| `bufferSize`          | How many rows to hold either side of the rows in view. Default 100.                                 |
| `suspenseProps`       | Whether a suspended data source is disabled, and after how long.                                    |
| `title`               | A name for the data source, shown when the user links one table to another.                         |
| `viewport`            | An id for the viewport. Set one when you need to restore visual links, otherwise one is created.    |

## From server to component

All the data sources in an application share one websocket connection.

1. The connection runs in a web worker. The worker holds a cache for each
   viewport: the rows in view, and the buffer either side.
2. `ConnectionManager`, on the main thread, starts the worker and passes each
   message from it to the right data source.
3. `VuuDataSource` passes rows to its subscriber, and emits events.

So scrolling within the buffer is answered by the worker, with no request to the
server, and updates to buffered rows that are out of view never reach the main
thread.

## Changes are confirmed by the server

Sorting, filtering and grouping happen on the server, so new rows arrive a
moment after you set the config. A sort or filter appears in
`dataSource.config` straight away. A change to `groupBy` is different: the data
source emits `config` twice, first with `confirmed` set to `false`, then with
`true` when the first rows arrive. Use this to show that a slow grouping is in
progress:

```tsx
dataSource.on("config", (config, range, confirmed) => {
  setPending(confirmed === false);
});
```

## Pausing

A data source that nobody can see should not use the connection. There are two
ways to pause one:

| Method               | Server                          | Cost to restart                 | Use it when                       |
| -------------------- | ------------------------------- | ------------------------------- | --------------------------------- |
| `suspend`, `resume`  | Still sends updates, to the worker | None: the worker has the rows | The component is moving in a layout |
| `disable`, `enable`  | Stops sending updates           | The server sends the rows again | The component is hidden, in a tab |

A suspended data source is disabled after three seconds. A `Table` suspends its
data source when it unmounts and resumes it when it mounts, so tabs and
drag-and-drop layouts need no code. To change the delay, or to stop a suspended
data source from being disabled:

```tsx
new VuuDataSource({
  table,
  suspenseProps: { escalateToDisable: true, escalateDelay: 10_000 },
});
```

## Lost connections

When the connection drops:

- Each data source clears its rows. It stays subscribed, and keeps its config.
- Data sources on [session tables](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/SessionTables.md) get a
  `subscribe-failed` message. The server discards session tables when the
  connection closes, so an edit in progress is lost.

When the application connects again, the data sources subscribe again by
themselves, with the same columns, sort, filter and range: the ones in use
first, then any that are disabled or suspended, two seconds later. Reconnecting,
and telling the user about it, are up to the application: see
[Reconnecting](https://finos.github.io/vuu/ui-docs/Docs/GettingStarted/ConnectingToAServer.md#reconnecting).

## Calling the server

`rpcRequest` calls a function on the server for this viewport, and `menuRpcCall`
runs an item from its menu. See
[RPC, menus and actions](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/RPCAndMenus.md). For calls that
don't belong to a viewport, such as listing the server's tables, use the server
API from `useData()`, as in [Providing data to an app](https://finos.github.io/vuu/ui-docs/Docs/DataSources/ProvidingData.md).
