# Typing rows and columns

A table's columns are known at run time, when its schema arrives from the
server. TypeScript can't check column names or the types of their values for
you, so this page covers what you do know about a row, and how to narrow it.

## The types

| Type               | Package                    | What it describes                                                        |
| ------------------ | -------------------------- | ------------------------------------------------------------------------ |
| `TableSchema`      | `@vuu-ui/vuu-data-types`   | A server table: its columns, their data types, and its key column.       |
| `SchemaColumn`     | `@vuu-ui/vuu-data-types`   | One column in a schema: `name` and `serverDataType`.                     |
| `ColumnDescriptor` | `@vuu-ui/vuu-table-types`  | One column in a `Table`: a schema column, plus how to show it.           |
| `DataSourceRow`    | `@vuu-ui/vuu-data-types`   | A row as the data source sends it: an array.                             |
| `DataRow`          | `@vuu-ui/vuu-table-types`  | A row as a `Table` hands it to you: an object, read by column name.      |

## Columns

A schema column is a valid `ColumnDescriptor`, so a schema's columns can be used
as they are, or extended:

```tsx
const columns: ColumnDescriptor[] = schema.columns.map((column) =>
  column.name === "price"
    ? { ...column, align: "right", width: 120 }
    : column,
);
```

Keep the `serverDataType`. A `Table` uses it to align, format and filter the
column. If a column needs showing as something else, such as a `long` that holds a
time, set `type` as well. See [Columns](https://finos.github.io/vuu/ui-docs/Docs/Table/Columns.md).

A data source takes column names, not descriptors. `toColumnName`, from
`@vuu-ui/vuu-utils`, converts them:

```tsx
new VuuDataSource({ columns: schema.columns.map(toColumnName), table });
```

## Rows

Event handlers, cell renderers and row class names are given a `DataRow`. Read a
column by name:

```tsx
const handleSelect: TableRowSelectHandler = (row) => {
  if (row) {
    console.log(row.key, row.ric, row.price);
  }
};
```

A `DataRow` also has `key`, `index`, `isSelected`, `isLeaf`, `isExpanded`,
`depth` and `childCount`. A column with one of these names can't be read. Rows
are read only, and a column that isn't subscribed is `undefined`, with a warning
in the console. Use `row.hasColumn("price")` to check first.

If you subscribe to a data source yourself, you get a `DataSourceRow`, an array
of ten metadata values followed by the column values. Convert it with
`dataRowFactory`, from `@vuu-ui/vuu-table`, as
[The DataSource interface](https://finos.github.io/vuu/ui-docs/Docs/DataSources/TheDataSource.md#subscribe) shows. Don't count on
a column being at a fixed position: a data source may subscribe to more columns
than you asked for.

## Values

Every value is typed as `VuuRowDataItemType`, which is
`string | number | boolean`. The value you get depends on the column's data type:

| Server data type                        | Arrives as                                            | In a `DataRow`                        |
| --------------------------------------- | ----------------------------------------------------- | ------------------------------------- |
| `string`, `char`                        | `string`                                              | The same                              |
| `boolean`                               | `boolean`                                             | The same                              |
| `int`, `double`                         | `number`                                              | The same                              |
| `long`                                  | `string`, since it may be too large for a number      | The same                              |
| `scaleddecimal2` to `scaleddecimal8`    | `string` of digits, with no decimal point             | `string`, with its decimal point      |
| `epochtimestamp`                        | `number` of milliseconds                              | The same                              |

For `epochtimestampnano`, see [Dates and times](https://finos.github.io/vuu/ui-docs/Docs/DateTime/Columns.md).

So `long` and scaled decimal values need converting before any arithmetic:
`Number(row.quantity)`. Without it, `+` joins two of them as text. The local test
modules hold some `long` values as numbers, so convert even if it seems to work
without.

The server has no `null`. A cell with no value arrives as an empty string.

## Your own row type

Where a component works with one known table, describe its rows once, and convert
at the edge:

```ts
import type { DataRow } from "@vuu-ui/vuu-table-types";

interface Instrument {
  ric: string;
  currency: string;
  lotSize: number;
}

export const toInstrument = (row: DataRow): Instrument => ({
  ric: String(row.ric),
  currency: String(row.currency),
  lotSize: Number(row.lotSize),
});
```

Prefer this to casting with `as`. A cast hides the difference between a `long`
and a number, and a `DataRow` only has the columns that are subscribed.

Type your table names too, so that a misspelt one is caught:

```ts
import type { VuuTable } from "@vuu-ui/vuu-protocol-types";

export const tables = {
  instruments: { module: "SIMUL", table: "instruments" },
  orders: { module: "SIMUL", table: "orders" },
} satisfies Record<string, VuuTable>;

new VuuDataSource({ table: tables.instruments });
```
