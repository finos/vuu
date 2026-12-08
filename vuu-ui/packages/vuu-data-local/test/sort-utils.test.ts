import type { DataSourceRowWithBigint } from "@vuu-ui/vuu-data-types";
import { describe, expect, it } from "vitest";
import { sortRows } from "../src/array-data-source/sort-utils";

// data columns: name, qty, price
const row = (
  name: string,
  qty: number | null,
  price: number | null,
): DataSourceRowWithBigint =>
  [
    0,
    name,
    true,
    false,
    0,
    0,
    name,
    0,
    0,
    false,
    name,
    qty,
    price,
  ] as DataSourceRowWithBigint;

const columnMap = { name: 10, price: 12, qty: 11 };

const names = (rows: readonly DataSourceRowWithBigint[]) =>
  rows.map((r) => r[10]);

const rows = [
  row("a", 30, 1),
  row("b", null, 2),
  row("c", 10, null),
  row("d", null, 1),
  row("e", 20, 2),
];

describe("sortRows with null values", () => {
  it("puts null first in ascending order, last in descending", () => {
    const ascending = sortRows(
      rows,
      { sortDefs: [{ column: "qty", sortType: "A" }] },
      columnMap,
    );
    expect(names(ascending)).toEqual(["b", "d", "c", "e", "a"]);
    const descending = sortRows(
      rows,
      { sortDefs: [{ column: "qty", sortType: "D" }] },
      columnMap,
    );
    expect(names(descending)).toEqual(["a", "e", "c", "b", "d"]);
  });

  it("sorts null the same way in a second and third sort column", () => {
    const byQtyThenPrice = sortRows(
      [row("a", 1, 5), row("b", 1, null), row("c", 1, 3)],
      {
        sortDefs: [
          { column: "qty", sortType: "A" },
          { column: "price", sortType: "A" },
        ],
      },
      columnMap,
    );
    expect(names(byQtyThenPrice)).toEqual(["b", "c", "a"]);
    const threeColumns = sortRows(
      [row("a", 1, 5), row("b", 1, null), row("c", 1, 3)],
      {
        sortDefs: [
          { column: "qty", sortType: "A" },
          { column: "price", sortType: "D" },
          { column: "name", sortType: "A" },
        ],
      },
      columnMap,
    );
    expect(names(threeColumns)).toEqual(["a", "c", "b"]);
  });
});
