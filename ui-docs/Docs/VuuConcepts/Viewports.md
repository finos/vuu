# Viewports

A viewport is one client's view of a server table: the rows it can see, and the
columns, sort, filter and grouping it wants. The server keeps a sorted,
filtered list of the table's keys for each viewport, and sends the client only
the rows in its range, and then only the rows that change.

In the UI, a viewport is a `VuuDataSource`. Subscribing creates the viewport on
the server; unsubscribing removes it. See
[Viewports](https://vuu.finos.org/desktop/docs/providers_tables_viewports/viewports)
in the server docs.

## Range

The `range` of a data source is the rows the component can see, such as rows
200 to 260. A `Table` sets it as the user scrolls.

The data source asks the server for a buffer of rows either side of the range,
100 by default. While the user scrolls within the buffer, the rows are already
in the browser and nothing is sent to the server. Only when the range nears the
edge of the buffer does the data source ask for more.

`size` is the number of rows in the viewport, after filtering. A `Table` uses it
to size its scrollbar.

## Columns, sort, filter and grouping

These are all done on the server. Set them on the data source, and it sends the
change to the server, which sends back the rows in their new order:

```tsx
dataSource.columns = ["ric", "description", "currency", "price"];

dataSource.sort = {
  sortDefs: [
    { column: "currency", sortType: "A" },
    { column: "price", sortType: "D" },
  ],
};

dataSource.setFilter({ column: "currency", op: "=", value: "USD" });

dataSource.groupBy = ["exchange", "currency"];
```

Or change several at once with `config`, which sends them together:

```tsx
dataSource.config = {
  ...dataSource.config,
  groupBy: ["exchange"],
  sort: { sortDefs: [{ column: "exchange", sortType: "A" }] },
};
```

- **Sort**: a list of columns, each ascending (`"A"`) or descending (`"D"`).
- **Filter**: an expression in the Vuu filter language, such as
  `currency = "USD" and price > 100`. The [Filtering guide](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterLanguage.md)
  covers the language and the filter components. See also
  [Filter and sort](https://vuu.finos.org/desktop/docs/providers_tables_viewports/filter_sort)
  in the server docs.
- **Group by**: a list of columns. The server returns one row for each group,
  which the user can open to see the rows inside it.

## Grouped rows and aggregation

When a viewport is grouped, each group row can show a summary of the rows
inside it, such as the total quantity. Ask for these with `aggregations`, a
list of columns and how to aggregate each:

```tsx
dataSource.aggregations = [
  { column: "quantity", aggType: 1 }, // sum
  { column: "price", aggType: 2 }, // average
];
```

| `aggType` | Aggregation |
| --------- | ----------- |
| 1         | Sum         |
| 2         | Average     |
| 3         | Count       |
| 4         | High        |
| 5         | Low         |
| 6         | Distinct    |

Open and close a group with `openTreeNode` and `closeTreeNode`, by row key or
row index. A `Table` does this when the user clicks a group row. See
[Trees](https://vuu.finos.org/desktop/docs/trees/trees) and
[Aggregates](https://vuu.finos.org/desktop/docs/trees/aggregates) in the server
docs.

## Selection

Selection belongs to the viewport too: the server holds which rows are
selected, and marks them in the rows it sends. A `Table` selects rows through
the data source, so a selection survives sorting, filtering and scrolling, and
[visual links](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/VisualLinks.md) and [menu actions](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/RPCAndMenus.md)
on the server know what the user selected. The
[Selection](https://finos.github.io/vuu/ui-docs/Docs/Table/Selection.md) page of the Table guide covers selection
in the UI.

## Rows

The data source hands each row to the component as an array: ten metadata
fields, followed by the column values in the order of `columns`.

| Index | Field         | Meaning                                         |
| ----- | ------------- | ----------------------------------------------- |
| 0     | Row index     | The row's position in the viewport.             |
| 1     | Render key    | A key the component uses to reuse DOM elements. |
| 2     | Is leaf       | False for a group row.                          |
| 3     | Is expanded   | For a group row, whether it is open.            |
| 4     | Depth         | How deeply the row is nested in groups.         |
| 5     | Child count   | For a group row, how many rows it holds.        |
| 6     | Row key       | The value of the table's key column.            |
| 7     | Is selected   | Whether the row is selected.                    |
| 8     | Timestamp     | When the row last changed.                      |
| 9     | Is new        | Whether the row is new since the last update.   |

Use the `metadataKeys` constants from `@vuu-ui/vuu-utils` rather than the
numbers: `row[metadataKeys.KEY]` is the row key. Most code never reads rows
directly: the `Table`, its cell renderers and the column descriptors do it.

## Lifecycle

| Method                       | What it does                                                                                  |
| ---------------------------- | --------------------------------------------------------------------------------------------- |
| `subscribe`                  | Creates the viewport on the server, and starts receiving rows.                                |
| `suspend`, `resume`          | Stop and restart passing rows to the component, for example while it is hidden in a tab. The viewport stays on the server. A data source suspended for more than a few seconds is disabled. |
| `disable`, `enable`          | Stop and restart the server sending updates for the viewport.                                 |
| `freeze`, `unfreeze`         | Stop and restart showing rows added after the freeze, so the user can read a busy table.      |
| `unsubscribe`                | Removes the viewport from the server.                                                         |

A `Table` subscribes when it mounts, and suspends the data source when it
unmounts. It never unsubscribes: see
[Dispose of it](https://finos.github.io/vuu/ui-docs/Docs/DataSources/TheDataSource.md#dispose-of-it) in the Data
sources guide.

## Local data sources behave the same

`ArrayDataSource`, and the test modules in `@vuu-ui/vuu-data-test`, do the same
range, sort, filter, grouping, aggregation, selection and freezing in the
browser. A component written against a `VuuDataSource` behaves the same with
local data, which is how the examples in this showcase run.
