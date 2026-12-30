# Charts from data sources

A chart takes a [data source](https://finos.github.io/vuu/ui-docs/Docs/DataSources.md), like a Table does. You name the columns to draw, and the chart subscribes, draws the rows and redraws them as they change.

## A first chart

```tsx
const { table } = getSchema("ChartTable");

export const FirstChart = () => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(
    () => new VuuDataSource({ columns: ["date", "price"], table }),
    [VuuDataSource],
  );

  return (
    <CartesianChart
      dataSource={dataSource}
      series={[{ type: "line", columnName: "price" }]}
      style={{ height: 300 }}
      xAxis={{ columnName: "date" }}
    />
  );
};
```

Three things to set on every `CartesianChart`:

- **`dataSource`:** where the rows come from. Include only the columns the chart uses.
- **`xAxis`:** the column along the x axis.
- **`series`:** what to draw. Each series is one column, drawn as a `line`, `area`, `bar` or `scatter`.

A chart needs a height. It fills its container in both directions by default, so set a height on the chart, as here, or on its parent.

## Each chart needs its own data source

A data source has one subscriber. To show the same rows in a chart and a Table, or in two charts, create a data source for each, with the same `table` and filter.

Keep the data source in a `useMemo`, as you would for a Table. The chart subscribes when it mounts and unsubscribes when it unmounts.

`Chart`, the [chart with exclusions](https://finos.github.io/vuu/ui-docs/Docs/Charts/Interaction.md), is different. It suspends its data source when it unmounts, so a view that switches between a Table and a `Chart` can use one data source for both, as long as only one is mounted at a time.

## How rows become points

Each row gives one point per series. The x axis `type` decides where it goes:

| `type`                 | The x column holds                | Order of the points                  |
| ---------------------- | --------------------------------- | ------------------------------------ |
| `"category"` (default) | Text, such as a sector            | The order of the data source's rows  |
| `"time"`               | Timestamps, in epoch milliseconds | By time, whatever order rows are in  |
| `"value"`              | Numbers                           | By value, whatever order rows are in |

With a category axis, sort the data source to sort the chart.

**A chart reads the first 1,000 rows of its data source.** Any others are left out, with no warning. If you have more, filter the data, sort it so that the rows you want come first, or raise `maxRows`. See [Ticking data](https://finos.github.io/vuu/ui-docs/Docs/Charts/TickingData.md).

## Several series

Each series has its own column, name, colour and type. To give one its own scale, add a second y axis and point the series at it:

```tsx
export const PriceAndVolume = () => {
  const { barsDataSource } = useSimulatedBars();
  return (
    <CartesianChart
      dataSource={barsDataSource}
      series={[
        { type: "line", columnName: "close", name: "Price" },
        {
          type: "bar",
          columnName: "volume",
          name: "Volume",
          color: "palette-5",
          yAxisIndex: 1,
        },
      ]}
      style={{ height: 320 }}
      xAxis={{ columnName: "start", type: "time" }}
      yAxes={[{ scale: true }, { position: "right", max: 60_000 }]}
    />
  );
};
```

`yAxisIndex` is a position in `yAxes`. By default an axis includes zero if the chart has any bars. `scale: true` lets the price axis start near the lowest price instead. The volume axis has a `max` well above the data, which keeps the bars low and the price easy to read.

A series can also use fewer rows than the chart, or different ones:

- **`where`:** only the rows that match, such as `{ side: "BUY" }`. It can also be a function of the row and the column map.
- **`dataSource`:** rows from another data source, such as fills over a price line. If its x column has another name, set `xColumnName`.

`where` picks from the rows the chart has already read. To reduce what is sent from the server, filter the data source.

## Totals

Several rows often share a category, such as the positions in one sector. Set `aggregation` to combine them into one point: `sum`, `avg`, `min`, `max`, `count` or `last`. There's an example in [Chart types](https://finos.github.io/vuu/ui-docs/Docs/Charts/ChartTypes.md#cartesian-charts).

The chart adds up only the rows it has read, so **a total over more than `maxRows` rows is wrong**. For a large table, have the server do it: group the data source, and chart the groups.

```tsx
const dataSource = useMemo(
  () =>
    new VuuDataSource({
      aggregations: [{ column: "notional", aggType: 1 }], // 1 is sum
      columns: ["sector", "notional"],
      groupBy: ["sector"],
      table,
    }),
  [VuuDataSource],
);
```

Each group arrives as one row, so the chart doesn't need `aggregation`. This works with a Vuu server. The in-browser data source ignores `aggregations` passed when it is created, so there you'll see the categories but no values.

## When the chart is rebuilt

When only the data changes, the chart updates its points and leaves everything else alone. When its props change, the chart is rebuilt, and any zoom is lost.

Props are compared by value, so you can write `series` and `xAxis` inline, as these examples do. Functions can't be compared that way. If you pass a `where` function, a formatter or an ECharts callback, define it outside the component or wrap it in `useCallback`. Otherwise the chart is rebuilt every time its parent renders.
