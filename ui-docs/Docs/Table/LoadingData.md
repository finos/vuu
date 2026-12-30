# Loading data

A `Table` never loads a whole dataset. It asks its data source for the rows in view, and asks again as the user scrolls. This is why the same Table works for thirty rows or a hundred million.

This page covers how the Table asks for rows, how to show a large dataset and how to scroll from code. To choose and create a data source, see the [Data sources guide](https://finos.github.io/vuu/ui-docs/Docs/DataSources.md).

## Large datasets

The Table is virtualized in both directions:

- **Rows:** only the rows in view, and a few either side, are in the DOM.
- **Columns:** with many columns, those outside the horizontal scroll position, plus a small buffer, are not rendered.

This table has 100,000 rows. Scroll it, and watch the range change.

```tsx
const useLargeDataSource = () =>
  useMemo(
    () =>
      new ArrayDataSource({
        columnDescriptors: stockColumns,
        data: generateStockData(100_000),
        keyColumn: "ric",
      }),
    [],
  );

export const LargeDataset = () => {
  const dataSource = useLargeDataSource();
  const [range, setRange] = useState<VuuRange>({ from: 0, to: 0 });

  useEffect(() => {
    const handleRange = ({ from, to }: VuuRange) => setRange({ from, to });
    dataSource.on("range", handleRange);
    return () => {
      dataSource.removeListener("range", handleRange);
    };
  }, [dataSource]);

  return (
    <div className="docs-loading-data">
      <Table config={config} dataSource={dataSource} height={350} width={680} />
      <div aria-live="polite">
        {`Rows in view: ${range.from.toLocaleString()} to ${range.to.toLocaleString()}, of 100,000`}
      </div>
    </div>
  );
};
```

With `VuuDataSource`, only the rows in the range are sent over the network, so the table opens and scrolls as quickly with millions of rows as with a few hundred. `ArrayDataSource` holds every row in the browser. The Table is just as fast, but the rows have to be loaded and kept in memory first.

### Best practices

- Keep large or live data on the server, and use `VuuDataSource`. Use `ArrayDataSource` for small and medium datasets that are already in the browser.
- Don't wrap the Table in a scrolling container. The Table does its own scrolling, and virtualization only works when it does.
- Create the data source once, with `useMemo`. A new data source on every render starts a new subscription every time.

## How the range works

When the Table first renders, it measures its height, works out how many rows fit, and subscribes to the data source with that range. Each time the user scrolls to a new first row, the Table sets a new range.

`renderBufferSize` adds rows above and below the visible ones. They are fetched and rendered along with the rest, so they are ready when the user scrolls a short way. The `range` event of the data source reports only the rows in view, without the buffer. The Table always uses a buffer of at least 5 rows, so smaller values have no effect. Try 10 to 20 if users see gaps while they scroll a remote table. A larger buffer means more rows to render on every update.

If the user scrolls faster than the rows arrive, the rows not yet loaded are blank until they do.

A server can limit how far into a table users can scroll. The Table then stops at that limit, even though the data source reports the full row count. To reach rows beyond it, the user sorts, filters or groups.

## Choosing columns

A data source sends only the columns it subscribes to. Pass just the columns you need in `columns` when you create a `VuuDataSource`. Fewer columns means smaller updates from the server.

Every column in the Table's `config` must be one the data source subscribes to. When users can add columns, use [`useTableConfig`](https://finos.github.io/vuu/ui-docs/Docs/Table/ColumnSettings.md), which keeps the two in step.

## Scrolling from code

Pass a ref as `scrollingApiRef` to scroll the Table from code, for example from a "go to row" box:

```tsx
export const ScrollToRow = () => {
  const dataSource = useLargeDataSource();
  const scrollingApi = useRef<ScrollingAPI>(noScrolling);
  const [rowNumber, setRowNumber] = useState("50000");

  return (
    <div className="docs-loading-data">
      <div className="docs-loading-data-controls">
        <Input
          bordered
          inputProps={{ "aria-label": "Row number", inputMode: "numeric" }}
          onChange={(evt) =>
            setRowNumber((evt.target as HTMLInputElement).value)
          }
          value={rowNumber}
        />
        <Button
          onClick={() => {
            const index = Number.parseInt(rowNumber, 10);
            if (!Number.isNaN(index)) {
              scrollingApi.current.scrollToIndex(index);
            }
          }}
        >
          Go to row
        </Button>
      </div>
      <Table
        config={config}
        dataSource={dataSource}
        height={350}
        scrollingApiRef={scrollingApi}
        width={680}
      />
    </div>
  );
};
```

`scrollToIndex` makes the row the first in view, or as near to that as it can for the last rows. It does nothing if the row is already fully in view. The index is the row's position, from 0, in the data as currently sorted, filtered and grouped.

`noScrolling` gives the ref a safe starting value, so a call before the Table has rendered does nothing.

> `ScrollingAPI` also has a `scrollToKey` method. It isn't implemented yet, and does nothing.

## Following new rows

For rows that arrive over time, like a log or a blotter of fills, set `followNewRows`. The Table opens at its last row. While it is scrolled to the end, it stays there as rows are added, so the newest row is always in view:

```tsx
import {
  buildDataColumnMapFromSchema,
  Table as LocalTable,
  TickingArrayDataSource,
} from "@vuu-ui/vuu-data-test";

const logRow = (id: number) => [id, `Order ${1000 + id} filled`];

/** A table that rows can be added to, and a data source that shows them. */
const useOrderLog = () =>
  useMemo(() => {
    const table = new LocalTable(
      logSchema,
      Array.from({ length: 40 }, (_, id) => logRow(id)),
      buildDataColumnMapFromSchema(logSchema),
    );
    const dataSource = new TickingArrayDataSource({
      columnDescriptors: logConfig.columns,
      keyColumn: "id",
      table,
    });
    return { dataSource, table };
  }, []);

export const FollowNewRows = () => {
  const { dataSource, table } = useOrderLog();
  const [follow, setFollow] = useState(true);

  const addRows = (count: number) => {
    for (let i = 0; i < count; i++) {
      table.insert(logRow(table.data.length));
    }
  };

  return (
    <div className="docs-loading-data">
      <div className="docs-loading-data-controls">
        <Button onClick={() => addRows(1)}>Add a row</Button>
        <Button onClick={() => addRows(10)}>Add 10 rows</Button>
        <Switch
          checked={follow}
          label="Follow new rows"
          onChange={(evt) => setFollow(evt.target.checked)}
        />
      </div>
      <Table
        config={logConfig}
        dataSource={dataSource}
        followNewRows={follow}
        height={300}
        width={400}
      />
    </div>
  );
};
```

The rows here come from a table in `@vuu-ui/vuu-data-test`, so the example can add them. In an app they come from the server.

- **Scrolled away from the end**, the Table stays where it is, so a user can read earlier rows while new ones arrive. Scrolling back to the end resumes following.
- **Resizing** the Table while it is at the end keeps the last row in view.
- **Sorting** decides which row is last. Follow new rows in a table sorted by arrival, for example by an id or timestamp ascending, or with no sort. Sorted newest first, new rows arrive at the top: leave `followNewRows` off.

## Paging

`showPaginationControls` replaces the vertical scroll bar with page controls. Don't use it yet: choosing a page changes the range of the data source, but the Table goes on showing the first page. Scrolling gives users the same access to the data without it.

## Next steps

- Find out why a table is slow in [Performance](https://finos.github.io/vuu/ui-docs/Docs/Table/Performance.md).
- Keep important rows in view with [pinned rows](https://finos.github.io/vuu/ui-docs/Docs/Table/Rows.md#pinned-rows).
- Size the Table by its container or by a number of rows in [Layout](https://finos.github.io/vuu/ui-docs/Docs/Table/Layout.md#sizing).
- Read how the server sees a range of rows in [Viewports](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/Viewports.md).
- See more in the [Data sources examples](https://finos.github.io/vuu/ui-docs/DataSources.md).
