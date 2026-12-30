# Interaction

Tooltips and zooming are built in. For selecting and context menus, the chart tells you which item was clicked and which row it came from, and you decide what happens.

## Tooltips

Tooltips are on by default. On a `CartesianChart`, `CandlestickChart` or `DepthChart`, the tooltip lists every series at that point, with a crosshair. `crosshair={false}` replaces it with a single line, on cartesian and candlestick charts. `showTooltip={false}` turns the tooltip off on any chart.

To format the values, see [ECharts options](https://finos.github.io/vuu/ui-docs/Docs/Charts/Theming.md#echarts-options).

## Zooming

Set `dataZoom` to let the user zoom along the x axis:

| `dataZoom`             | The user can                                   |
| ---------------------- | ---------------------------------------------- |
| `true` or `"inside"`   | Scroll over the chart to zoom, and drag to pan |
| `"slider"`             | Drag the ends of a slider below the chart      |
| `"both"`               | Do either                                      |

It's off by default, except in `CandlestickChart`, where it's `"both"`. Zooming inside the chart takes over the mouse wheel, so in a page that scrolls, `"slider"` is less surprising.

## Selecting

Charts don't keep a selection. Handle `onItemClick`, keep what was clicked in state, and draw it as a second series:

```tsx
export const SelectATrade = () => {
  const [trade, setTrade] = useState({ id: "", label: "Click a trade" });
  const dataSource = useSimulatedTrades({ initialCount: 100, ticking: false });

  const handleItemClick = ({ columnMap, row }: ChartItemEvent) => {
    if (row) {
      const quantity = row[columnMap.quantity];
      const price = row[columnMap.price];
      setTrade({
        id: `${row[columnMap.tradeId]}`,
        label: `${quantity} at ${price}`,
      });
    }
  };

  return (
    <>
      <CartesianChart
        dataSource={dataSource}
        legend="none"
        onItemClick={handleItemClick}
        series={[
          { type: "scatter", columnName: "price" },
          {
            type: "scatter",
            columnName: "price",
            color: "palette-2",
            id: "selected",
            name: "Selected",
            symbolSize: 16,
            where: { tradeId: trade.id },
          },
        ]}
        style={{ height: 300 }}
        xAxis={{ columnName: "time", type: "time" }}
      />
      <Text aria-live="polite">{trade.label}</Text>
    </>
  );
};
```

The event has the clicked item's `row`, and a `columnMap` to find each column's value in it. The second series reads the same column, with a `where` that matches only the selected trade.

Changing `series` rebuilds the chart, which resets any zoom. If the chart can be zoomed, show the selection outside it instead, for example in a panel of details.

What the event holds depends on the item:

| Item                                     | `row`                       | `rows`                  | `groupPath`                      |
| ---------------------------------------- | --------------------------- | ----------------------- | -------------------------------- |
| A point, bar or candle                   | Its row                     | Not set                 | Not set                          |
| An aggregated bar or heatmap cell        | The first of its rows       | Not set                 | Not set                          |
| A treemap, sunburst or pie segment       | The first of its rows       | All its rows            | Its group values, outermost first |

For an aggregated bar, use `row` only for the category, as the next example does. Its other values are those of one row, not of the bar.

## Context menus

`onItemContextMenu` gets the same event when the user right-clicks an item. Pass its `nativeEvent` to the function from `useContextMenu`:

```tsx
const buildSectorMenu: MenuBuilder = (_location, options) => {
  const { sector } = options as { sector: string };
  return [{ id: "show-orders", label: `Show ${sector} orders`, options }];
};

const SectorChart = () => {
  const dataSource = useSimulatedPositions({ ticking: false });
  const showContextMenu = useContextMenu();

  const handleContextMenu = ({
    columnMap,
    nativeEvent,
    row,
  }: ChartItemEvent) => {
    if (row && nativeEvent) {
      const sector = `${row[columnMap.sector]}`;
      showContextMenu(nativeEvent as MouseEvent, "sector", { sector });
    }
  };

  return (
    <CartesianChart
      aggregation="sum"
      dataSource={dataSource}
      onItemContextMenu={handleContextMenu}
      series={[{ type: "bar", columnName: "notional" }]}
      style={{ height: 300 }}
      xAxis={{ columnName: "sector" }}
    />
  );
};

export const RightClickABar = () => {
  const [message, setMessage] = useState("Right-click a bar");
  const handleMenuAction: MenuActionHandler = (_menuItemId, options) => {
    const { sector } = options as { sector: string };
    setMessage(`Show orders for ${sector}`);
    return true;
  };

  return (
    <ContextMenuProvider
      menuActionHandler={handleMenuAction}
      menuBuilder={buildSectorMenu}
    >
      <SectorChart />
      <Text aria-live="polite">{message}</Text>
    </ContextMenuProvider>
  );
};
```

The menu comes from the nearest `ContextMenuProvider`, so `useContextMenu` has to be called in a component inside it. That's why the chart is a component of its own here. The menu builder gets the location and options you passed, `"sector"` and `{ sector }`.

## Excluding points

`Chart` is an earlier line chart with its own, smaller API. Use it when the user needs to exclude points, such as a bad price, and see that they are excluded. Use `CartesianChart` for everything else.

Right-click a point to exclude it, and again to include it:

```tsx
const { columns, table } = getSchema("ChartTable");

const chartConfig: ChartConfig = {};

const seriesColumnNames = ["price"];

const dataExclusions: DataExclusionOptions = {
  isExcludedData: (row, columnMap, column) =>
    row[columnMap[`${column}_excluded`]] === true,
};

const buildPointMenu: MenuBuilder = (_location, options) => {
  const { column, columnMap, row } = options as ChartContextMenuOptions;
  return row[columnMap[`${column}_excluded`]] === true
    ? [{ id: "include", label: "Include", options }]
    : [{ id: "exclude", label: "Exclude", options }];
};

export const ExcludeAPoint = () => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(
    () => new VuuDataSource({ columns: columns.map(toColumnName), table }),
    [VuuDataSource],
  );

  const handleMenuAction: MenuActionHandler = (menuItemId, options) => {
    const { column, row } = options as ChartContextMenuOptions;
    dataSource.editCell?.(
      `${row[metadataKeys.KEY]}`,
      `${column}_excluded`,
      menuItemId === "exclude",
    );
    return true;
  };

  return (
    <ContextMenuProvider
      menuActionHandler={handleMenuAction}
      menuBuilder={buildPointMenu}
    >
      <Chart
        categoryColumnName="date"
        config={chartConfig}
        dataExclusions={dataExclusions}
        dataSource={dataSource}
        seriesColumnNames={seriesColumnNames}
        style={{ height: 340 }}
      />
    </ContextMenuProvider>
  );
};
```

- **Which points are excluded** comes from the data. Here each series column has a boolean column beside it, such as `price_excluded`, and `isExcludedData` reads it.
- **The menu** is built in. Right-clicking a point opens a menu from the nearest `ContextMenuProvider`, with the location `"series"` and the point's `row`, `column` and `columnMap`.
- **Excluding** is an edit of that boolean column, like any other. To let the user review the changes and save them together, use an edit session. `EditableChart` and `EditableChartAndTable` in the [Charts examples](https://finos.github.io/vuu/ui-docs/Charts.md) do this, and the [Data editing guide](https://finos.github.io/vuu/ui-docs/Docs/DataEditing.md) explains it.

Keep `config`, `dataExclusions` and `seriesColumnNames` the same between renders, by defining them outside the component or in a `useMemo`. `Chart` compares them by identity. Clicking a point highlights it, but `Chart` doesn't tell you which one was clicked. It reads the first 1,000 rows, and this can't be changed.

## Keyboard and screen readers

A chart is drawn as an image. Its points can't be reached with the keyboard, and a screen reader can't read them. Offer the same data in a Table, and don't make a chart the only way to select something or run an action.
