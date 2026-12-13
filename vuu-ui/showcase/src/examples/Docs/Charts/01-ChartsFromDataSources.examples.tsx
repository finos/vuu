import { useData } from "@vuu-ui/core";
import { CartesianChart } from "@vuu-ui/vuu-chart";
import { getSchema } from "@vuu-ui/vuu-data-test";
import { useMemo } from "react";
import { useSimulatedBars } from "../../Charts/trading-data";
import "./charts-examples.css";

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
