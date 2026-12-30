# Chart types

Start from the question the user is asking:

| Question                                  | Chart                                       |
| ----------------------------------------- | ------------------------------------------- |
| How has this changed over time?           | `CartesianChart` with `line` or `area`      |
| How do these categories compare?          | `CartesianChart` with `bar`                 |
| How are these individual events spread?   | `CartesianChart` with `scatter`             |
| How has the price traded?                 | `CandlestickChart`                          |
| How much is there to buy or sell near the current price? | `DepthChart`                 |
| Where is activity concentrated?           | `HeatmapChart`                              |
| What makes up this total?                 | `TreemapChart`, `SunburstChart`, `PieChart` |

The data in these examples is simulated, by hooks in the showcase's [`trading-data.ts`](https://github.com/finos/vuu/blob/main/vuu-ui/showcase/src/examples/Charts/trading-data.ts).

## Cartesian charts

`CartesianChart` covers anything with an x and a y axis. This one adds up profit and loss by sector, with a stacked series for each account:

```tsx
export const PnlBySector = () => {
  const dataSource = useSimulatedPositions();
  return (
    <CartesianChart
      aggregation="sum"
      dataSource={dataSource}
      series={["ACC-1", "ACC-2"].map((account) => ({
        type: "bar",
        columnName: "pnl",
        id: account,
        name: account,
        stack: "pnl",
        where: { account },
      }))}
      style={{ height: 320 }}
      xAxis={{ columnName: "sector" }}
    />
  );
};
```

Series with the same `stack` are stacked. Both read the same column, so each has its own `id` and a `where` for its account.

Other variations:

- **Horizontal bars:** set `orientation="horizontal"`. This suits long category names.
- **Steps:** set `step: "end"` on a line or area, for values that hold until the next change.
- **Marked values:** give a series `markLines`, such as `[{ value: "last", label: "Last" }]`. A value can also be a number, `min`, `max`, `average`, or a weighted average such as `{ weightedAverage: "quantity" }`.

## Candlesticks

`CandlestickChart` expects a row per bar, with columns called `start`, `open`, `high`, `low` and `close`. If yours have other names, set `timeColumnName` and `ohlcColumnNames`.

```tsx
export const Candles = () => {
  const { barsDataSource, fillsDataSource } = useSimulatedBars();
  return (
    <CandlestickChart
      dataSource={barsDataSource}
      dataZoom="inside"
      markLines={[{ value: "last", label: "Last" }]}
      overlays={[
        { type: "line", columnName: "vwap", name: "VWAP", color: "palette-3" },
        {
          type: "scatter",
          columnName: "price",
          colorBy: { columnName: "side", colors: { BUY: "up", SELL: "down" } },
          dataSource: fillsDataSource,
          name: "Fills",
          symbol: "diamond",
          timeColumnName: "time",
        },
      ]}
      style={{ height: 400 }}
      volumeColumnName="volume"
    />
  );
};
```

- **Volume:** `volumeColumnName` adds a pane of volume bars below the prices. `volumePaneHeight` is its height, as a percentage of the chart.
- **Overlays:** lines and points over the candles. An overlay can have its own data source, as the fills do here.
- **Gaps:** bars are evenly spaced by default, so hours with no trading take no room. Each overlay point is drawn on the bar it falls in. Set `xAxisType="time"` for a true time scale, with gaps.

The server should build the bars. A chart can't make them from individual trades.

## Market depth

`DepthChart` expects a row per price level, with columns called `price`, `side` and `size`:

```tsx
export const MarketDepth = () => {
  const dataSource = useSimulatedDepth();
  return (
    <DepthChart
      dataSource={dataSource}
      legend="bottom"
      style={{ height: 320 }}
    />
  );
};
```

The chart adds up the sizes outward from the mid price. If your table already has a running total, name it in `cumulativeSizeColumnName`. Sides are `"BUY"` and `"SELL"`. Change them with `bidValue` and `askValue`.

## Heatmaps

`HeatmapChart` groups rows into cells, and colours each by its total:

```tsx
export const VolumeByPriceAndTime = () => {
  const dataSource = useSimulatedTrades();
  return (
    <HeatmapChart
      dataSource={dataSource}
      style={{ height: 320 }}
      valueColumnName="quantity"
      xAxis={{ columnName: "time", type: "time", bucketSize: 10_000 }}
      yAxis={{ columnName: "price", type: "value", bucketSize: 0.05 }}
    />
  );
};
```

`bucketSize` sets the size of a cell: here ten seconds wide and 0.05 high. Without it, each distinct value gets its own row or column, which suits text such as a sector. Only values that occur get a row or column, so a quiet period leaves no gap.

For values that can be negative, set `colorScale="diverging"`. Zero is then neutral, with negative values in the down colour and positive in the up colour. To stop the colours shifting as data ticks, fix the scale with `min` and `max`.

## Parts of a total

`TreemapChart` and `SunburstChart` show several levels of grouping. `PieChart` shows one.

```tsx
export const Exposure = () => {
  const dataSource = useSimulatedPositions();
  return (
    <TreemapChart
      colorMode="sign"
      dataSource={dataSource}
      groupByColumnNames={["sector", "ric"]}
      style={{ height: 320 }}
      valueColumnName="notional"
    />
  );
};
```

`groupByColumnNames` lists the levels, outermost first. Click a sector to zoom into it, and use the trail below the chart to come back.

An area can't be negative. If the values can be, set `colorMode="sign"`, as here: the size is the amount, and the colour is its direction. A sector's area is then the gross of its positions.

Use a pie only for a few parts. Beyond five or six, bars are easier to compare.

```tsx
export const PositionsByCurrency = () => {
  const dataSource = useSimulatedPositions();
  return (
    <PieChart
      aggregation="count"
      dataSource={dataSource}
      donut
      groupByColumnNames={["currency"]}
      legend="bottom"
      style={{ height: 300 }}
      valueColumnName="ric"
    />
  );
};
```

The grouping and the totals are worked out from the rows the chart has read, so the [row limit](https://finos.github.io/vuu/ui-docs/Docs/Charts/ChartsFromDataSources.md#totals) applies to these charts too.
