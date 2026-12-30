# Calculated columns

A calculated column is a column the UI adds to a viewport, whose value the
server calculates from other columns in the same row. A user can add a
notional column, price times quantity, to a table of orders without any change
on the server.

## Defining one

A calculated column is a column name in three parts, separated by colons:

```text
name:type:=expression
```

For example:

```text
notional:double:=price*quantity
openEur:boolean:=and(ccy="EUR",openQty>2000)
```

- **name**: the column's name in the UI. The server sends its values under
  this name.
- **type**: its [server data type](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/TablesAndSchemas.md#data-types), such
  as `double`, `long`, `string` or `boolean`.
- **expression**: how to calculate it, from other columns of the row.

Add it to a data source's `columns` like any other column, and to the `Table`
config's columns to show it:

```tsx
const notional = "notional:double:=price*quantity";

dataSource.columns = [...dataSource.columns, notional];

const config: TableConfig = {
  columns: [
    ...columns,
    { name: notional, serverDataType: "double", label: "Notional" },
  ],
};
```

Because the definition is the column's name, it is saved with the table config
and the data source config, and the column comes back when they are restored.

## Expressions

An expression uses column names, numbers, strings in double quotes, `true` and
`false`, the operators `+ - * /` and `= > <`, brackets, and these functions:

| Category | Functions                                                                         |
| -------- | --------------------------------------------------------------------------------- |
| Text     | `concatenate`, `contains`, `ends`, `left`, `len`, `lower`, `replace`, `right`, `starts`, `text`, `upper` |
| Numbers  | `abs`, `max`, `min`, `sum`                                                        |
| Logic    | `and`, `or`, `if(condition, then, else)`                                           |

The expression editor also accepts `>=`, `<=` and `!=`, and suggests `round`,
but the server doesn't evaluate these yet. Use `>`, `<` and `=`, combined with
`or`.

See [Calculated columns](https://vuu.finos.org/desktop/docs/ui/calculated_columns)
in the server docs for each function and how nulls are handled.

## Letting users add them

`@vuu-ui/vuu-table-extras` has a `CalculatedColumnPanel`, with an expression
editor that suggests column and function names as the user types. The table
settings panel shows it when created with `allowCreateCalculatedColumn`. When
the user saves a calculated column, `useTableConfig` adds it to the table and
the data source, and calls its `onTableConfigChange` with the change type
`calculated-column-added`. See
[Calculated columns](https://finos.github.io/vuu/ui-docs/Docs/Table/CalculatedColumns.md) in the Table guide.

The [Table examples](https://finos.github.io/vuu/ui-docs/Table.md) include a table with calculated
columns, the expression editor, and the settings panel that creates them.

## Server only

Calculated columns are calculated by the server. Local data sources, and the
test modules in `@vuu-ui/vuu-data-test`, don't calculate them.
