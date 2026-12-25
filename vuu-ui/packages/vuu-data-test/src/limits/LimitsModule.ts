import type { SchemaColumn, TableSchema } from "@vuu-ui/vuu-data-types";
import type { VuuRowDataItemType } from "@vuu-ui/vuu-protocol-types";
import {
  type RpcMenuService,
  type RpcService,
  type ServiceHandler,
  type SessionTableDef,
  VuuModule,
} from "../core/module/VuuModule";
import { EditHandler } from "../core/module/EditHandler";
import {
  VUU_ACTION_COLUMN,
  getRowAction,
} from "../core/module/session-row-actions";
import tableContainer from "../core/table/TableContainer";
import { VUU_DEFAULT_COLUMNS } from "../default-column-definitions";
import { buildDataColumnMap, type Table } from "../Table";
import {
  ENTITY_LIMIT_METRICS,
  LIMIT_ENTITIES,
  entityLimitColumns,
  ownValuesBelow,
  resolveEntityLimits,
  validateEntityLimitValue,
} from "./entity-limits";
import {
  limitMinimumColumns,
  limitMinimumRows,
  minimumError,
} from "./limit-minimums";
import { seededLimits } from "./seeded-limits";

export type LimitsTableName =
  "limitDefinitions" | "limitMinimums" | "entities" | "entityLimits";

export const LIMIT_DEFINITIONS_TABLE = {
  module: "LIMITS",
  table: "limitDefinitions",
} as const;

export const ENTITIES_TABLE = { module: "LIMITS", table: "entities" } as const;

export const LIMIT_MINIMUMS_TABLE = {
  module: "LIMITS",
  table: "limitMinimums",
} as const;

export const ENTITY_LIMITS_TABLE = {
  module: "LIMITS",
  table: "entityLimits",
} as const;

export type LimitPeriod =
  | "Per order"
  | "Per second"
  | "Intraday"
  | "Overnight"
  | "Daily"
  | "MTD"
  | "YTD";

export const LIMIT_PERIODS: readonly LimitPeriod[] = [
  "Per order",
  "Per second",
  "Intraday",
  "Overnight",
  "Daily",
  "MTD",
  "YTD",
];

export type LimitMetricFamily =
  | "Order"
  | "Throughput"
  | "Position"
  | "Sensitivity"
  | "Portfolio risk"
  | "P&L stop-loss"
  | "Credit";

interface LimitMetric {
  family: LimitMetricFamily;
  periods: readonly LimitPeriod[];
}

const metrics = (
  family: LimitMetricFamily,
  periods: readonly LimitPeriod[],
  names: string[],
): [string, LimitMetric][] => names.map((name) => [name, { family, periods }]);

/** The metrics a limit can be defined on, with the periods each allows. */
export const LIMIT_METRICS: Readonly<Record<string, LimitMetric>> =
  Object.fromEntries([
    ...metrics(
      "Order",
      ["Per order"],
      [
        "Max order quantity",
        "Max order notional",
        "Price collar %",
        "Max % of ADV",
      ],
    ),
    ...metrics(
      "Throughput",
      ["Per second", "Daily"],
      ["Orders per second", "Messages per second", "Order-to-trade ratio"],
    ),
    ...metrics(
      "Position",
      ["Intraday", "Overnight"],
      ["Gross position", "Net position", "Long notional", "Short notional"],
    ),
    ...metrics(
      "Sensitivity",
      ["Intraday", "Overnight"],
      ["Delta", "Gamma", "Vega", "DV01"],
    ),
    ...metrics("Portfolio risk", ["Daily"], ["VaR", "Stress loss"]),
    ...metrics("P&L stop-loss", ["Daily", "MTD", "YTD"], ["Drawdown"]),
    ...metrics("Credit", ["Daily"], ["Counterparty PFE", "Settlement limit"]),
  ]);

export const LIMIT_METRIC_NAMES = Object.keys(LIMIT_METRICS);

export const LIMIT_CURRENCIES = ["USD", "EUR", "GBP", "JPY"] as const;

/** The user who makes every change. The local module has no user identity. */
export const LIMITS_USER = "trader";

const insertOnly = { editable: { insert: true, update: false } } as const;
const readOnly = { editable: false } as const;

/**
 * Columns of a limit that the user enters, labelled as the limits table
 * shows them.
 */
const definitionColumns: (SchemaColumn & { label: string })[] = [
  {
    name: "entity_id",
    label: "Entity",
    serverDataType: "string",
    ...insertOnly,
  },
  { name: "metric", label: "Metric", serverDataType: "string", ...insertOnly },
  { name: "scope", label: "Scope", serverDataType: "string", ...insertOnly },
  { name: "period", label: "Period", serverDataType: "string", ...insertOnly },
  { name: "warning", label: "Warning", serverDataType: "double" },
  { name: "soft", label: "Soft", serverDataType: "double" },
  { name: "hard", label: "Hard", serverDataType: "double" },
  { name: "currency", label: "Ccy", serverDataType: "string" },
  { name: "effective_from", label: "From", serverDataType: "epochtimestamp" },
  { name: "effective_to", label: "To", serverDataType: "epochtimestamp" },
  { name: "owner", label: "Owner", serverDataType: "string" },
];

/** The label of a limit column, as the limits table shows it. */
const label = (column: string) =>
  definitionColumns.find(({ name }) => name === column)?.label ?? column;

/** Columns of a limit, in CSV template order, that are entered by the user. */
export const LIMIT_DEFINITION_COLUMNS = definitionColumns.map(
  ({ name }) => name,
);

/** Columns a limit must have. The others may be blank. */
export const LIMIT_REQUIRED_COLUMNS: readonly string[] = [
  "entity_id",
  "metric",
  "period",
  "hard",
];

const limitKeyColumn: SchemaColumn = {
  name: "limit_key",
  serverDataType: "string",
  ...readOnly,
};

export const limitsSchemas: Record<LimitsTableName, TableSchema> = {
  entities: {
    columns: [
      { name: "entity_id", serverDataType: "string" },
      { name: "parent_id", serverDataType: "string" },
      { name: "name", serverDataType: "string" },
      { name: "entity_type", serverDataType: "string" },
    ],
    key: "entity_id",
    table: ENTITIES_TABLE,
  },
  entityLimits: {
    columns: entityLimitColumns,
    key: "entity_id",
    table: ENTITY_LIMITS_TABLE,
  },
  limitDefinitions: {
    columns: [
      limitKeyColumn,
      { name: "active", serverDataType: "boolean" },
      { name: "entity_type", serverDataType: "string" },
      { name: "metric_family", serverDataType: "string" },
      ...definitionColumns,
      { name: "change", serverDataType: "string" },
      { name: "changed_by", serverDataType: "string" },
      ...VUU_DEFAULT_COLUMNS,
    ],
    key: "limit_key",
    table: LIMIT_DEFINITIONS_TABLE,
  },
  limitMinimums: {
    columns: limitMinimumColumns,
    key: "minimum_key",
    table: LIMIT_MINIMUMS_TABLE,
  },
};

const isBlank = (value: unknown) =>
  value === undefined || value === null || value === "";

const isNumber = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value);

/**
 * Rules for a single value, applied to cell edits, added rows and imported
 * CSV values. A blank value is accepted: required columns, and rules across
 * columns, are checked when changes are saved, see
 * {@link validateLimitDefinition}. No value may contain a comma: `change`
 * and `editChange` list column changes separated by commas.
 */
export const validateLimitValue = (
  column: string,
  value: VuuRowDataItemType,
): string | undefined => {
  if (isBlank(value)) {
    return undefined;
  }
  if (typeof value === "string" && value.includes(",")) {
    return `${label(column)} must not contain a comma`;
  }
  switch (column) {
    case "entity_id":
      return LIMIT_ENTITIES.some(({ entity_id }) => entity_id === value)
        ? undefined
        : `${label("entity_id")} ${value} is not known`;
    case "metric":
      return LIMIT_METRIC_NAMES.includes(String(value))
        ? undefined
        : `${label("metric")} ${value} is not known`;
    case "period":
      return (LIMIT_PERIODS as readonly unknown[]).includes(value)
        ? undefined
        : `${label("period")} must be one of ${LIMIT_PERIODS.join(", ")}`;
    case "warning":
    case "soft":
    case "hard":
      return isNumber(value) && Number(value) > 0
        ? undefined
        : `${label(column)} must be a number greater than zero`;
    case "currency":
      return (LIMIT_CURRENCIES as readonly unknown[]).includes(value)
        ? undefined
        : `${label("currency")} must be one of ${LIMIT_CURRENCIES.join(", ")}`;
    default:
      return undefined;
  }
};

/**
 * Rules for a whole limit, applied when changes are saved. Returns the
 * first error found.
 */
export const validateLimitDefinition = (
  limit: Record<string, VuuRowDataItemType>,
): string | undefined => {
  for (const column of LIMIT_REQUIRED_COLUMNS) {
    if (isBlank(limit[column])) {
      return `${label(column)} is required`;
    }
  }
  for (const column of LIMIT_DEFINITION_COLUMNS) {
    const error = validateLimitValue(column, limit[column]);
    if (error) return error;
  }
  const { effective_from, effective_to, hard, metric, period, soft, warning } =
    limit;
  if (!LIMIT_METRICS[String(metric)].periods.includes(period as LimitPeriod)) {
    return `${label("period")} of ${metric} must be ${LIMIT_METRICS[String(metric)].periods.join(" or ")}`;
  }
  if (!isBlank(soft) && Number(soft) > Number(hard)) {
    return `${label("soft")} must not be greater than ${label("hard")}`;
  }
  if (!isBlank(warning) && Number(warning) > Number(soft || hard)) {
    return `${label("warning")} must not be greater than ${label("soft")} or ${label("hard")}`;
  }
  if (!isBlank(effective_to) && Number(effective_to) < Number(effective_from)) {
    return `${label("effective_to")} must not be before ${label("effective_from")}`;
  }
  return undefined;
};

/** Own values of the entity limits the module starts with, by entity. */
const INITIAL_ENTITY_LIMITS: Record<string, Record<string, number>> = {
  FIRM: {
    max_order_qty: 1_000_000,
    max_order_notional: 50_000_000,
    orders_per_sec: 500,
    var: 10_000_000,
    drawdown: 2_000_000,
  },
  "LE-US": { var: 4_000_000 },
  "DESK-EQD": { max_order_qty: 250_000, orders_per_sec: 200 },
  "DESK-CASH": { drawdown: 500_000 },
  "DESK-RATES": { max_order_notional: 100_000_000 },
  "BOOK-EQD-02": { max_order_qty: 50_000 },
  "TRD-JSMITH": { orders_per_sec: 20, drawdown: 250_000 },
  "BOOK-RATES-03": { max_order_notional: 25_000_000 },
  "TRD-PDIAZ": { orders_per_sec: 50 },
};

type TableRow = Array<VuuRowDataItemType>;

const entityRows = (): TableRow[] =>
  LIMIT_ENTITIES.map(({ entity_id, entity_type, name, parent_id }) => [
    entity_id,
    parent_id,
    name,
    entity_type,
  ]);

/**
 * A blank value is an empty string, as the Vuu server sends it. Effective
 * values are blank until resolved.
 */
const entityLimitRows = (): TableRow[] =>
  LIMIT_ENTITIES.map(({ entity_id, entity_type, name, parent_id }) => [
    entity_id,
    parent_id,
    name,
    entity_type,
    ...ENTITY_LIMIT_METRICS.flatMap(({ column }) => [
      INITIAL_ENTITY_LIMITS[entity_id]?.[column] ?? "",
      "",
    ]),
  ]);

/** The columns of a limit that decide whether it keeps its minimum. */
const MINIMUM_COLUMNS = new Set(["entity_id", "metric", "hard"]);

const startOfToday = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today.getTime();
};

/**
 * Limits, in two shapes:
 * - entityLimits: one row per entity, in the entity hierarchy. Each metric
 *   has the entity's own value, blank when not set, and the effective value
 *   resolved down the tree, see {@link resolveEntityLimits}. Edited directly
 *   or in an `edit-entityLimits` session, whose save is refused while any
 *   row breaks a cap.
 * - limitDefinitions, described below.
 *
 * Limit definitions, one row per limit. Changes are made in a session table,
 * created from a blueprint, and take effect on the next business day, see
 * {@link EditHandler}.
 *
 * Blueprints: `edit-limitDefinitions` holds the columns a user enters, with
 * their edit rules; `import-limitDefinitions` adds the CSV row number;
 * `export-limitDefinitions` has every column. The edit and import blueprints
 * each save through their own endEditSession service. Every row of an import
 * is a new limit, so its blueprint has no vuuAction.
 */
export class LimitsModule extends VuuModule<LimitsTableName> {
  #nextLimitKey = 1;

  #tables: Record<LimitsTableName, Table> = {
    entities: tableContainer.createTable(
      limitsSchemas.entities,
      entityRows(),
      buildDataColumnMap(limitsSchemas, "entities"),
    ),
    entityLimits: tableContainer.createTable(
      limitsSchemas.entityLimits,
      entityLimitRows(),
      buildDataColumnMap(limitsSchemas, "entityLimits"),
    ),
    limitDefinitions: tableContainer.createTable(
      limitsSchemas.limitDefinitions,
      [],
      buildDataColumnMap(limitsSchemas, "limitDefinitions"),
    ),
    limitMinimums: tableContainer.createTable(
      limitsSchemas.limitMinimums,
      limitMinimumRows(),
      buildDataColumnMap(limitsSchemas, "limitMinimums"),
    ),
  };

  /** A limit's own rules, then the minimum hard limit in effect. */
  #validateLimit = (limit: Record<string, VuuRowDataItemType>) =>
    validateLimitDefinition(limit) ??
    minimumError(this.#tables.limitMinimums, limit);

  #editHandler = new EditHandler({
    columns: definitionColumns,
    entityName: "limit",
    newValues: ({ effective_from, entity_id, metric }) => ({
      effective_from: isBlank(effective_from) ? startOfToday() : effective_from,
      entity_type:
        LIMIT_ENTITIES.find((entity) => entity.entity_id === entity_id)
          ?.entity_type ?? "",
      metric_family: LIMIT_METRICS[String(metric)].family,
    }),
    table: this.#tables.limitDefinitions,
    user: LIMITS_USER,
    validate: this.#validateLimit,
  });

  #saveEdits = this.#editHandler.endEditSession((viewPortId) =>
    this.getSessionTable(viewPortId),
  );

  #saveImport = this.#editHandler.endImportSession((viewPortId) =>
    this.getSessionTable(viewPortId),
  );

  /**
   * Saves an edit-entityLimits session: every changed own value, or nothing
   * while any row breaks a cap.
   */
  #saveEntityLimits: ServiceHandler = async (rpcRequest) => {
    if ((rpcRequest.params as { save?: boolean }).save !== true) {
      return { type: "SUCCESS_RESULT", data: undefined };
    }
    const { viewPortId } = rpcRequest.context as { viewPortId: string };
    const sessionTable = this.getSessionTable(viewPortId);
    const { map } = sessionTable;
    const breach = sessionTable.data.find((row) => row[map.vuuMsg]);
    if (breach) {
      return {
        type: "ERROR_RESULT",
        errorMessage: `nothing saved: ${breach[map.vuuMsg]}`,
      };
    }
    const { entityLimits } = this.#tables;
    for (const row of sessionTable.data) {
      const key = String(row[map.entity_id]);
      if (getRowAction(sessionTable, key) !== "editCell") continue;
      const sourceRow = entityLimits.findByKey(key);
      if (sourceRow === undefined) continue;
      for (const { column } of ENTITY_LIMIT_METRICS) {
        const value = row[map[column]];
        if (sourceRow[entityLimits.map[column]] !== value) {
          entityLimits.update(key, column, value);
        }
      }
    }
    return { type: "SUCCESS_RESULT", data: undefined };
  };

  /**
   * getOwnValuesBelow {key, column}: the rows below a row, at any depth,
   * that set their own value in a column, as [{key, value}].
   */
  #getOwnValuesBelow =
    (
      table: (rpcRequest: Parameters<ServiceHandler>[0]) => Table,
    ): ServiceHandler =>
    async (rpcRequest) => {
      const { column, key } = rpcRequest.params as {
        column: string;
        key: string;
      };
      return {
        type: "SUCCESS_RESULT",
        data: ownValuesBelow(table(rpcRequest), key, column),
      };
    };

  protected editableTables: readonly LimitsTableName[] = [
    "entityLimits",
    "limitDefinitions",
  ];

  protected sessionTableDefs: Record<string, SessionTableDef> = {
    "edit-entityLimits": {
      columns: [...entityLimitColumns, VUU_ACTION_COLUMN],
      key: "entity_id",
      services: [
        { rpcName: "endEditSession", service: this.#saveEntityLimits },
        {
          rpcName: "getOwnValuesBelow",
          service: this.#getOwnValuesBelow((rpcRequest) =>
            this.getSessionTable(
              (rpcRequest.context as { viewPortId: string }).viewPortId,
            ),
          ),
        },
      ],
    },
    "edit-limitDefinitions": {
      columns: [
        limitKeyColumn,
        ...definitionColumns,
        { name: "editChange", serverDataType: "string", ...readOnly },
        VUU_ACTION_COLUMN,
      ],
      key: "limit_key",
      services: [{ rpcName: "endEditSession", service: this.#saveEdits }],
    },
    "import-limitDefinitions": {
      columns: [
        limitKeyColumn,
        ...definitionColumns,
        { name: "vuuRowNum", serverDataType: "int" },
      ],
      key: "limit_key",
      services: [{ rpcName: "endEditSession", service: this.#saveImport }],
    },
    "export-limitDefinitions": {
      columns: limitsSchemas.limitDefinitions.columns,
      key: "limit_key",
    },
  };

  #resolvingEntityLimits = false;
  #entityLimitsResolveQueued = false;

  constructor() {
    super("LIMITS");
    const { entityLimits } = this.#tables;
    const resolve = () => {
      this.#entityLimitsResolveQueued = false;
      this.#resolvingEntityLimits = true;
      try {
        resolveEntityLimits(entityLimits);
      } finally {
        this.#resolvingEntityLimits = false;
      }
    };
    // Resolved once every listener has the change, so that none is sent the
    // changed row after the effective values that follow from it.
    const queueResolve = () => {
      if (!this.#resolvingEntityLimits && !this.#entityLimitsResolveQueued) {
        this.#entityLimitsResolveQueued = true;
        queueMicrotask(resolve);
      }
    };
    entityLimits.on("insert", queueResolve);
    entityLimits.on("update", queueResolve);
    entityLimits.on("delete", queueResolve);
    resolve();
  }

  /**
   * An edit-entityLimits session resolves its effective values after every
   * change, and names the cap each row breaks in vuuMsg. In a
   * limitDefinitions session, editChange describes, for each row, the change
   * saving will make.
   */
  protected sessionTableChanged(
    tableName: LimitsTableName,
    sessionTable: Table,
  ) {
    if (tableName === "entityLimits") {
      const { entityLimits } = this.#tables;
      const breaches = resolveEntityLimits(
        sessionTable,
        (parentKey, effectiveColumn) => {
          const value =
            entityLimits.findByKey(parentKey)?.[
              entityLimits.map[effectiveColumn]
            ];
          return value === undefined || value === null || value === ""
            ? null
            : Number(value);
        },
      );
      const keyIndex = sessionTable.map.entity_id;
      const msgIndex = sessionTable.map.vuuMsg;
      for (const row of sessionTable.data) {
        const key = String(row[keyIndex]);
        const message = breaches.get(key) ?? "";
        if (row[msgIndex] !== message) {
          sessionTable.update(key, "vuuMsg", message);
        }
      }
    } else if (tableName === "limitDefinitions") {
      this.#editHandler.describeEdits(sessionTable);
    }
  }

  /**
   * Simulates the start of the next business day: limits with a change take
   * effect. New limits become active, held changes are applied and pending
   * deletes remove their limit. Not a Vuu service: the showcase pages reach it
   * through `window.activatePendingLimits`.
   */
  activatePendingLimits() {
    this.#editHandler.activatePending();
  }

  /**
   * Adds `count` Active limits, the same ones every time, when the
   * limitDefinitions table holds none. Not a Vuu service: a showcase page
   * calls it to start with limits in place.
   */
  seedLimits(count: number) {
    const table = this.#tables.limitDefinitions;
    if (table.data.length > 0) return;
    const now = Date.now();
    for (const limit of seededLimits(count)) {
      const row: Record<string, VuuRowDataItemType> = {
        ...limit,
        active: true,
        change: "",
        changed_by: "",
        limit_key: this.createRowKey(),
        vuuCreatedTimestamp: now,
        vuuMsg: "",
        vuuUpdatedTimestamp: now,
      };
      table.insert(table.schema.columns.map(({ name }) => row[name] ?? ""));
    }
  }

  get menus() {
    return undefined;
  }
  /**
   * getOwnValuesBelow, on an entityLimits viewport, lists the rows below a
   * row that set their own value in a column.
   */
  get services(): Record<LimitsTableName, RpcService[]> {
    return {
      entities: [],
      entityLimits: [
        {
          rpcName: "getOwnValuesBelow",
          service: this.#getOwnValuesBelow(() => this.#tables.entityLimits),
        },
      ],
      limitDefinitions: [],
      limitMinimums: [],
    };
  }
  get menuServices():
    | Record<LimitsTableName, RpcMenuService[] | undefined>
    | undefined {
    return undefined;
  }
  get schemas() {
    return limitsSchemas;
  }
  get tables() {
    return this.#tables;
  }
  get visualLinks() {
    return undefined;
  }

  /** limit_key is generated by the server. */
  protected createRowKey() {
    return `LIM-${String(this.#nextLimitKey++).padStart(4, "0")}`;
  }

  /**
   * A limit whose hard value would be below the minimum in effect for its
   * entity and metric is refused, as the hard value, entity or metric is
   * entered.
   */
  protected validateEdit(
    tableName: LimitsTableName,
    column: string,
    value: VuuRowDataItemType,
    row: Record<string, VuuRowDataItemType>,
  ) {
    if (tableName === "entityLimits") {
      return validateEntityLimitValue(column, value);
    }
    return (
      validateLimitValue(column, value) ??
      (tableName === "limitDefinitions" && MINIMUM_COLUMNS.has(column)
        ? minimumError(this.#tables.limitMinimums, row)
        : undefined)
    );
  }
}

export const limitsModule = new LimitsModule();
