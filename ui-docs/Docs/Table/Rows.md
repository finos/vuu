# Rows

This page covers the row itself: how to read its values, how to keep some rows fixed above the rest, and how to show rows as a tree.

## The row object

Cell renderers, row class name generators and handlers such as `onSelect` all receive a row as a `DataRow`. Read a value by column name:

```ts
const price = dataRow.price as number;
```

It also describes the row:

| Property     | What it holds                                                    |
| ------------ | ---------------------------------------------------------------- |
| `key`        | The row's key, which stays the same when the row moves.          |
| `index`      | The row's position in the data as sorted, filtered and grouped.  |
| `isSelected` | Whether the row is selected.                                     |
| `isLeaf`     | `false` for a group row, and for a tree row with children.       |
| `isExpanded` | Whether a group or tree row is open.                             |
| `depth`      | The row's level in a group or tree, from 1. `0` for other rows.                   |
| `childCount` | The number of rows below a group or tree row.                    |

Only columns the data source subscribes to have a value. Use `dataRow.hasColumn("name")` to check for one that may be missing.

Identify a row by its `key`, never its `index`. The index changes whenever the data is sorted, filtered or added to.

## Pinned rows

`pinnedRows` keeps a few rows fixed above the scrolling body, such as a user's favourites or a benchmark to compare with. Pass the keys of the rows to pin. The Table does the rest:

- It creates a second data source for the pinned rows, on the same Vuu table as `dataSource`, and removes those rows from `dataSource`, so each row appears once.
- Pinned rows share everything with the body: columns, widths, pinned columns, horizontal scroll, cell renderers, row class names, hover and selection styles.
- Pinned rows follow the body's sort, and stay flat when the body is grouped.
- The user's filter does not apply to pinned rows. A pinned row stays visible whatever the filter.

Select a row, then pin or unpin it:

```tsx
type SelectedRow = { area: TableRowArea; key: string };

export const PinnedRows = () => {
  const { VuuDataSource } = useData();
  const [keys, setKeys] = useState(["AAOP.N", "AAOT.PA"]);
  const [selected, setSelected] = useState<SelectedRow>();

  const dataSource = useMemo(
    () => new VuuDataSource({ table: pinnedRowsSchema.table }),
    [VuuDataSource],
  );

  const handleSelect: TableRowSelectHandler = (dataRow, area = "body") =>
    setSelected(dataRow ? { area, key: dataRow.key } : undefined);

  const isPinned = selected?.area === "pinned";

  const togglePinned = () => {
    if (selected) {
      setKeys((keys) =>
        isPinned
          ? keys.filter((key) => key !== selected.key)
          : keys.concat(selected.key),
      );
      setSelected(undefined);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <Button
        disabled={selected === undefined}
        onClick={togglePinned}
        style={{ alignSelf: "flex-start" }}
      >
        {isPinned ? "Unpin row" : "Pin row"}
      </Button>
      <Table
        config={pinnedRowsConfig}
        dataSource={dataSource}
        height={300}
        onSelect={handleSelect}
        pinnedRows={{ keys }}
        selectionModel="single"
        width="100%"
      />
    </div>
  );
};
```

| `pinnedRows` property | Default                  | Description                                                                                    |
| --------------------- | ------------------------ | ---------------------------------------------------------------------------------------------- |
| `keys`                |                          | Values of `keyColumn` for the rows to pin. An empty array means no pinned area.                |
| `keyColumn`           | the table schema's key   | The column that `keys` refer to.                                                               |
| `maxPinnedRows`       | `5`                      | Keys beyond this limit are ignored, and those rows stay in the body.                           |
| `maxVisibleRows`      | `maxPinnedRows`          | With more pinned rows than this, the pinned area scrolls on its own.                           |

How it works, and what to expect:

- **A Vuu table is required.** Pinned rows are fetched with a second `VuuDataSource`, created with the `VuuDataSource` class from `useData`. A data source without a `table`, such as `ArrayDataSource`, shows no pinned rows.
- **Exclusion uses the base filter.** Pinned rows are removed from `dataSource` by adding `ric != "A" and ric != "B"` to its `baseFilter`, combined with any base filter you set. The user's own filter is untouched, and filter UI never shows the exclusion.
- **Row counts.** Row counts reported for `dataSource`, for example by `DataSourceStats`, cover the body only. Use `onPinnedRowCountChange` to get the number of pinned rows.
- **One selection.** Selecting a pinned row clears the body selection, and the other way round. `onSelect`, `onSelectionChange` and `onRowClick` receive a second argument, `"pinned"` or `"body"`, saying where the row is.
- **Keyboard.** Arrow keys move between pinned and body rows, keeping the column. **Home**, **End**, **PageUp** and **PageDown** treat the two as one list. Pinned rows have `aria-rowindex` values between the header rows and the body rows.
- **Not supported on pinned rows:** dragging rows and cell block selection. Pinned rows are not shown with `showPaginationControls`.

### Best practices

- Pin only a handful of rows. Pinned rows are not virtualized, and every pinned row takes space from the body.
- Keep `keys` in state, and pass a new array when the set changes. The Table compares keys by value, so an equal array doesn't cause any work.

## Tree rows

Rows can form a hierarchy in three ways. Choose by where the hierarchy comes from:

| The hierarchy comes from                            | Use                                                                                          |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Rows that share a value, such as orders by currency | [Grouping](https://finos.github.io/vuu/ui-docs/Docs/Table/SortingAndGrouping.md#grouping). Group rows are totals, not rows of data.   |
| Nested data in the browser, such as a menu          | `TreeTable`. See [Local data](https://finos.github.io/vuu/ui-docs/Docs/DataSources/LocalData.md#treedatasource).            |
| A column that holds the key of each row's parent    | The `tree` option of the data source, described here.                                        |

With the `tree` option, every row is a real row with its own values, whether or not it has children. This suits limits or positions held at firm, desk and book level:

```tsx
const treeSchema = getSchema("TestTree");

const treeConfig: TableConfig = {
  columns: [
    { name: "name", label: "Name", width: 220 },
    { name: "maxQuantity", label: "Max quantity", type: "number" },
    { name: "maxNotional", label: "Max notional", type: "number", width: 120 },
  ],
  rowSeparators: true,
};

export const TreeRows = () => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        table: treeSchema.table,
        tree: { parentColumn: "parentId", openDepth: 2 },
      }),
    [VuuDataSource],
  );

  return (
    <Table
      config={treeConfig}
      dataSource={dataSource}
      height={300}
      width={480}
    />
  );
};
```

- **parentColumn** is the column that holds the key of the parent row.
- **openDepth** is the number of levels open at the start.

The first visible column shows the tree, with an indent and a toggle. Users open and close a row by clicking it there, or with **Shift+ArrowRight** and **Shift+ArrowLeft** when the cell has focus. A data source can have `tree` or `groupBy`, not both.

> The `tree` option is experimental, and works only with the local test modules. The Vuu server doesn't support it yet.

## Styling rows

To style whole rows by their data, for example to tint filled orders, use a [row class name generator](https://finos.github.io/vuu/ui-docs/Docs/Table/Styling.md#row-class-names).

## Next steps

- React to users choosing rows in [Selection](https://finos.github.io/vuu/ui-docs/Docs/Table/Selection.md).
- Add buttons that act on a row in [Cell renderers](https://finos.github.io/vuu/ui-docs/Docs/Table/CellRenderers.md#row-actions).
- See more in the [Table examples](https://finos.github.io/vuu/ui-docs/Table.md), under **Rows**.
