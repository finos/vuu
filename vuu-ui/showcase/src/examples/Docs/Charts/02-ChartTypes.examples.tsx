import {
  CandlestickChart,
  CartesianChart,
  DepthChart,
  HeatmapChart,
  PieChart,
  TreemapChart,
} from "@vuu-ui/vuu-chart";
import {
  useSimulatedBars,
  useSimulatedDepth,
  useSimulatedPositions,
  useSimulatedTrades,
} from "../../Charts/trading-data";
import "./charts-examples.css";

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
