import type { TableSchema } from "@vuu-ui/vuu-data-types";
import type { VuuRowDataItemType } from "@vuu-ui/vuu-protocol-types";
import { describe, expect, it } from "vitest";
import {
  EditHandler,
  parseChangeDescription,
} from "../src/core/module/EditHandler";
import {
  type SessionRowAction,
  setRowAction,
} from "../src/core/module/session-row-actions";
import { VUU_DEFAULT_COLUMNS } from "../src/default-column-definitions";
import { Table } from "../src/Table";

const ruleColumns = [
  { name: "name", serverDataType: "string" },
  { name: "threshold", label: "Threshold", serverDataType: "int" },
] as const;

const rulesSchema: TableSchema = {
  columns: [
    { name: "rule_id", serverDataType: "string" },
    { name: "active", serverDataType: "boolean" },
    ...ruleColumns,
    { name: "change", serverDataType: "string" },
    { name: "changed_by", serverDataType: "string" },
    ...VUU_DEFAULT_COLUMNS,
  ],
  key: "rule_id",
  table: { module: "TEST", table: "rules" },
};

const sessionSchema: TableSchema = {
  columns: [
    { name: "rule_id", serverDataType: "string" },
    ...ruleColumns,
    { name: "editChange", serverDataType: "string" },
    { name: "vuuAction", serverDataType: "string" },
    { name: "vuuMsg", serverDataType: "string" },
  ],
  key: "rule_id",
  table: { module: "TEST", table: "session-rules" },
};

const columnMap = (schema: TableSchema) =>
  Object.fromEntries(schema.columns.map(({ name }, i) => [name, i]));

const thresholdAboveZero = ({ threshold }: Record<string, unknown>) =>
  Number(threshold) > 0 ? undefined : "threshold must be above zero";

const setup = (
  props: Partial<ConstructorParameters<typeof EditHandler>[0]> = {
    validate: thresholdAboveZero,
  },
) => {
  const rules = new Table(rulesSchema, [], columnMap(rulesSchema));
  const changes = new EditHandler({
    columns: ruleColumns,
    entityName: "rule",
    table: rules,
    user: "ops",
    ...props,
  });

  /** A session table holding these rows, as an edit session would. */
  const session = (
    ...rows: {
      rule_id: string;
      vuuAction: SessionRowAction;
      [c: string]: unknown;
    }[]
  ) => {
    const table = new Table(
      sessionSchema,
      rows.map((row) =>
        sessionSchema.columns.map(
          ({ name }) => (row[name] ?? "") as VuuRowDataItemType,
        ),
      ),
      columnMap(sessionSchema),
    );
    for (const { rule_id, vuuAction } of rows) {
      setRowAction(table, rule_id, vuuAction);
    }
    return table;
  };

  const rule = (key: string) => {
    const row = rules.findByKey(key);
    return row === undefined
      ? undefined
      : Object.fromEntries(
          ["active", "change", "changed_by", "name", "threshold"].map(
            (name) => [name, row[rules.map[name]]],
          ),
        );
  };
  return { changes, rule, rules, session };
};

describe("EditHandler", () => {
  it("adds a rule that is not active until the next business day", () => {
    const { changes, rule, session } = setup();
    const add = { name: "Fat finger", rule_id: "R1", threshold: 10 };
    expect(changes.save(session({ ...add, vuuAction: "addRow" }))).toEqual({
      type: "SUCCESS_RESULT",
      data: undefined,
    });
    expect(rule("R1")).toMatchObject({
      active: false,
      change: "New rule",
      changed_by: "ops",
    });
    changes.activatePending();
    expect(rule("R1")).toMatchObject({ active: true, change: "" });
  });

  it("holds a change to an active rule, and describes it", () => {
    const { changes, rule, session } = setup();
    const add = { name: "Fat finger", rule_id: "R1", threshold: 10 };
    changes.save(session({ ...add, vuuAction: "addRow" }));
    changes.activatePending();

    const edit = session({ ...add, threshold: 20, vuuAction: "editCell" });
    changes.describeEdits(edit);
    expect(edit.data[0][edit.map.editChange]).toBe("threshold changed to 20");
    changes.save(edit);
    expect(rule("R1")).toMatchObject({
      active: true,
      change: "threshold changed to 20",
      threshold: 10,
    });
    changes.activatePending();
    expect(rule("R1")).toMatchObject({ change: "", threshold: 20 });
  });

  it("saves nothing when a row is invalid", () => {
    const { changes, rule, session } = setup();
    const result = changes.save(
      session(
        { name: "A", rule_id: "R1", threshold: 10, vuuAction: "addRow" },
        { name: "B", rule_id: "R2", threshold: 0, vuuAction: "addRow" },
      ),
    );
    expect(result).toEqual({
      type: "ERROR_RESULT",
      errorMessage:
        "1 rule could not be saved. R2: threshold must be above zero",
    });
    expect(rule("R1")).toBeUndefined();
  });

  it("treats rows loaded with active true as Active", () => {
    const { changes, rule, rules, session } = setup();
    rules.insert(
      rules.schema.columns.map(
        ({ name }) =>
          ({ rule_id: "R1", active: true, name: "Fat finger", threshold: 10 })[
            name
          ] ?? "",
      ),
    );
    const edit = session({
      name: "Fat finger",
      rule_id: "R1",
      threshold: 20,
      vuuAction: "editCell",
    });
    changes.describeEdits(edit);
    expect(edit.data[0][edit.map.editChange]).toBe("threshold changed to 20");
    changes.save(edit);
    expect(rule("R1")).toMatchObject({
      active: true,
      change: "threshold changed to 20",
      threshold: 10,
    });
  });

  it("by default requires a value in every required column", () => {
    const { changes, rule, session } = setup({
      columns: [{ ...ruleColumns[0], required: true }, ruleColumns[1]],
    });
    expect(
      changes.save(
        session(
          { name: "", rule_id: "R1", threshold: 10, vuuAction: "addRow" },
          { name: "B", rule_id: "R2", vuuAction: "addRow" },
        ),
      ),
    ).toEqual({
      type: "ERROR_RESULT",
      errorMessage: "1 rule could not be saved. R1: name is required",
    });
    expect(rule("R2")).toBeUndefined();
  });
});

describe("parseChangeDescription", () => {
  it("gives the change to each column, in order", () => {
    expect(
      parseChangeDescription("soft changed to 1000, warning changed to 2000"),
    ).toEqual([
      { column: "soft", value: "1000" },
      { column: "warning", value: "2000" },
    ]);
  });

  it("keeps a value with spaces whole", () => {
    expect(
      parseChangeDescription("metric changed to Max order quantity"),
    ).toEqual([{ column: "metric", value: "Max order quantity" }]);
  });

  it("gives undefined for a description that isn't column changes", () => {
    expect(parseChangeDescription("")).toBeUndefined();
    expect(parseChangeDescription("New limit")).toBeUndefined();
    expect(parseChangeDescription("Set to delete")).toBeUndefined();
  });
});
