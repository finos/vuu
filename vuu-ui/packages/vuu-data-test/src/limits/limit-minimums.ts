import type { SchemaColumn } from "@vuu-ui/vuu-data-types";
import type { VuuRowDataItemType } from "@vuu-ui/vuu-protocol-types";
import type { Table } from "../Table";
import { LIMIT_ENTITIES } from "./entity-limits";

/**
 * Columns of limitMinimums: one row for each entity and metric that sets a
 * minimum hard limit. minimum_key is `<entity_id>/<metric>`.
 */
export const limitMinimumColumns: SchemaColumn[] = [
  { name: "minimum_key", serverDataType: "string", editable: false },
  { name: "entity_id", serverDataType: "string" },
  { name: "metric", serverDataType: "string" },
  { name: "minimum", serverDataType: "double" },
];

export const limitMinimumKey = (entityId: string, metric: string) =>
  `${entityId}/${metric}`;

/**
 * The minimums the module starts with, below every hard limit of the seeded
 * limits, see seededLimits.
 */
const INITIAL_MINIMUMS: [entityId: string, metric: string, minimum: number][] =
  [
    ["FIRM", "Max order quantity", 100],
    ["DESK-EQD", "Max order quantity", 500],
    ["FIRM", "VaR", 500_000],
    ["LE-US", "Drawdown", 100_000],
    ["DESK-RATES", "DV01", 50_000],
    ["TRD-JSMITH", "Orders per second", 10],
  ];

export const limitMinimumRows = (): VuuRowDataItemType[][] =>
  INITIAL_MINIMUMS.map(([entityId, metric, minimum]) => [
    limitMinimumKey(entityId, metric),
    entityId,
    metric,
    minimum,
  ]);

const parentOf = (entityId: string) =>
  LIMIT_ENTITIES.find((entity) => entity.entity_id === entityId)?.parent_id;

export interface LimitMinimum {
  /** The entity that sets the minimum: the limit's own, or one above it. */
  entityId: string;
  minimum: number;
}

/**
 * The minimum hard limit for a metric on an entity: its own, or else the
 * nearest one set above it in the entity hierarchy. Undefined if none is.
 */
export const resolveMinimum = (
  minimums: Table,
  entityId: string,
  metric: string,
): LimitMinimum | undefined => {
  for (let id: string | undefined = entityId; id; id = parentOf(id)) {
    const row = minimums.findByKey(limitMinimumKey(id, metric));
    const minimum = row?.[minimums.map.minimum];
    if (typeof minimum === "number") {
      return { entityId: id, minimum };
    }
  }
  return undefined;
};

/**
 * Why a limit's hard value breaks the minimum in effect for its entity and
 * metric, or undefined if it doesn't, or the limit lacks any of them.
 */
export const minimumError = (
  minimums: Table,
  limit: Record<string, VuuRowDataItemType>,
): string | undefined => {
  const { entity_id, hard, metric } = limit;
  if (
    typeof entity_id !== "string" ||
    typeof metric !== "string" ||
    typeof hard !== "number"
  ) {
    return undefined;
  }
  const resolved = resolveMinimum(minimums, entity_id, metric);
  if (resolved === undefined || hard >= resolved.minimum) {
    return undefined;
  }
  const setBy =
    resolved.entityId === entity_id ? "" : `, set on ${resolved.entityId}`;
  return `Hard must be at least ${resolved.minimum} for ${metric}${setBy}`;
};
