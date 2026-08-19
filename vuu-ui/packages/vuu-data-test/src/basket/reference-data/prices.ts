import { buildDataColumnMap, Table } from "../../Table";
import { BaseUpdateGenerator } from "../../UpdateGenerator";
import { schemas, SimulTableName } from "../../simul/simul-schemas";
import basketConstituentData from "./constituents";
import { initBidAsk, nextRandomDouble, random } from "../../data-utils";

export type ask = number;
export type askSize = number;
export type bid = number;
export type bidSize = number;
export type close = number;
export type last = number;
export type open = number;
export type phase = "C";
export type ric = string;
export type scenario = "close";

export type PricesDataRow = [
  ask,
  askSize,
  bid,
  bidSize,
  close,
  last,
  open,
  phase,
  ric,
  scenario,
];

const { bid, bidSize, ask, askSize, last } = buildDataColumnMap(
  schemas,
  "prices",
);
const pricesUpdateGenerator = new BaseUpdateGenerator({
  bid,
  bidSize,
  ask,
  askSize,
  last,
});

const prices: PricesDataRow[] = [];
const seen = new Set<string>();

for (const [, , , lastTrade, ric] of basketConstituentData) {
  if (seen.has(String(ric))) continue;
  const priceSeed = parseFloat(String(lastTrade));
  if (!isNaN(priceSeed)) {
    seen.add(String(ric));
    const [bid, ask] = initBidAsk(5, nextRandomDouble);
    const askSize = random(1000, 3000);
    const bidSize = random(1000, 3000);
    const close = priceSeed + random(0, 1) / 10;
    const last = priceSeed + random(0, 1) / 10;
    const open = priceSeed + random(0, 1) / 10;
    const phase = "C";
    const scenario = "close";
    prices.push([
      ask,
      askSize,
      bid,
      bidSize,
      close,
      last,
      open,
      phase,
      ric as string,
      scenario,
    ]);
  }
}

const pricesTable = new Table(
  schemas.prices,
  prices,
  buildDataColumnMap<SimulTableName>(schemas, "prices"),
  pricesUpdateGenerator,
);
pricesUpdateGenerator.setRange({ from: 0, to: prices.length });

/**
 * A Table updates its first 100 rows by default. This includes every price, so
 * that all basket constituents tick.
 */
export const updateAllPrices = () =>
  pricesUpdateGenerator.setRange({ from: 0, to: prices.length });

export default pricesTable;
