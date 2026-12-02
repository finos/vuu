import type { SchemaColumn } from "@vuu-ui/vuu-data-types";
import type { VuuRowDataItemType } from "@vuu-ui/vuu-protocol-types";
import type { Table } from "../Table";

export type LimitEntityType =
  | "Firm"
  | "Legal entity"
  | "Desk"
  | "Book"
  | "Trader";

export interface LimitEntity {
  entity_id: string;
  entity_type: LimitEntityType;
  name: string;
  /** The entity above this one, blank for the Firm. */
  parent_id: string;
}

/**
 * The entities limits attach to, as a hierarchy: legal entities under the
 * Firm, desks under legal entities, books and traders under desks.
 */
export const LIMIT_ENTITIES: readonly LimitEntity[] = [
  { entity_id: "FIRM", entity_type: "Firm", name: "Firm", parent_id: "" },
  {
    entity_id: "LE-UK",
    entity_type: "Legal entity",
    name: "UK Ltd",
    parent_id: "FIRM",
  },
  {
    entity_id: "LE-US",
    entity_type: "Legal entity",
    name: "US Inc",
    parent_id: "FIRM",
  },
  {
    entity_id: "DESK-EQD",
    entity_type: "Desk",
    name: "Equity derivatives",
    parent_id: "LE-UK",
  },
  {
    entity_id: "DESK-CASH",
    entity_type: "Desk",
    name: "Cash equities",
    parent_id: "LE-UK",
  },
  {
    entity_id: "DESK-RATES",
    entity_type: "Desk",
    name: "Rates",
    parent_id: "LE-US",
  },
  {
    entity_id: "BOOK-EQD-01",
    entity_type: "Book",
    name: "Index options",
    parent_id: "DESK-EQD",
  },
  {
    entity_id: "BOOK-EQD-02",
    entity_type: "Book",
    name: "Single stock options",
    parent_id: "DESK-EQD",
  },
  {
    entity_id: "BOOK-CASH-01",
    entity_type: "Book",
    name: "UK cash",
    parent_id: "DESK-CASH",
  },
  {
    entity_id: "BOOK-RATES-01",
    entity_type: "Book",
    name: "Govt bonds",
    parent_id: "DESK-RATES",
  },
  {
    entity_id: "TRD-JSMITH",
    entity_type: "Trader",
    name: "J Smith",
    parent_id: "DESK-EQD",
  },
  {
    entity_id: "TRD-AKHAN",
    entity_type: "Trader",
    name: "A Khan",
    parent_id: "DESK-CASH",
  },
  {
    entity_id: "BOOK-EQD-03",
    entity_type: "Book",
    name: "Exotics",
    parent_id: "DESK-EQD",
  },
  {
    entity_id: "TRD-LCHEN",
    entity_type: "Trader",
    name: "L Chen",
    parent_id: "DESK-EQD",
  },
  {
    entity_id: "BOOK-CASH-02",
    entity_type: "Book",
    name: "European cash",
    parent_id: "DESK-CASH",
  },
  {
    entity_id: "TRD-MROSSI",
    entity_type: "Trader",
    name: "M Rossi",
    parent_id: "DESK-CASH",
  },
  {
    entity_id: "BOOK-RATES-02",
    entity_type: "Book",
    name: "Swaps",
    parent_id: "DESK-RATES",
  },
  {
    entity_id: "BOOK-RATES-03",
    entity_type: "Book",
    name: "Inflation",
    parent_id: "DESK-RATES",
  },
  {
    entity_id: "TRD-PDIAZ",
    entity_type: "Trader",
    name: "P Diaz",
    parent_id: "DESK-RATES",
  },
];

/**
 * How a value set on an entity applies to the entities below it.
 * - override: an entity's own value replaces its parent's, higher or lower.
 * - cap: an entity can only go lower than its parent. Its own value must not
 *   be above its parent's effective value.
 */
export type EntityLimitRule = "override" | "cap";

export interface EntityLimitMetric {
  /** The column holding the entity's own value, blank when not set. */
  column: string;
  /** The column holding the value that applies: own, or inherited. */
  effectiveColumn: string;
  label: string;
  rule: EntityLimitRule;
}

const metric = (
  column: string,
  label: string,
  rule: EntityLimitRule,
): EntityLimitMetric => ({
  column,
  effectiveColumn: `${column}_eff`,
  label,
  rule,
});

/** The metrics of the entityLimits table. */
export const ENTITY_LIMIT_METRICS: readonly EntityLimitMetric[] = [
  metric("max_order_qty", "Max order quantity", "override"),
  metric("max_order_notional", "Max order notional", "override"),
  metric("orders_per_sec", "Orders per second", "override"),
  metric("var", "VaR", "cap"),
  metric("drawdown", "Drawdown", "cap"),
];

const readOnly = { editable: false } as const;

/** Columns of an entityLimits row, in table order. */
export const entityLimitColumns: SchemaColumn[] = [
  { name: "entity_id", serverDataType: "string", ...readOnly },
  { name: "parent_id", serverDataType: "string", ...readOnly },
  { name: "name", serverDataType: "string", ...readOnly },
  { name: "entity_type", serverDataType: "string", ...readOnly },
  ...ENTITY_LIMIT_METRICS.flatMap<SchemaColumn>(
    ({ column, effectiveColumn }) => [
      { name: column, serverDataType: "double" },
      { name: effectiveColumn, serverDataType: "double", ...readOnly },
    ],
  ),
];

const isBlank = (value: unknown): value is null | undefined | "" =>
  value === undefined || value === null || value === "";

/** An own value: blank, or a number greater than zero. */
export const validateEntityLimitValue = (
  column: string,
  value: VuuRowDataItemType,
): string | undefined => {
  const metric = ENTITY_LIMIT_METRICS.find(
    (metric) => metric.column === column,
  );
  if (isBlank(value) || metric === undefined) {
    return undefined;
  }
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? undefined
    : `${metric.label} must be a number greater than zero`;
};

type EffectiveValue = number | null;

const ownValue = (value: unknown): EffectiveValue =>
  isBlank(value) ? null : Number(value);

const resolve = (
  rule: EntityLimitRule,
  own: EffectiveValue,
  parent: EffectiveValue,
) => {
  if (own === null) return parent;
  if (rule === "override" || parent === null) return own;
  return Math.min(own, parent);
};

/**
 * Sets the effective value of every metric of every row of an entityLimits
 * table, or of a session table copied from one. A row whose parent isn't in
 * the table takes its parent's effective values from `inheritedValue`. A
 * chain of parents that leads back to itself is broken where it closes.
 *
 * Returns, by key, the first cap each row breaks: an own value above its
 * parent's effective value.
 */
export const resolveEntityLimits = (
  table: Table,
  inheritedValue: (
    parentKey: string,
    effectiveColumn: string,
  ) => EffectiveValue = () => null,
): Map<string, string> => {
  const { map } = table;
  const keyIndex = map[table.schema.key];
  const parentIndex = map.parent_id;
  const rowsByKey = new Map(
    table.data.map((row) => [String(row[keyIndex]), row]),
  );
  const breaches = new Map<string, string>();

  for (const { column, effectiveColumn, label, rule } of ENTITY_LIMIT_METRICS) {
    const resolved = new Map<string, EffectiveValue>();
    const resolving = new Set<string>();

    const effectiveValue = (key: string): EffectiveValue => {
      const known = resolved.get(key);
      if (known !== undefined) return known;
      const row = rowsByKey.get(key) as (typeof table.data)[number];
      resolving.add(key);
      const parentKey = String(row[parentIndex] ?? "");
      let parentValue: EffectiveValue = null;
      if (parentKey !== "" && !resolving.has(parentKey)) {
        parentValue = rowsByKey.has(parentKey)
          ? effectiveValue(parentKey)
          : inheritedValue(parentKey, effectiveColumn);
      }
      resolving.delete(key);
      const own = ownValue(row[map[column]]);
      if (
        rule === "cap" &&
        own !== null &&
        parentValue !== null &&
        own > parentValue &&
        !breaches.has(key)
      ) {
        breaches.set(
          key,
          `${label} ${own} is above ${parentValue}, the limit of ${parentKey}`,
        );
      }
      const value = resolve(rule, own, parentValue);
      resolved.set(key, value);
      return value;
    };

    for (const [key, row] of rowsByKey) {
      const value = effectiveValue(key);
      if (ownValue(row[map[effectiveColumn]]) !== value) {
        table.update(key, effectiveColumn, value as VuuRowDataItemType);
      }
    }
  }
  return breaches;
};

export interface OwnValue {
  key: string;
  value: number;
}

/**
 * The rows below a row, at any depth, that set their own value in a
 * column, in tree order.
 */
export const ownValuesBelow = (
  table: Table,
  key: string,
  column: string,
): OwnValue[] => {
  const { map } = table;
  const keyIndex = map[table.schema.key];
  const parentIndex = map.parent_id;
  const childrenByParent = new Map<string, (typeof table.data)[number][]>();
  for (const row of table.data) {
    const parentKey = String(row[parentIndex] ?? "");
    const children = childrenByParent.get(parentKey);
    if (children) {
      children.push(row);
    } else {
      childrenByParent.set(parentKey, [row]);
    }
  }
  const ownValues: OwnValue[] = [];
  const visited = new Set([key]);
  const visit = (parentKey: string) => {
    for (const row of childrenByParent.get(parentKey) ?? []) {
      const childKey = String(row[keyIndex]);
      if (visited.has(childKey)) continue;
      visited.add(childKey);
      const value = ownValue(row[map[column]]);
      if (value !== null) {
        ownValues.push({ key: childKey, value });
      }
      visit(childKey);
    }
  };
  visit(key);
  return ownValues;
};
