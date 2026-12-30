# Footer and freezing

These components, from `@vuu-ui/vuu-table-extras`, sit around a Table. They tell users what they are looking at, and let them hold it still. Each one takes the same `dataSource` as the Table, and needs no other connection to it.

## Footer

`TableFooter` is a bar below the Table. Put `DataSourceStats` in it to show which rows are in view, how many there are, and how many are selected. Select some rows to see the count:

```tsx
const instruments = getSchema("instruments");

const instrumentsConfig: TableConfig = {
  columns: instruments.columns.slice(0, 5),
  rowSeparators: true,
};

export const WithFooter = () => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: instrumentsConfig.columns.map(toColumnName),
        table: instruments.table,
      }),
    [VuuDataSource],
  );
  const clearSelection = useCallback(() => {
    dataSource.select?.({ type: "DESELECT_ALL" });
  }, [dataSource]);

  return (
    <div className="docs-table-with-footer">
      <Table
        config={instrumentsConfig}
        dataSource={dataSource}
        height="auto"
        selectionModel="checkbox"
        width="100%"
      />
      <TableFooter>
        <DataSourceStats dataSource={dataSource} />
        <TableFooterTray>
          <Button appearance="transparent" onClick={clearSelection}>
            Clear selection
          </Button>
        </TableFooterTray>
      </TableFooter>
    </div>
  );
};
```

```css
.docs-table-with-footer {
  display: flex;
  flex-direction: column;
  height: 360px;
  --vuuMeasuredContainer-flex: 1 1 auto;
}
```

- The first child goes at the start of the footer. `TableFooterTray` puts its children at the end, or in the middle with `position="center"`.
- Lay the Table and footer out in a flex column. The footer has a fixed height, and the Table takes the rest.
- Change the footer's look with `--vuuTableFooter-height`, `--vuuTableFooter-background` and `--vuuTableFooter-borderTop`.

Good things for a footer tray are the buttons that [open the settings panel](https://finos.github.io/vuu/ui-docs/Docs/Table/ColumnSettings.md#opening-a-panel-from-a-button), and `ColumnSetTabs`.

### Row counts

`DataSourceStats` follows the data source, so the counts change as the user scrolls, filters and selects. With no rows, it shows **No Rows to display**.

| Prop              | Effect                                                                |
| ----------------- | --------------------------------------------------------------------- |
| `children`        | Shown only when rows are selected. Use it for actions on the selection. |
| `tooltrayActions` | Shown all the time, at the end.                                       |
| `showRowStats`    | `false` hides the counts and leaves just the actions.                 |

When the data is grouped, the count includes the group rows that are showing.

## Freezing

In a table that gains rows all the time, such as orders, the row a user is reading keeps moving. Freezing holds back new rows until the user is ready. Start the orders, then freeze:

```tsx
const orders = getSchema("parentOrders");

const ordersConfig: TableConfig = {
  columns: [
    { name: "id", label: "Order", serverDataType: "string", width: 120 },
    { name: "ric", label: "RIC", serverDataType: "string" },
    { name: "side", label: "Side", serverDataType: "string", width: 70 },
    { name: "quantity", label: "Quantity", serverDataType: "double" },
    { name: "price", label: "Price", serverDataType: "double" },
    { name: "status", label: "Status", serverDataType: "string" },
  ],
  rowSeparators: true,
};

export const WithFreezeControl = () => {
  const { VuuDataSource } = useData();
  const [receiving, setReceiving] = useState(false);
  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: [
          ...ordersConfig.columns.map(toColumnName),
          "idAsInt",
          "vuuCreatedTimestamp",
        ],
        sort: { sortDefs: [{ column: "idAsInt", sortType: "D" }] },
        table: orders.table,
      }),
    [VuuDataSource],
  );

  useEffect(() => {
    if (receiving) {
      dataSource.rpcRequest?.({
        params: {},
        rpcName: "startGeneratingNewOrders",
        type: "RPC_REQUEST",
      });
      return () => {
        dataSource.rpcRequest?.({
          params: {},
          rpcName: "stopGeneratingNewOrders",
          type: "RPC_REQUEST",
        });
      };
    }
  }, [dataSource, receiving]);

  return (
    <div className="docs-freeze">
      <div className="docs-freeze-toolbar">
        <Button onClick={() => setReceiving((isReceiving) => !isReceiving)}>
          {receiving ? "Stop new orders" : "Start new orders"}
        </Button>
        <FreezeControl dataSource={dataSource} newItemsLabel="New orders" />
      </div>
      <FrozenBanner dataSource={dataSource} />
      <Table
        config={ordersConfig}
        dataSource={dataSource}
        height={300}
        width="100%"
      />
    </div>
  );
};
```

```css
.docs-freeze {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.docs-freeze-toolbar {
  align-items: center;
  display: flex;
  justify-content: space-between;
}
```

- `FreezeControl` switches between **Freeze** and **Active**. While the table is frozen, it counts the rows added since. `newItemsLabel` is the text beside the count, and the default is "New Orders".
- `FrozenBanner` shows when the table was frozen. It shows nothing while the table is active.

Freezing only holds back new rows. Rows already in the table still update, and can still be sorted and filtered.

The count comes from a second subscription to the same table, so `FreezeControl` must be below a `DataProvider`, and the server table must have a `vuuCreatedTimestamp` column.

### From code

The components call methods of the data source, and you can too:

| Member              | What it does                                            |
| ------------------- | ------------------------------------------------------- |
| `freeze()`          | Freezes. Throws an error if it's already frozen.        |
| `unfreeze()`        | Shows the new rows. Throws an error if it isn't frozen. |
| `isFrozen`          | Whether it's frozen now.                                |
| `freezeTimestamp`   | When it was frozen.                                     |
| `"freeze"` event    | Sent on both changes, with `isFrozen` and the time.     |

### Best practices

- Sort a table that gains rows by time or id, newest first, so new rows arrive where users look.
- Always show that a table is frozen, with `FreezeControl` or `FrozenBanner`. Otherwise users may take old data for current.

## Next steps

- React to selected rows in [Selection](https://finos.github.io/vuu/ui-docs/Docs/Table/Selection.md).
- See more in the [Table examples](https://finos.github.io/vuu/ui-docs/Table.md), under **Tools**.
