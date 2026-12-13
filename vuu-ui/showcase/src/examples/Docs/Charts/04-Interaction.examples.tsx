import { Text } from "@salt-ds/core";
import { useData } from "@vuu-ui/core";
import {
  CartesianChart,
  Chart,
  type ChartConfig,
  type ChartContextMenuOptions,
  type ChartItemEvent,
  type DataExclusionOptions,
} from "@vuu-ui/vuu-chart";
import {
  ContextMenuProvider,
  type MenuActionHandler,
  type MenuBuilder,
  useContextMenu,
} from "@vuu-ui/vuu-context-menu";
import { getSchema } from "@vuu-ui/vuu-data-test";
import { metadataKeys, toColumnName } from "@vuu-ui/vuu-utils";
import { useMemo, useState } from "react";
import {
  useSimulatedPositions,
  useSimulatedTrades,
} from "../../Charts/trading-data";
import "./charts-examples.css";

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
