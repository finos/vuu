import type { DataSourceCallbackMessage } from "@vuu-ui/vuu-data-types";
import type { ColumnDescriptor } from "@vuu-ui/vuu-table-types";
import { metadataKeys, Range } from "@vuu-ui/vuu-utils";
import { describe, expect, it } from "vitest";
import { ArrayDataSource } from "../src/array-data-source/array-data-source";

const { DEPTH, IS_EXPANDED, IS_LEAF, KEY } = metadataKeys;

const columnDescriptors: ColumnDescriptor[] = [
  { name: "name", serverDataType: "string" },
  { name: "id", serverDataType: "string" },
  { name: "parent", serverDataType: "string" },
  { name: "limit", serverDataType: "int" },
];

const data = () => [
  ["Firm", "firm", "", 100],
  ["Legal entity 1", "le1", "firm", 50],
  ["Desk 1", "desk1", "le1", 20],
  ["Legal entity 2", "le2", "firm", 70],
];

const nextFrame = () => new Promise((resolve) => setTimeout(resolve, 20));

class TestArrayDataSource extends ArrayDataSource {
  testUpdateRow(row: Array<string | number>, column: string) {
    this.updateRow(row, column);
  }
}

const createDataSource = async (openDepth?: number) => {
  const dataSource = new TestArrayDataSource({
    columnDescriptors,
    data: data(),
    keyColumn: "id",
    tree: { parentColumn: "parent", openDepth },
  });
  let rows: unknown[][] = [];
  await dataSource.subscribe(
    { range: Range(0, 100) },
    (message: DataSourceCallbackMessage) => {
      if (message.type === "viewport-update" && message.rows) {
        if (message.mode === "update") {
          for (const row of message.rows) {
            const idx = rows.findIndex((r) => r[KEY] === row[KEY]);
            rows[idx] = row as unknown[];
          }
        } else {
          rows = message.rows as unknown[][];
        }
      }
    },
  );
  await nextFrame();
  return {
    dataSource,
    keys: () => rows.map((row) => row[KEY]),
    rows: () => rows,
  };
};

describe("ArrayDataSource with a tree", () => {
  it("shows the roots, collapsed, by default", async () => {
    const { dataSource, rows } = await createDataSource();
    expect(dataSource.size).toBe(1);
    expect(
      rows().map((row) => [
        row[KEY],
        row[DEPTH],
        row[IS_EXPANDED],
        row[IS_LEAF],
      ]),
    ).toEqual([["firm", 1, false, false]]);
  });

  it("opens rows within openDepth", async () => {
    const { keys } = await createDataSource(2);
    expect(keys()).toEqual(["firm", "le1", "desk1", "le2"]);
  });

  it("opens and closes a row by key or index", async () => {
    const { dataSource, keys } = await createDataSource();
    dataSource.openTreeNode("firm");
    expect(keys()).toEqual(["firm", "le1", "le2"]);
    dataSource.openTreeNode(1);
    expect(keys()).toEqual(["firm", "le1", "desk1", "le2"]);
    dataSource.closeTreeNode("firm");
    expect(keys()).toEqual(["firm"]);
    dataSource.openTreeNode("firm");
    expect(keys()).toEqual(["firm", "le1", "le2"]);
  });

  it("sorts among siblings", async () => {
    const { dataSource, keys } = await createDataSource(9);
    dataSource.sort = { sortDefs: [{ column: "limit", sortType: "D" }] };
    await nextFrame();
    expect(keys()).toEqual(["firm", "le2", "le1", "desk1"]);
  });

  it("shows filter matches with their ancestors", async () => {
    const { dataSource, keys } = await createDataSource();
    dataSource.filter = { filter: 'id = "desk1"' };
    await nextFrame();
    expect(keys()).toEqual(["firm", "le1", "desk1"]);
    dataSource.filter = { filter: "" };
    await nextFrame();
    expect(keys()).toEqual(["firm"]);
  });

  it("viewport keys are filter matches with their ancestors, open or not", async () => {
    const { dataSource } = await createDataSource();
    expect(dataSource.getViewportKeys()).toEqual([
      "firm",
      "le1",
      "desk1",
      "le2",
    ]);
    dataSource.filter = { filter: 'id = "desk1"' };
    await nextFrame();
    expect(dataSource.getViewportKeys()).toEqual(["firm", "le1", "desk1"]);
  });

  it("sends a changed value without moving the row", async () => {
    const { dataSource, rows } = await createDataSource(9);
    dataSource.testUpdateRow(["Desk 1", "desk1", "le1", 25], "limit");
    expect(rows()[2].slice(-1)).toEqual([25]);
    expect(rows()[2][DEPTH]).toBe(3);
  });

  it("moves a row when its parent changes", async () => {
    const { dataSource, keys } = await createDataSource(9);
    dataSource.testUpdateRow(["Desk 1", "desk1", "le2", 20], "parent");
    expect(keys()).toEqual(["firm", "le1", "le2", "desk1"]);
  });

  it("rejects a tree with groupBy", () => {
    expect(
      () =>
        new ArrayDataSource({
          columnDescriptors,
          data: data(),
          groupBy: ["parent"],
          tree: { parentColumn: "parent" },
        }),
    ).toThrow(/groupBy/);
  });
});
