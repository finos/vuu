# Theming

Charts take their colours and fonts from the current Salt theme, in light or dark mode. Most need no styling. This page covers changing the colours, and changing things the props don't cover.

It applies to every chart except `Chart`, which has its own `palette` prop.

## Colour names

Wherever a prop takes a colour, you can use a name from the theme instead of a CSS colour:

| Name                         | Meaning                                |
| ---------------------------- | -------------------------------------- |
| `up`                         | Rising, positive or buy                |
| `down`                       | Falling, negative or sell              |
| `palette-1` to `palette-8`   | The colours given to series, in order  |

Names keep their meaning if the theme changes. To colour points by their data, use `colorBy` on a series: `{ columnName: "side", colors: { BUY: "up", SELL: "down" } }`.

## Changing the colours

Each colour is a CSS variable. Set the ones you want to change:

```tsx
export const BrandColours = () => {
  const { barsDataSource } = useSimulatedBars({ barCount: 60 });
  return (
    <CandlestickChart
      className="docs-brandChart"
      dataSource={barsDataSource}
      dataZoom={false}
      style={{ height: 300 }}
    />
  );
};
```

```css
.vuuChart.docs-brandChart {
  --vuuChart-upColor: #0f8b8d;
  --vuuChart-downColor: #d1495b;
}
```

The variables have to be set on the chart's own element, because its stylesheet gives them defaults there. Setting them on a parent has no effect. Include `.vuuChart` in the selector, as here, so that yours always wins.

| Variable                                                       | Used for                                 |
| -------------------------------------------------------------- | ---------------------------------------- |
| `--vuuChart-upColor`, `--vuuChart-downColor`                   | Candles, depth, and the `up` and `down` colours |
| `--vuuChart-color-1` to `--vuuChart-color-8`                   | Series, in order                         |
| `--vuuChart-heatmap-lowColor`, `--vuuChart-heatmap-highColor`  | The ends of a sequential heatmap         |
| `--vuuChart-background`                                        | Behind the chart, transparent by default |
| `--vuuChart-foreground`, `--vuuChart-secondaryForeground`      | Text, axis labels                        |
| `--vuuChart-axisLineColor`, `--vuuChart-splitLineColor`        | Axes, grid lines                         |
| `--vuuChart-crosshairColor`                                    | The crosshair                            |
| `--vuuChart-tooltip-background`, `--vuuChart-tooltip-borderColor` | Tooltips                              |
| `--vuuChart-fontFamily`                                        | All text                                 |

The series colours are the same in light and dark mode. If you change them, check them against both backgrounds.

The chart reads the variables when it's created. If yours change later, pass the colours in the `theme` prop instead, for example `theme={{ upColor: brand.gain }}`. It wins over the CSS.

### Switching between light and dark

If the user switches mode while a chart is open, its text and grid lines keep the colours of the previous mode, and are hard to read. Until this is fixed, give the chart a `key` that changes with the mode, so that React creates it again:

```tsx
import { useTheme } from "@salt-ds/core";

const { mode } = useTheme();

<CartesianChart key={mode} {...chartProps} />;
```

Don't rely on colour alone to tell buys from sells, or gains from losses. Some users can't see the difference, so use position, labels or symbols too.

## ECharts options

When no prop does what you need, pass ECharts options in `echartsOptions`. They are merged over the ones the chart generates, so include only what you want to change:

```tsx
const formatMillions = (value: unknown) =>
  `${(Number(value) / 1_000_000).toLocaleString()}m`;

export const FormattedAxis = () => {
  const dataSource = useSimulatedPositions({ ticking: false });
  return (
    <CartesianChart
      aggregation="sum"
      dataSource={dataSource}
      echartsOptions={{
        yAxis: [{ id: "y0", axisLabel: { formatter: formatMillions } }],
        series: [{ id: "notional", barMaxWidth: 80 }],
        tooltip: { valueFormatter: formatMillions },
      }}
      series={[{ type: "bar", columnName: "notional" }]}
      style={{ height: 300 }}
      xAxis={{ columnName: "sector" }}
    />
  );
};
```

Parts such as a series or an axis are matched by `id`. These are the ones you're most likely to need:

| Chart              | Axes                                   | Series                                             |
| ------------------ | -------------------------------------- | -------------------------------------------------- |
| `CartesianChart`   | `x`, then `y0`, `y1` and so on         | The series `id`, or its `columnName` if not set    |
| `CandlestickChart` | `x`, `price`, `x-volume`, `volume`     | `candles`, `volume`, `overlay-0-<id>` and so on    |
| `DepthChart`       | `x`, `y0`                              | `bids`, `asks`                                     |
| `HeatmapChart`     | `x`, `y0`                              | `heatmap`                                          |
| Hierarchy charts   | None                                   | `treemap`, `sunburst` or `pie`                     |

The [package README](https://github.com/finos/vuu/blob/main/vuu-ui/packages/vuu-chart/README.md) has the full list.

Options are applied when the chart is built, not on each tick, so don't use them for anything that depends on the data. Formatters are fine, because ECharts calls them as it draws. Define them outside the component, as here, or the chart is rebuilt whenever its parent renders.

For anything else, `onChartReady` gives you the ECharts instance.
