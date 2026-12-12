import {
  buildDataColumnMapFromSchema,
  type RpcService,
  type ServiceHandler,
  tableContainer,
  VuuModule,
} from "@vuu-ui/vuu-data-test";
import type { TableSchema } from "@vuu-ui/vuu-data-types";

type FxTableName = "fxRates";

export const fxSchemas: Record<FxTableName, TableSchema> = {
  fxRates: {
    columns: [
      { name: "pair", serverDataType: "string" },
      { name: "bid", serverDataType: "double" },
      { name: "ask", serverDataType: "double" },
    ],
    key: "pair",
    table: { module: "FX", table: "fxRates" },
  },
};

// One row per pair, with the values in the order of the schema's columns
const openingRates = (): [string, number, number][] => [
  ["EURUSD", 1.0852, 1.0854],
  ["GBPUSD", 1.2711, 1.2714],
  ["USDJPY", 151.32, 151.35],
];

class FxModule extends VuuModule<FxTableName> {
  protected schemas = fxSchemas;
  protected tables = {
    fxRates: tableContainer.createTable(
      fxSchemas.fxRates,
      openingRates(),
      buildDataColumnMapFromSchema(fxSchemas.fxRates),
    ),
  };
  protected menus = undefined;
  protected menuServices = undefined;
  protected visualLinks = undefined;

  #resetRates: ServiceHandler = async () => {
    for (const [pair, bid, ask] of openingRates()) {
      this.tables.fxRates.update(pair, "bid", bid);
      this.tables.fxRates.update(pair, "ask", ask);
    }
    return { type: "SUCCESS_RESULT", data: undefined };
  };

  protected services: Record<FxTableName, RpcService[]> = {
    fxRates: [{ rpcName: "resetRates", service: this.#resetRates }],
  };

  /** Moves every rate by up to 0.1%. */
  tick() {
    const { fxRates } = this.tables;
    const { ask, bid, pair } = fxRates.map;
    for (const row of fxRates.data) {
      const key = String(row[pair]);
      const move = 1 + (Math.random() - 0.5) / 500;
      fxRates.update(key, "bid", Number(row[bid]) * move);
      fxRates.update(key, "ask", Number(row[ask]) * move);
    }
  }
}

export const fxModule = new FxModule("FX");
