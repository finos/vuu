# Charts

The charts in `@vuu-ui/vuu-chart`. Each one reads its rows from a Vuu data source and updates as they change. They are drawn with [Apache ECharts](https://echarts.apache.org), but you describe a chart in terms of your columns, not ECharts options.

| You want to show                                       | Use                                      |
| ------------------------------------------------------ | ---------------------------------------- |
| Values over time, or compared by category              | `CartesianChart`                         |
| Open, high, low and close prices, with volume or fills | `CandlestickChart`                       |
| Bids and asks in an order book                         | `DepthChart`                             |
| One value across two dimensions, as colour             | `HeatmapChart`                           |
| How a total divides into parts                         | `TreemapChart`, `SunburstChart`, `PieChart` |
| A line chart where the user can exclude points         | `Chart`                                  |

## Chapters

- [Charts from data sources](https://finos.github.io/vuu/ui-docs/Docs/Charts/ChartsFromDataSources.md): how rows become a chart, and what each series reads.
- [Chart types](https://finos.github.io/vuu/ui-docs/Docs/Charts/ChartTypes.md): choosing a chart, with the columns each one needs.
- [Ticking data](https://finos.github.io/vuu/ui-docs/Docs/Charts/TickingData.md): showing the latest rows, and keeping a busy chart fast.
- [Interaction](https://finos.github.io/vuu/ui-docs/Docs/Charts/Interaction.md): tooltips, zooming, selecting and context menus.
- [Theming](https://finos.github.io/vuu/ui-docs/Docs/Charts/Theming.md): colours, fonts and ECharts options.

See the [Charts examples](https://finos.github.io/vuu/ui-docs/Charts.md) for more variations.
