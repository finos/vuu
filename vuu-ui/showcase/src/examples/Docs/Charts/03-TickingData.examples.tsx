import { ToggleButton, ToggleButtonGroup } from "@salt-ds/core";
import { CartesianChart } from "@vuu-ui/vuu-chart";
import { useMemo, useState } from "react";
import { useSimulatedTrades } from "../../Charts/trading-data";
import "./charts-examples.css";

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
