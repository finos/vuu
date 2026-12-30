# Ticking data

Every chart here updates as its data source does, with nothing to switch on. This page covers charts of data that keeps growing, such as trades, and how to keep a busy chart fast.

## Show the latest rows

A chart reads rows from the start of its data source, up to `maxRows`. New trades usually arrive at the end. So once a table has more than `maxRows` rows, **a chart of it stops moving**: the new rows are all past the part it reads.

To follow the latest rows, sort the data source newest first:

```tsx
export const LatestTrades = () => {
  const [count, setCount] = useState("100");
  const trades = useSimulatedTrades();
  const dataSource = useMemo(() => {
    trades.sort = { sortDefs: [{ column: "time", sortType: "D" }] };
    return trades;
  }, [trades]);

  return (
    <>
      <ToggleButtonGroup
        aria-label="Trades to show"
        onChange={(evt) => setCount(evt.currentTarget.value)}
        value={count}
      >
        <ToggleButton value="50">50</ToggleButton>
        <ToggleButton value="100">100</ToggleButton>
        <ToggleButton value="300">300</ToggleButton>
      </ToggleButtonGroup>
      <CartesianChart
        dataSource={dataSource}
        maxRows={Number(count)}
        series={[
          {
            type: "line",
            columnName: "price",
            markLines: [{ value: "last", label: "Last" }],
          },
        ]}
        style={{ height: 300 }}
        xAxis={{ columnName: "time", type: "time" }}
      />
    </>
  );
};
```

Each new trade becomes the first row, and the oldest drops out of the chart. `maxRows` is the length of the window.

With a `VuuDataSource`, pass the sort when you create it:

```tsx
new VuuDataSource({
  columns: ["time", "price"],
  sort: { sortDefs: [{ column: "time", sortType: "D" }] },
  table,
});
```

Use `type: "time"` for the x axis. It puts the points in time order, so the line still runs left to right. A category axis keeps the order of the rows, and the newest would be on the left. `CandlestickChart` always puts its bars in time order.

### A window of time

`maxRows` counts rows, so a busy minute covers less time than a quiet one. For a fixed period, such as today, filter the data source on its time column, and set `maxRows` high enough to hold that period. The filter doesn't move by itself. To follow the clock, set a new one from a timer.

Some tables need neither. If the server already keeps only recent rows, as a table of price bars might, the chart can show the whole table.

## Keep it fast

However many updates arrive, a chart redraws at most once per frame. Each redraw works through every row it holds, so the number of rows matters more than how often they tick.

- **Read fewer rows.** A chart 600 pixels wide can't show 10,000 separate points. Filter, lower `maxRows`, or have the server aggregate.
- **Ask for only the columns you draw.** A change in a column the chart doesn't use still costs a redraw.
- **Keep the canvas renderer.** It's the default, and faster than `renderer="svg"` for ticking data.
- **Don't rebuild the chart.** Keep functions stable between renders, as explained in [When the chart is rebuilt](https://finos.github.io/vuu/ui-docs/Docs/Charts/ChartsFromDataSources.md#when-the-chart-is-rebuilt).

Changing `maxRows` while the chart is on screen makes it subscribe again, so treat it as a setting rather than something to change on every render.

## When a tick resets the view

Zoom in a `CartesianChart` or `CandlestickChart` is kept as data ticks. A treemap or sunburst that the user has zoomed into may return to the top when its values change. For data that ticks quickly, use one level of grouping, or show the detail in a Table beside it.
