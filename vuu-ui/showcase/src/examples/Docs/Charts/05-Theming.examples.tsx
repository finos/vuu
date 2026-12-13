import { CandlestickChart, CartesianChart } from "@vuu-ui/vuu-chart";
import {
  useSimulatedBars,
  useSimulatedPositions,
} from "../../Charts/trading-data";
import "./charts-examples.css";
import "./05-Theming.css";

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
