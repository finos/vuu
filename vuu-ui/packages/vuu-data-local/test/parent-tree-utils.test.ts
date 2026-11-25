import type { DataSourceRowWithBigint } from "@vuu-ui/vuu-data-types";
import { metadataKeys } from "@vuu-ui/vuu-utils";
import { describe, expect, it } from "vitest";
import {
  TreeExpansionState,
  buildParentTree,
  getDescendants,
} from "../src/array-data-source/parent-tree-utils";

const { COUNT, DEPTH, IDX, IS_EXPANDED, IS_LEAF, KEY, count } = metadataKeys;

// data columns: id, parent, name
const PARENT = count + 1;
const NAME = count + 2;

const row = (id: string, parent: string | null, name = id) =>
  [
    0,
    0,
    true,
    false,
    1,
    0,
    id,
    0,
    0,
    false,
    id,
    parent,
    name,
  ] as unknown as DataSourceRowWithBigint;

// firm
//   le1
//     desk1
//       book1
//     desk2
//   le2
const rows = [
  row("firm", null),
  row("le1", "firm"),
  row("desk1", "le1"),
  row("book1", "desk1"),
  row("desk2", "le1"),
  row("le2", "firm"),
];

const summary = (tree: { rows: DataSourceRowWithBigint[] }) =>
  tree.rows.map(
    (r) =>
      `${r[IDX]}:${r[KEY]} d${r[DEPTH]} c${r[COUNT]}${r[IS_LEAF] ? " leaf" : r[IS_EXPANDED] ? " open" : " closed"}`,
  );

const keys = (tree: { rows: DataSourceRowWithBigint[] }) =>
  tree.rows.map((r) => r[KEY]);

describe("buildParentTree", () => {
  it("shows only the roots when everything is collapsed", () => {
    const tree = buildParentTree({
      expansion: new TreeExpansionState(),
      parentIndex: PARENT,
      rows,
    });
    expect(summary(tree)).toEqual(["0:firm d1 c2 closed"]);
  });

  it("expands rows within openDepth, depth first", () => {
    const tree = buildParentTree({
      expansion: new TreeExpansionState(2),
      parentIndex: PARENT,
      rows,
    });
    expect(summary(tree)).toEqual([
      "0:firm d1 c2 open",
      "1:le1 d2 c2 open",
      "2:desk1 d3 c1 closed",
      "3:desk2 d3 c0 leaf",
      "4:le2 d2 c0 leaf",
    ]);
  });

  it("opens and closes rows, closing every expanded row below", () => {
    const expansion = new TreeExpansionState(99);
    const build = () =>
      buildParentTree({ expansion, parentIndex: PARENT, rows });
    const { children } = build();
    expansion.close("le1", getDescendants(children, "le1"), false);
    expect(keys(build())).toEqual(["firm", "le1", "le2"]);
    expansion.open("le1", false);
    expect(keys(build())).toEqual(["firm", "le1", "desk1", "desk2", "le2"]);
  });

  it("makes a root of a row whose parent is missing, empty or in a cycle", () => {
    const tree = buildParentTree({
      expansion: new TreeExpansionState(99),
      parentIndex: PARENT,
      rows: [
        row("a", "missing"),
        row("b", ""),
        row("x", "y"),
        row("y", "x"),
        row("z", "y"),
      ],
    });
    expect(summary(tree)).toEqual([
      "0:a d1 c0 leaf",
      "1:b d1 c0 leaf",
      "2:x d1 c0 leaf",
      "3:y d1 c1 open",
      "4:z d2 c0 leaf",
    ]);
  });

  it("sorts among siblings", () => {
    const tree = buildParentTree({
      expansion: new TreeExpansionState(99),
      parentIndex: PARENT,
      rows,
      sort: (r1, r2) =>
        r1[NAME] < r2[NAME] ? 1 : r1[NAME] > r2[NAME] ? -1 : 0,
    });
    expect(keys(tree)).toEqual([
      "firm",
      "le2",
      "le1",
      "desk2",
      "desk1",
      "book1",
    ]);
  });

  it("shows filter matches with their ancestors, expanded", () => {
    const expansion = new TreeExpansionState();
    const tree = buildParentTree({
      expansion,
      filter: (r) => r[KEY] === "book1",
      parentIndex: PARENT,
      rows,
    });
    expect(summary(tree)).toEqual([
      "0:firm d1 c1 open",
      "1:le1 d2 c1 open",
      "2:desk1 d3 c1 open",
      "3:book1 d4 c0 leaf",
    ]);
  });

  it("restores the user's expanded state when the filter is cleared", () => {
    const expansion = new TreeExpansionState(1);
    const filter = (r: DataSourceRowWithBigint) => r[KEY] === "book1";
    const tree = buildParentTree({
      expansion,
      filter,
      parentIndex: PARENT,
      rows,
    });
    expansion.close("le1", getDescendants(tree.children, "le1"), true);
    expect(
      keys(buildParentTree({ expansion, filter, parentIndex: PARENT, rows })),
    ).toEqual(["firm", "le1"]);
    expansion.clearFilterState();
    expect(
      keys(buildParentTree({ expansion, parentIndex: PARENT, rows })),
    ).toEqual(["firm", "le1", "le2"]);
  });

  it("moves a row with its subtree when its parent changes", () => {
    const moved = rows.map((r) =>
      r[KEY] === "desk1" ? row("desk1", "le2") : r,
    );
    const tree = buildParentTree({
      expansion: new TreeExpansionState(99),
      parentIndex: PARENT,
      rows: moved,
    });
    expect(keys(tree)).toEqual([
      "firm",
      "le1",
      "desk2",
      "le2",
      "desk1",
      "book1",
    ]);
  });

  it("starts a row inserted later collapsed, unless within openDepth", () => {
    const expansion = new TreeExpansionState(1);
    buildParentTree({ expansion, parentIndex: PARENT, rows });
    expansion.open("le1", false);
    const tree = buildParentTree({
      expansion,
      parentIndex: PARENT,
      rows: [...rows, row("book2", "desk2")],
    });
    expect(summary(tree)).toEqual([
      "0:firm d1 c2 open",
      "1:le1 d2 c2 open",
      "2:desk1 d3 c1 closed",
      "3:desk2 d3 c1 closed",
      "4:le2 d2 c0 leaf",
    ]);
  });
});
