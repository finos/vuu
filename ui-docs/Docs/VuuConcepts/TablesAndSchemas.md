# Tables, modules and schemas

A Vuu server holds its data in tables, and groups its tables into modules. The
UI names a table by its module and table name, and asks the server for the
table's schema to know its columns.

## Modules

A module is a unit of server functionality: a set of tables, the providers that
fill them, and the RPC services and menus that act on them. Each module has a
name that is unique on the server, such as `SIMUL` or `BASKET`. See
[Modules](https://vuu.finos.org/desktop/docs/providers_tables_viewports/modules)
in the server docs.

## Tables

The UI names a table with a `VuuTable`, from `@vuu-ui/vuu-protocol-types`:

```ts
type VuuTable = {
  module: string;
  table: string;
};

const instruments: VuuTable = { module: "SIMUL", table: "instruments" };
```

To the UI, every table looks the same: rows with a key and a fixed set of
columns. On the server there are several kinds:

- **Simple tables**, filled by a provider from a data feed or a database.
- **Join tables**, which join two or more tables on a key, so a blotter can show
  orders with their prices. The UI subscribes to a join table like any other.
- **Session tables**, which belong to one user's connection and last only as
  long as it. See [Session tables](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/SessionTables.md).

See [Tables](https://vuu.finos.org/desktop/docs/providers_tables_viewports/tables)
in the server docs.

## Schemas

A table's schema lists its columns, each with a name and a data type, and names
its key column:

```ts
interface TableSchema {
  columns: SchemaColumn[];
  key: string;
  table: VuuTable;
}

interface SchemaColumn {
  name: string;
  serverDataType: VuuColumnDataType;
  editable?: boolean;
  required?: boolean;
}
```

Ask the server for its tables and their schemas with the server API, from
`useData()`:

```tsx
import { useData } from "@vuu-ui/core";

const { getServerAPI } = useData();

const serverAPI = await getServerAPI();
const { tables } = await serverAPI.getTableList();
const schema = await serverAPI.getTableSchema({
  module: "SIMUL",
  table: "instruments",
});
```

The `columns` of a schema can be used directly as the columns of a `Table`, as
the [Table guide](https://finos.github.io/vuu/ui-docs/Docs/Table/GettingStarted.md) shows.

## Data types

Every column has a server data type. The UI uses it to choose a column's
alignment, formatting and cell renderer, so give one to every column you
describe yourself, as `serverDataType` in a `ColumnDescriptor`.

| Server data type                                     | Holds                                                                 |
| ---------------------------------------------------- | --------------------------------------------------------------------- |
| `string`, `char`                                     | Text.                                                                 |
| `int`, `double`                                      | Numbers.                                                              |
| `long`                                               | Whole numbers too large for JavaScript numbers, sent as strings.      |
| `scaleddecimal2`, `scaleddecimal4`, `scaleddecimal6`, `scaleddecimal8` | Decimals with a fixed number of places, sent as strings. |
| `boolean`                                            | True or false.                                                        |
| `epochtimestamp`, `epochtimestampnano`               | Times, as milliseconds or nanoseconds since 1970. See [Dates and times](https://finos.github.io/vuu/ui-docs/Docs/DateTime.md). |

## Local tables

The test modules in `@vuu-ui/vuu-data-test`, `SIMUL`, `BASKET` and `TEST`,
serve tables with the same names and schemas as the example server, from the
browser. Inside a `LocalDataSourceProvider`, `getTableList` and
`getTableSchema` answer from those modules, so code written against the server
API runs with no server. See
[Developing without a server](https://finos.github.io/vuu/ui-docs/Docs/DataSources/LocalDevelopment.md).
