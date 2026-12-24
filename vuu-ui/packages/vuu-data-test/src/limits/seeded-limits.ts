import type { VuuRowDataItemType } from "@vuu-ui/vuu-protocol-types";
import { LIMIT_ENTITIES } from "./entity-limits";
import {
  LIMIT_CURRENCIES,
  LIMIT_METRICS,
  LIMIT_METRIC_NAMES,
  type LimitMetricFamily,
} from "./LimitsModule";

/** A pseudo random number generator, mulberry32, from a fixed seed. */
const randomFrom = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const SCOPES = [
  "All",
  "EMEA",
  "APAC",
  "Americas",
  "Equities",
  "Options",
  "Futures",
  "G10 rates",
  "EM rates",
  "Index",
];

const OWNERS = ["jsmith", "akumar", "pdiaz", "lchen", "mbrown", "sokafor"];

/** The order of magnitude of a hard limit, by metric family. */
const HARD_MAGNITUDE: Record<LimitMetricFamily, number> = {
  Order: 1_000_000,
  Throughput: 500,
  Position: 50_000_000,
  Sensitivity: 1_000_000,
  "Portfolio risk": 10_000_000,
  "P&L stop-loss": 2_000_000,
  Credit: 100_000_000,
};

/** Metrics measured as a count or a percentage have no currency. */
const NO_CURRENCY = new Set([
  "Max order quantity",
  "Price collar %",
  "Max % of ADV",
  "Orders per second",
  "Messages per second",
  "Order-to-trade ratio",
]);

const DAY = 24 * 60 * 60 * 1000;

const startOfToday = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today.getTime();
};

/**
 * `count` limits, valid and each for a different entity, metric, scope and
 * period, the same ones on every call. Values are those a user enters, plus
 * entity_type and metric_family.
 */
export const seededLimits = (count: number) => {
  const random = randomFrom(20261224);
  const pick = <T>(values: readonly T[]) =>
    values[Math.floor(random() * values.length)];
  const today = startOfToday();
  const seen = new Set<string>();
  const limits: Record<string, VuuRowDataItemType>[] = [];
  const maxAttempts = count * 20;
  for (let i = 0; limits.length < count && i < maxAttempts; i++) {
    const entity = pick(LIMIT_ENTITIES);
    const metric = pick(LIMIT_METRIC_NAMES);
    const { family, periods } = LIMIT_METRICS[metric];
    const scope = pick(SCOPES);
    const period = pick(periods);
    const id = [entity.entity_id, metric, scope, period].join("|");
    if (seen.has(id)) continue;
    seen.add(id);

    const magnitude = HARD_MAGNITUDE[family];
    const hard = Math.round(magnitude * (0.1 + random() * 1.9));
    const soft = Math.round(hard * 0.9);
    const warning = Math.round(hard * 0.75);
    const effectiveFrom = today - Math.floor(random() * 365) * DAY;
    const effectiveTo =
      random() < 0.2 ? today + Math.floor(30 + random() * 335) * DAY : "";

    limits.push({
      currency: NO_CURRENCY.has(metric) ? "" : pick(LIMIT_CURRENCIES),
      effective_from: effectiveFrom,
      effective_to: effectiveTo,
      entity_id: entity.entity_id,
      entity_type: entity.entity_type,
      hard,
      metric,
      metric_family: family,
      owner: pick(OWNERS),
      period,
      scope,
      soft,
      warning,
    });
  }
  return limits;
};
