# Data sources

A data source supplies the rows behind a component. A `Table`, a chart or a
component of your own subscribes to one, tells it which rows are in view, and
receives those rows and their updates. The component doesn't know whether the
rows come from a Vuu server or from the browser.

Read [Viewports](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/Viewports.md) first: a data source is the
UI's side of a viewport.

- [The DataSource interface](https://finos.github.io/vuu/ui-docs/Docs/DataSources/TheDataSource.md): subscribing, range, config,
  events, and a component that reads a data source without a `Table`.
- [Remote data](https://finos.github.io/vuu/ui-docs/Docs/DataSources/RemoteData.md): `VuuDataSource`, the connection and worker
  behind it, and what happens when the connection drops.
- [Local data](https://finos.github.io/vuu/ui-docs/Docs/DataSources/LocalData.md): array, JSON and tree data sources.
- [Providing data to an app](https://finos.github.io/vuu/ui-docs/Docs/DataSources/ProvidingData.md): the data context, and
  switching between server and local data.
- [Developing without a server](https://finos.github.io/vuu/ui-docs/Docs/DataSources/LocalDevelopment.md): the test
  modules, and writing your own.
- [Typing rows and columns](https://finos.github.io/vuu/ui-docs/Docs/DataSources/TypingRowsAndColumns.md): what TypeScript knows
  about a row, and how values arrive for each data type.

## Which data source?

| You have                                          | Use                                                                      |
| ------------------------------------------------- | ------------------------------------------------------------------------ |
| A table on a Vuu server                           | `VuuDataSource`, taken from `useData()`                                  |
| A fixed set of rows in the browser                | `ArrayDataSource`                                                        |
| A JSON document to explore                        | `JsonTable`, which creates a `JsonDataSource`                            |
| A tree of items, such as navigation               | `TreeTable`, which creates a `TreeDataSource`                            |
| A server table, but no server to develop or test against | `VuuDataSource` from `useData()`, inside a `LocalDataSourceProvider` |

The [Data sources examples](https://finos.github.io/vuu/ui-docs/DataSources.md) show loading, paging and
the test modules' tables.
