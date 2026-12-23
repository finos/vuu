import { VuuMenu, VuuRowDataItemType } from "@vuu-ui/vuu-protocol-types";
import { ColumnMap } from "@vuu-ui/vuu-utils";
import {
  RpcMenuService,
  ServiceHandler,
  VuuModule,
} from "../core/module/VuuModule";
import tableContainer from "../core/table/TableContainer";
import { BasketsTableName, schemas } from "./basket-schemas";
import basketConstituentData from "./reference-data/constituents";
import pricesTable, { updateAllPrices } from "./reference-data/prices";
import { type Table } from "../Table";

const { createTable } = tableContainer;

let basketIncrement = 1;

// export as convenience for showcase examples
export const createBasketTradingRow = (
  basketId: string,
  basketName: string,
  side = "BUY",
  status = "OFF MARKET",
) => [
  basketId,
  basketName,
  0,
  1.25,
  `steve-${basketIncrement++}`,
  side,
  status,
  1_000_000,
  1_250_000,
  100,
];

const undefinedTables = {
  algoType: undefined,
  basket: undefined,
  basketTrading: undefined,
  basketTradingConstituent: undefined,
  basketConstituent: undefined,
  basketTradingConstituentJoin: undefined,
  priceStrategyType: undefined,
};

// This is a 'local' columnMap
const buildDataColumnMap = (tableName: BasketsTableName) =>
  Object.values(schemas[tableName].columns).reduce<ColumnMap>(
    (map, col, index) => {
      map[col.name] = index;
      return map;
    },
    {},
  );

const tableMaps: Record<BasketsTableName, ColumnMap> = {
  algoType: buildDataColumnMap("algoType"),
  basket: buildDataColumnMap("basket"),
  basketTrading: buildDataColumnMap("basketTrading"),
  basketTradingConstituent: buildDataColumnMap("basketTradingConstituent"),
  basketConstituent: buildDataColumnMap("basketConstituent"),
  basketTradingConstituentJoin: buildDataColumnMap(
    "basketTradingConstituentJoin",
  ),
  priceStrategyType: buildDataColumnMap("priceStrategyType"),
};

const basketTradingConstituent = tableContainer.createTable(
  schemas.basketTradingConstituent,
  [],
  tableMaps.basketTradingConstituent,
);

/**
 * This is an example of how we might extend the built-in VuuModule to
 * implement a module-specific service in such a way that it can invoke
 * methods on the VuuModule.
 */
export class BasketModule extends VuuModule<BasketsTableName> {
  #tables: Record<BasketsTableName, Table> = {
    algoType: createTable(
      schemas.algoType,
      [
        ["Sniper", 0],
        ["Dark Liquidity", 1],
        ["VWAP", 2],
        ["POV", 3],
        ["Dynamic Close", 4],
      ],
      tableMaps.algoType,
    ),
    basket: createTable(
      schemas.basket,
      [
        [".NASDAQ100", ".NASDAQ100", 0, 0],
        [".HSI", ".HSI", 0, 0],
        [".FTSE100", ".FTSE100", 0, 0],
        [".SP500", ".SP500", 0, 0],
      ],
      tableMaps.basket,
    ),
    basketConstituent: createTable(
      schemas.basketConstituent,
      basketConstituentData,
      tableMaps.basketConstituent,
    ),
    basketTrading: createTable(
      schemas.basketTrading,
      [],
      tableMaps.basketTrading,
    ),
    basketTradingConstituent,
    basketTradingConstituentJoin: tableContainer.createJoinTable(
      { module: "BASKET", table: "basketTradingConstituentJoin" },
      { module: "BASKET", table: "basketTradingConstituent" },
      pricesTable,
      "ric",
    ),
    priceStrategyType: createTable(
      schemas.priceStrategyType,
      [
        ["Peg to Near Touch", 0],
        ["Far Touch", 1],
        ["Limit", 2],
        ["Algo", 3],
      ],
      tableMaps.priceStrategyType,
    ),
  };

  constructor() {
    super("BASKET");
    const table = this.tables.basketTrading;
    const update = table.update.bind(table);
    table.update = (key, column, value) => {
      if (column !== "side" && column !== "units") {
        return update(key, column, value);
      }
      const basket = table.findByKey(key);
      if (!basket) {
        throw Error(`[BasketModule] basket ${key} not found`);
      }
      if (basket[table.map[column]] === value) {
        return;
      }
      if (
        column === "units" &&
        (typeof value !== "number" || !Number.isInteger(value))
      ) {
        throw Error("[BasketModule] units must be an integer");
      }
      update(key, column, value);
      const constituents = this.tables.basketTradingConstituent;
      for (const row of constituents.data) {
        if (row[constituents.map.instanceId] === key) {
          const constituentKey = String(row[constituents.map.instanceIdRic]);
          if (column === "side") {
            constituents.update(
              constituentKey,
              "side",
              row[constituents.map.side] === "BUY" ? "SELL" : "BUY",
            );
          } else if (typeof value === "number") {
            constituents.update(
              constituentKey,
              "quantity",
              Math.trunc(Number(row[constituents.map.weighting]) * value),
            );
          }
        }
      }
    };
  }

  protected beforeCreateDataSource(tableName: BasketsTableName) {
    if (tableName === "basketTradingConstituentJoin") {
      updateAllPrices();
    }
  }

  get menus(): Record<BasketsTableName, VuuMenu | undefined> {
    return {
      ...undefinedTables,
      basket: {
        name: "ROOT",
        menus: [
          {
            context: "selected-rows",
            filter: "",
            name: "Add Basket",
            rpcName: "CREATE_NEW_BASKET",
          },
        ],
      },
    };
  }

  get schemas() {
    return schemas;
  }

  get services() {
    return {
      ...undefinedTables,
      basket: [
        {
          rpcName: "createBasket",
          service: this.createNewBasket,
        },
      ],
      basketTrading: [
        {
          rpcName: "sendToMarket",
          service: this.sendToMarket,
        },
        {
          rpcName: "takeOffMarket",
          service: this.takeOffMarket,
        },
      ],
      basketTradingConstituentJoin: [
        {
          rpcName: "addConstituent",
          service: this.addConstituent,
        },
      ],
    };
  }

  get menuServices():
    | Record<BasketsTableName, RpcMenuService[] | undefined>
    | undefined {
    return {
      ...undefinedTables,
    };
  }

  get tables() {
    return this.#tables;
  }

  get visualLinks() {
    return {
      ...undefinedTables,
      basketConstituent: [
        { fromColumn: "basketId", toColumn: "id", toTable: "basket" },
      ],
    };
  }

  private createTradingBasket(basketId: string, basketName: string) {
    const basketTradingRow = createBasketTradingRow(basketId, basketName);

    this.tables.basketTrading.insert(basketTradingRow);

    const { basketId: key } = buildDataColumnMap("basketConstituent");
    const constituents = this.tables.basketConstituent.data.filter(
      (c) => c[key] === basketId,
    );

    const { instanceId } = tableMaps.basketTrading;

    constituents.forEach(([, , description, , ric, , , , weighting]) => {
      this.insertTradingConstituent(
        basketTradingRow,
        String(ric),
        String(description),
        Number(weighting),
      );
    });

    return basketTradingRow[instanceId] as string;
  }

  private insertTradingConstituent(
    basketTradingRow: Array<bigint | VuuRowDataItemType>,
    ric: string,
    description: string,
    weighting: number,
  ) {
    const { basketId, instanceId } = tableMaps.basketTrading;
    const quantity = Math.trunc(
      Number(weighting) *
        Number(basketTradingRow[tableMaps.basketTrading.units]),
    );
    const algo = "";
    const algoParams = "";
    const limitPrice = 95;
    const notionalLocal = 0;
    const notionalUsd = 0;
    const pctFilled = 0;
    const priceSpread = 0;
    const priceStrategyId = 2;
    const side = "BUY";
    const status = "OFF-MARKET";
    const venue = "venue";

    const basketInstanceId = basketTradingRow[instanceId];
    const basketTradingConstituentRow: Array<bigint | VuuRowDataItemType> = [
      algo,
      algoParams,
      basketTradingRow[basketId],
      description,
      basketInstanceId,
      `${basketInstanceId}-${ric}`,
      limitPrice,
      notionalLocal,
      notionalUsd,
      pctFilled,
      priceSpread,
      priceStrategyId,
      quantity,
      ric,
      side,
      status,
      venue,
      weighting,
      "PENDING",
      0,
    ];
    basketTradingConstituent.insert(basketTradingConstituentRow);
    return `${basketInstanceId}-${ric}`;
  }

  private createNewBasket: ServiceHandler = async (rpcRequest) => {
    if (rpcRequest.context.type === "VIEWPORT_CONTEXT") {
      const { sourceBasketId, basketTradeName } = rpcRequest.params as {
        sourceBasketId: string;
        basketTradeName: string;
      };
      const key = this.createTradingBasket(
        sourceBasketId as string,
        basketTradeName as string,
      );
      return {
        type: "SUCCESS_RESULT",
        data: key,
      };
    } else {
      throw Error("[BasketModule] createNewBasket invalid request type");
    }
  };

  private sendToMarket: ServiceHandler = async (rpcRequest) => {
    if (rpcRequest.context.type === "VIEWPORT_CONTEXT") {
      const { basketInstanceId } = rpcRequest.params as {
        basketInstanceId: string;
      };
      this.tables.basketTrading.update(
        basketInstanceId as string,
        "status",
        "ON_MARKET",
      );
      this.updateConstituentStatus(basketInstanceId, "ON_MARKET", "ACKED");
      return {
        type: "SUCCESS_RESULT",
        data: undefined,
      };
    } else {
      throw Error("[BasketModule] createNewBasket invalid request type");
    }
  };
  private takeOffMarket: ServiceHandler = async (rpcRequest) => {
    if (rpcRequest.context.type === "VIEWPORT_CONTEXT") {
      const { basketInstanceId } = rpcRequest.params as {
        basketInstanceId: string;
      };
      this.tables.basketTrading.update(
        basketInstanceId as string,
        "status",
        "OFF-MARKET",
      );
      this.updateConstituentStatus(basketInstanceId, "OFF-MARKET", "CANCELLED");
      return {
        type: "SUCCESS_RESULT",
        data: undefined,
      };
    } else {
      throw Error("[BasketModule] createNewBasket invalid request type");
    }
  };

  private addConstituent: ServiceHandler = async (request) => {
    const { params } = request;
    const ric = "ric" in params ? params.ric : undefined;
    const basketInstanceId =
      "basketInstanceId" in params ? params.basketInstanceId : undefined;
    if (
      request.context.type !== "VIEWPORT_CONTEXT" ||
      typeof ric !== "string" ||
      typeof basketInstanceId !== "string"
    ) {
      return {
        type: "ERROR_RESULT",
        errorMessage: "Invalid add constituent request",
      };
    }
    const basket = this.tables.basketTrading.findByKey(basketInstanceId);
    if (!basket) {
      return { type: "ERROR_RESULT", errorMessage: "Basket not found" };
    }
    if (basket[tableMaps.basketTrading.status] === "ON_MARKET") {
      return {
        type: "ERROR_RESULT",
        errorMessage: "Take the basket off market before adding constituents",
      };
    }
    const source = this.tables.basketConstituent;
    const reference = source.data.find((row) => row[source.map.ric] === ric);
    if (!reference) {
      return {
        type: "ERROR_RESULT",
        errorMessage: `Unknown constituent ${ric}`,
      };
    }
    const key = `${basketInstanceId}-${ric}`;
    if (this.tables.basketTradingConstituent.findByKey(key)) {
      return {
        type: "ERROR_RESULT",
        errorMessage: `${ric} is already in this basket`,
      };
    }
    // Manually added constituents start at 0.1, as in the basket server.
    this.insertTradingConstituent(
      basket,
      ric,
      String(reference[source.map.description]),
      0.1,
    );
    return { type: "SUCCESS_RESULT", data: key };
  };

  private updateConstituentStatus(
    basketInstanceId: string,
    status: string,
    orderStatus: string,
  ) {
    const table = this.tables.basketTradingConstituent;
    for (const row of table.data) {
      if (row[table.map.instanceId] === basketInstanceId) {
        const key = String(row[table.map.instanceIdRic]);
        table.update(key, "status", status);
        table.update(key, "orderStatus", orderStatus);
      }
    }
  }
}

export const basketModule = new BasketModule();
