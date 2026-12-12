import {
  type RpcMenuService,
  sessionTableDefsFor,
  VuuModule,
} from "../core/module/VuuModule";
import { VUU_ACTION_COLUMN } from "../core/module/session-row-actions";
import { buildDataColumnMap, type Table } from "../Table";
import {
  DefaultColumnGenerator,
  defaultGenerators,
} from "../vuu-row-generator";
import tableContainer from "../core/table/TableContainer";
import type { TableSchema } from "@vuu-ui/vuu-data-types";
import type { VuuRowDataItemType } from "@vuu-ui/vuu-protocol-types";
import { withNanoMs } from "../data-utils";
import { toSchemaColumn } from "@vuu-ui/vuu-utils";
import { bondsColumns, bondsRows } from "./bonds";

const DEFAULT_RANGE_LIMITS = {
  maxRangeEnd: 1_000_000,
  maxRangeWidth: 1_000,
};

export type TestTableName =
  | "Bonds"
  | "TestDates"
  | "TwoHundredColumns"
  | "LinkParent"
  | "LinkChild"
  | "ChartTable"
  | "ChartVariantTable"
  | "MaxScrollEndTable"
  | "TestEditEmpty"
  | "TestEdit"
  | "TestEditValidation"
  | "TestTree";

const { RowGenerator } = defaultGenerators;

const generateRows = (tableSchema: TableSchema, count: number) => {
  const columnGenerator = RowGenerator(tableSchema.columns.map((c) => c.name));
  return new Array(count).fill(1).map((_, i) => columnGenerator(i));
};

export const CHART_VARIANT_MAX_SERIES = 50;
export const CHART_VARIANT_PREFIXES = Array.from(
  { length: CHART_VARIANT_MAX_SERIES },
  (_, i) => `series_${String(i + 1).padStart(2, "0")}`,
);
export const CHART_VARIANT_SUFFIXES = ["set_a", "set_b", "set_c"];

const chartVariantColumns: TableSchema["columns"] = [
  { name: "id", serverDataType: "string" },
  { name: "date", serverDataType: "string" },
  ...CHART_VARIANT_PREFIXES.flatMap((prefix) =>
    CHART_VARIANT_SUFFIXES.map((suffix) => ({
      name: `${prefix}_${suffix}`,
      serverDataType: "double" as const,
    })),
  ),
];

// Each set is a fixed fraction of the set_a value for the same prefix.
const chartVariantScale = [1, 0.6, 0.3];

/**
 * 25 days of deterministic values for each <prefix>_set_<x> column.
 */
const chartVariantRows = () =>
  Array.from({ length: 25 }, (_, day) => {
    const date = new Date(Date.UTC(2026, 3, 2 + day))
      .toISOString()
      .slice(0, 10);
    const values = CHART_VARIANT_PREFIXES.flatMap((_, p) => {
      const base = 100 + p * 20 + Math.round(15 * Math.sin((day + p * 3) / 4));
      return chartVariantScale.map((scale) => Math.round(base * scale));
    });
    return [String(day + 1).padStart(3, "0"), date, ...values];
  });

const testEditColumns: TableSchema["columns"] = [
  { name: "id", serverDataType: "string" },
  { name: "description", serverDataType: "string" },
  { name: "quantity", serverDataType: "int" },
  { name: "price", serverDataType: "double" },
  { name: "enabled", serverDataType: "boolean" },
  // { name: "tradeDate", serverDataType: "epochtimestamp" },
  { name: "externalId", serverDataType: "long" },
];

/** Rows form a tree through parentId; name is first, to be the tree column. */
const testTreeColumns: TableSchema["columns"] = [
  { name: "name", serverDataType: "string" },
  { name: "id", serverDataType: "string" },
  { name: "parentId", serverDataType: "string" },
  { name: "maxQuantity", serverDataType: "int" },
  { name: "maxNotional", serverDataType: "double" },
];

export const TEST_EDIT_VALIDATION_QUANTITY_MESSAGE =
  "quantity must be between 1 and 1000";
export const TEST_EDIT_VALIDATION_PRICE_MESSAGE =
  "price must be greater than zero";

/**
 * Server-side rules for the TestEditValidation table, applied to cell edits
 * and to added rows.
 */
const validateTestEditValidation = (
  column: string,
  value: VuuRowDataItemType,
): string | undefined => {
  if (column === "quantity") {
    const quantity = Number(value);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000) {
      return TEST_EDIT_VALIDATION_QUANTITY_MESSAGE;
    }
  } else if (column === "price") {
    const price = Number(value);
    if (!(price > 0)) {
      return TEST_EDIT_VALIDATION_PRICE_MESSAGE;
    }
  }
  return undefined;
};

class TestModule extends VuuModule<TestTableName> {
  #schemas: Record<TestTableName, TableSchema> = {
    Bonds: {
      columns: bondsColumns,
      key: "isin",
      rangeLimits: DEFAULT_RANGE_LIMITS,
      table: { module: "TEST", table: "Bonds" },
    },
    TestDates: {
      columns: [
        {
          name: "id",
          serverDataType: "long",
        },
        {
          name: "tradeDate",
          serverDataType: "epochtimestamp",
        },
        {
          name: "settlementDate",
          serverDataType: "epochtimestamp",
        },
        {
          name: "nanoTimestamp",
          serverDataType: "epochtimestampnano",
        },
      ],
      key: "id",
      rangeLimits: DEFAULT_RANGE_LIMITS,
      table: { module: "TEST", table: "TestDates" },
    },
    TwoHundredColumns: {
      columns: DefaultColumnGenerator(200).map((col) => toSchemaColumn({
        ...col,
        serverDataType: "string",
      })),
      key: "column_1",
      rangeLimits: DEFAULT_RANGE_LIMITS,
      table: { module: "TEST", table: "TwoHundredColumns" },
    },
    LinkParent: {
      columns: [
        { name: "id", serverDataType: "string" },
        { name: "data", serverDataType: "string" },
      ],
      key: "id",
      rangeLimits: DEFAULT_RANGE_LIMITS,
      table: { module: "TEST", table: "LinkParent" },
    },

    LinkChild: {
      columns: [
        { name: "id", serverDataType: "string" },
        { name: "parentId", serverDataType: "string" },
        { name: "data", serverDataType: "string" },
      ],
      key: "id",
      rangeLimits: DEFAULT_RANGE_LIMITS,
      table: { module: "TEST", table: "LinkChild" },
    },
    ChartTable: {
      columns: [
        { name: "id", serverDataType: "string" },
        { name: "date", serverDataType: "string" },
        { name: "price", serverDataType: "double" },
        { name: "price_excluded", serverDataType: "boolean" },
        { name: "volume", serverDataType: "double" },
        { name: "volume_excluded", serverDataType: "boolean" },
      ],
      key: "id",
      rangeLimits: DEFAULT_RANGE_LIMITS,
      table: { module: "TEST", table: "ChartTable" },
    },
    ChartVariantTable: {
      columns: chartVariantColumns,
      key: "id",
      rangeLimits: DEFAULT_RANGE_LIMITS,
      table: { module: "TEST", table: "ChartVariantTable" },
    },
    MaxScrollEndTable: {
      columns: DefaultColumnGenerator(6).map((col) => toSchemaColumn({
        ...col,
        serverDataType: "string",
      })),
      key: "column_1",
      rangeLimits: {
        maxRangeEnd: 500,
        maxRangeWidth: 1_000,
      },
      table: { module: "TEST", table: "MaxScrollEndTable" },
    },
    TestEditEmpty: {
      columns: testEditColumns,
      key: "id",
      rangeLimits: DEFAULT_RANGE_LIMITS,
      table: { module: "TEST", table: "TestEditEmpty" },
    },
    TestEdit: {
      columns: testEditColumns,
      key: "id",
      rangeLimits: DEFAULT_RANGE_LIMITS,
      table: { module: "TEST", table: "TestEdit" },
    },
    TestEditValidation: {
      columns: testEditColumns,
      key: "id",
      rangeLimits: DEFAULT_RANGE_LIMITS,
      table: { module: "TEST", table: "TestEditValidation" },
    },
    TestTree: {
      columns: testTreeColumns,
      key: "id",
      rangeLimits: DEFAULT_RANGE_LIMITS,
      table: { module: "TEST", table: "TestTree" },
    },
  };

  #tables: Record<TestTableName, Table> = {
    Bonds: tableContainer.createTable(
      this.#schemas.Bonds,
      bondsRows(400),
      buildDataColumnMap(this.#schemas, "Bonds"),
    ),
    TestDates: tableContainer.createTable(
      this.#schemas.TestDates,
      // prettier-ignore
      [
        [1000000000000000001n, Date.now(), Date.now(),],
        [1000000000000000002n, Date.now(), Date.now(),],
        [1000000000000000003n, Date.now(), Date.now(),],
        [1000000000000000004n, Date.now(), Date.now(),],
        [1000000000000000005n, Date.now(), Date.now(),],
        [1000000000000000006n, Date.now(), Date.now(),],
        [1000000000000000007n, Date.now(), Date.now(),],
        [1000000000000000008n, Date.now(), Date.now(),],
        [1000000000000000009n, Date.now(), Date.now(),],
        [1000000000000000010n, Date.now(), Date.now(),],
      ],
      buildDataColumnMap(this.#schemas, "TestDates"),
    ),
    TwoHundredColumns: tableContainer.createTable(
      this.#schemas.TwoHundredColumns,
      generateRows(this.#schemas.TwoHundredColumns, 100),
      buildDataColumnMap(this.#schemas, "TwoHundredColumns"),
    ),
    LinkParent: tableContainer.createTable(
      this.#schemas.LinkParent,
      [
        ["1000000001", "data 1"],
        ["1000000002", "data 2"],
        ["1000000003", "data 2"],
      ],
      buildDataColumnMap(this.#schemas, "LinkParent"),
    ),
    LinkChild: tableContainer.createTable(
      this.#schemas.LinkChild,
      [
        ["200001", "1000000001", "child 1 (linked to 001)"],
        ["200002", "1000000001", "child 2 (linked to 001)"],
        ["200003", "1000000001", "child 3 (linked to 001)"],
        ["200004", "1000000001", "child 4 (linked to 001)"],
        ["200005", "1000000001", "child 5 (linked to 001)"],
        ["200006", "1000000001", "child 6 (linked to 001)"],
        ["200007", "1000000001", "child 7 (linked to 001)"],
        ["200008", "1000000001", "child 8 (linked to 001)"],
        ["200009", "1000000002", "child 9 (linked to 002)"],
        ["200010", "1000000003", "child 10  (linked to 003)"],
      ],
      buildDataColumnMap(this.#schemas, "LinkChild"),
    ),
    ChartTable: tableContainer.createTable(
      this.#schemas.ChartTable,
      [
        ["001", "2026-04-02", 100, false, 1000, false],
        ["002", "2026-04-03", 101, false, 999, false],
        ["003", "2026-04-04", 102, false, 1500, false],
        ["004", "2026-04-05", 103, false, 1300, false],
        ["005", "2026-04-06", 104, false, 1002, false],
        ["006", "2026-04-07", 105, false, 1000, true],
        ["007", "2026-04-08", 106, false, 1004, false],
        ["008", "2026-04-09", 107, false, 1040, false],
        ["009", "2026-04-10", 108, false, 1080, false],
        ["010", "2026-04-11", 109, false, 1100, false],
        ["011", "2026-04-12", 109, false, 1102, false],
        ["012", "2026-04-13", 114, false, 1105, false],
        ["013", "2026-04-14", 118, false, 1106, false],
        ["014", "2026-04-15", 125, false, 1107, false],
        ["015", "2026-04-16", 136, false, 1104, false],
        ["016", "2026-04-17", 170, false, 1103, false],
        ["017", "2026-04-18", 145, false, 1100, false],
        ["018", "2026-04-19", 147, false, 1100, false],
        ["019", "2026-04-20", 140, false, 1100, false],
        ["020", "2026-04-21", 138, false, 1100, false],
        ["021", "2026-04-22", 138, false, 1100, false],
        ["022", "2026-04-23", 138, false, 1100, false],
        ["023", "2026-04-24", 120, false, 1200, false],
        ["024", "2026-04-25", 120, false, 1200, false],
        ["025", "2026-04-26", 120, false, 1350, false],
      ],
      buildDataColumnMap(this.#schemas, "ChartTable"),
    ),
    ChartVariantTable: tableContainer.createTable(
      this.#schemas.ChartVariantTable,
      chartVariantRows(),
      buildDataColumnMap(this.#schemas, "ChartVariantTable"),
    ),
    MaxScrollEndTable: tableContainer.createTable(
      this.#schemas.MaxScrollEndTable,
      generateRows(this.#schemas.MaxScrollEndTable, 1_000),
      buildDataColumnMap(this.#schemas, "MaxScrollEndTable"),
    ),
    TestEditEmpty: tableContainer.createTable(
      this.#schemas.TestEditEmpty,
      [],
      buildDataColumnMap(this.#schemas, "TestEditEmpty"),
    ),
    TestEdit: tableContainer.createTable(
      this.#schemas.TestEdit,
      // prettier-ignore
      [
        ["TEST-001", "Alpha", 12, 101.25, true, Date.now(), withNanoMs(Date.now(), 1), 1000000000000000001n],
        ["TEST-002", "Bravo", 24, 202.5, false, Date.now(), withNanoMs(Date.now(), 2), 1000000000000000002n],
        ["TEST-003", "Charlie", 36, 303.75, true, Date.now(), withNanoMs(Date.now(), 3), 1000000000000000003n],
        ["TEST-004", "Delta", 48, 405, true, Date.now(), withNanoMs(Date.now(), 4), 1000000000000000004n],
        ["TEST-005", "Echo", 60, 506.25, false, Date.now(), withNanoMs(Date.now(), 5), 1000000000000000005n],
      ],
      buildDataColumnMap(this.#schemas, "TestEdit"),
    ),
    TestEditValidation: tableContainer.createTable(
      this.#schemas.TestEditValidation,
      // prettier-ignore
      [
        ["VAL-001", "Alpha", 12, 101.25, true, 1001],
        ["VAL-002", "Bravo", 24, 202.5, false, 1002],
        ["VAL-003", "Charlie", 36, 303.75, true, 1003],
        ["VAL-004", "Delta", 48, 405, true, 1004],
        ["VAL-005", "Echo", 60, 506.25, false, 1005],
      ],
      buildDataColumnMap(this.#schemas, "TestEditValidation"),
    ),
    TestTree: tableContainer.createTable(
      this.#schemas.TestTree,
      // prettier-ignore
      [
        ["Firm", "FIRM", "", 10000, 50000000],
        ["Legal entity A", "LE-A", "FIRM", 8000, 30000000],
        ["Equities desk", "DESK-EQ", "LE-A", 5000, 20000000],
        ["Book EQ-1", "BOOK-EQ-1", "DESK-EQ", 2000, 5000000],
        ["Book EQ-2", "BOOK-EQ-2", "DESK-EQ", 3000, 8000000],
        ["Rates desk", "DESK-RT", "LE-A", 4000, 10000000],
        ["Legal entity B", "LE-B", "FIRM", 6000, 20000000],
        ["Book B-1", "BOOK-B-1", "LE-B", 1000, 2000000],
      ],
      buildDataColumnMap(this.#schemas, "TestTree"),
    ),
  };
  constructor() {
    super("TEST");
  }

  get menus() {
    return undefined;
  }
  protected editableTables: readonly TestTableName[] = [
    "ChartTable",
    "TestEdit",
    "TestEditEmpty",
    "TestEditValidation",
    "TestTree",
  ];
  protected sessionTableDefs = {
    ...sessionTableDefsFor(this.#schemas.ChartTable, ["edit"]),
    ...sessionTableDefsFor(this.#schemas.TestEdit, ["edit"]),
    // Only the prices of a TestEdit row are edited.
    "edit-TestEdit-prices": {
      columns: testEditColumns
        .filter(({ name }) => ["id", "quantity", "price"].includes(name))
        .concat(VUU_ACTION_COLUMN),
      key: "id",
    },
    ...sessionTableDefsFor(this.#schemas.TestEditEmpty, ["edit", "import"]),
    ...sessionTableDefsFor(this.#schemas.TestEditValidation, ["edit"]),
  };

  get services() {
    return undefined;
  }

  get menuServices():
    | Record<TestTableName, RpcMenuService[] | undefined>
    | undefined {
    return undefined;
  }

  get schemas() {
    return this.#schemas;
  }

  get tables() {
    return this.#tables;
  }
  get visualLinks() {
    return undefined;
  }

  protected validateEdit(
    tableName: TestTableName,
    column: string,
    value: VuuRowDataItemType,
  ) {
    return tableName === "TestEditValidation"
      ? validateTestEditValidation(column, value)
      : undefined;
  }
}

export const testModule = new TestModule();
