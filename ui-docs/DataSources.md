# Data sources examples

Examples of the data behind a component: the `DataSource` a `Table` subscribes
to, local data from the test modules, remote data from a Vuu server, loading and
paging, and typed rows. Each example shows its data in a `Table`; for the Table
itself, see the [Table examples](https://finos.github.io/vuu/ui-docs/Table.md). The
[Data sources guide](https://finos.github.io/vuu/ui-docs/Docs/DataSources.md) explains how to use them.

Packages: `@vuu-ui/core`, `@vuu-ui/vuu-data-local`, `@vuu-ui/vuu-data-remote`,
`@vuu-ui/vuu-data-test`, `@vuu-ui/vuu-data-types`.

| Example     | What it shows                                                                                |
| ----------- | -------------------------------------------------------------------------------------------- |
| TestModules | A table for each test module (SIMUL, BASKET, TEST, CLICKHOUSE): the local data you can develop against without a Vuu server |
| DataLoading | A data source that starts empty, and a Table remounted while its subscription is pending      |
| Paging      | Paging through rows, with an array data source and with a Vuu data source                    |
| TypedTable  | Columns and types from a table schema, with the data source class taken from `useData()`, here backed by `LocalDataSourceProvider` |
