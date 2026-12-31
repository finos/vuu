import { useData } from "@vuu-ui/core";
import { basketModule, getSchema } from "@vuu-ui/vuu-data-test";
import type { VuuRowDataItemType } from "@vuu-ui/vuu-protocol-types";
import { Table } from "@vuu-ui/vuu-table";
import { DropdownCell, LookupCell } from "@vuu-ui/vuu-table-extras";
import type { LookupRenderer, TableConfig } from "@vuu-ui/vuu-table-types";
import { registerComponent } from "@vuu-ui/vuu-utils";
import { useMemo } from "react";

registerComponent("dropdown-cell", DropdownCell, "cell-renderer", {
  userCanAssign: false,
});
registerComponent("lookup-cell", LookupCell, "cell-renderer", {
  userCanAssign: false,
});

const schema = getSchema("basketTradingConstituent");

/** Basket constituents, each with a price strategy id. */
const seedConstituents = () => {
  const table = basketModule.tables.basketTradingConstituent;
  if (table.data.length > 0) return;
  const constituents: Array<[string, number]> = [
    ["AAPL.OQ", 0],
    ["MSFT.OQ", 1],
    ["NVDA.OQ", 2],
    ["AMZN.OQ", 3],
  ];
  constituents.forEach(([ric, priceStrategyId]) => {
    const values: Record<string, VuuRowDataItemType> = {
      basketId: ".NASDAQ100",
      description: ric,
      instanceId: "lookups",
      instanceIdRic: `lookups-${ric}`,
      priceStrategyId,
      ric,
      side: "BUY",
    };
    table.insert(
      schema.columns.map(
        ({ name, serverDataType }) =>
          values[name] ?? (serverDataType === "string" ? "" : 0),
      ),
    );
  });
};

const priceStrategy = (name: string): LookupRenderer => ({
  name,
  lookup: {
    labelColumn: "priceStrategy",
    table: { module: "BASKET", table: "priceStrategyType" },
    valueColumn: "id",
  },
});

/**
 * Two columns show the price strategy of each constituent: one as its label,
 * one as a dropdown. Both take their options from the priceStrategyType
 * lookup table.
 */
export const LookupColumns = () => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(() => {
    seedConstituents();
    return new VuuDataSource({ table: schema.table });
  }, [VuuDataSource]);

  const config = useMemo<TableConfig>(
    () => ({
      columns: [
        { name: "ric", serverDataType: "string", width: 120 },
        {
          label: "Price strategy",
          name: "priceStrategyId",
          serverDataType: "int",
          type: { name: "number", renderer: priceStrategy("lookup-cell") },
          width: 160,
        },
        {
          label: "Change strategy",
          name: "priceStrategyId",
          serverDataType: "int",
          type: { name: "number", renderer: priceStrategy("dropdown-cell") },
          width: 180,
        },
      ],
    }),
    [],
  );

  return (
    <Table
      config={config}
      dataSource={dataSource}
      height={300}
      renderBufferSize={10}
      width={500}
    />
  );
};
