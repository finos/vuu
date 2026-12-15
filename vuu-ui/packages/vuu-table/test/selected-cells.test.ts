import type { DataRow, RuntimeColumnDescriptor } from "@vuu-ui/vuu-table-types";
import { describe, expect, it } from "vitest";
import {
  addCells,
  countSelectedCells,
  createGetOuterEdges,
  getCellBlocks,
  getCellsInBlock,
  isCellSelected,
  removeCell,
} from "../src/cell-block/selected-cells";

const HEADER_COUNT = 1;

const columns = ["a", "b", "c", "d"].map((name, i) => ({
  ariaColIndex: i + 1,
  name,
})) as RuntimeColumnDescriptor[];

const rowAt = (key: string, index: number) =>
  ({ index, key }) as unknown as DataRow;

const rows = [0, 1, 2, 3].map((index) => rowAt(`k${index}`, index));

const block = (
  rowFrom: number,
  rowTo: number,
  colFrom: number,
  colTo: number,
) => ({
  columnRange: { from: colFrom, to: colTo },
  rowRange: { from: rowFrom, to: rowTo },
});

const cellsIn = (...args: Parameters<typeof block>) =>
  getCellsInBlock(block(...args), rows, columns, HEADER_COUNT);

const blocksOf = (cells: ReturnType<typeof cellsIn>, dataRows = rows) =>
  getCellBlocks(cells, dataRows, columns, HEADER_COUNT);

describe("selected cells", () => {
  it("identifies the cells of a block by row key and column name", () => {
    const cells = cellsIn(2, 3, 2, 3);
    expect([...cells.keys()]).toEqual(["k0", "k1"]);
    expect(countSelectedCells(cells)).toBe(4);
    expect(isCellSelected(cells, "k1", "c")).toBe(true);
    expect(isCellSelected(cells, "k1", "d")).toBe(false);
    expect(isCellSelected(undefined, "k1", "c")).toBe(false);
  });

  it("leaves out hidden columns", () => {
    const cells = getCellsInBlock(
      block(2, 2, 1, 2),
      rows,
      columns.map((c) => (c.name === "a" ? { ...c, hidden: true } : c)),
      HEADER_COUNT,
    );
    expect(countSelectedCells(cells)).toBe(1);
  });

  it("gives a block back as one block", () => {
    expect(blocksOf(cellsIn(2, 4, 2, 3))).toEqual([block(2, 4, 2, 3)]);
  });

  it("adds cells, without counting those already selected twice", () => {
    const cells = addCells(cellsIn(2, 3, 1, 2), cellsIn(3, 4, 2, 2));
    expect(countSelectedCells(cells)).toBe(5);
    expect(blocksOf(addCells(undefined, cells))).toEqual([
      block(2, 3, 1, 2),
      block(4, 4, 2, 2),
    ]);
  });

  it("splits a block when a cell within it is removed", () => {
    const cells = removeCell(cellsIn(2, 4, 1, 3), "k1", "b");
    expect(blocksOf(cells)).toEqual([
      block(2, 2, 1, 3),
      block(3, 3, 1, 1),
      block(3, 3, 3, 3),
      block(4, 4, 1, 3),
    ]);
  });

  it("drops a row when its last cell is removed", () => {
    expect(removeCell(cellsIn(2, 2, 1, 1), "k0", "a").size).toBe(0);
  });

  it("gives the current position of rows that have moved", () => {
    const moved = [rowAt("k0", 5)];
    expect(blocksOf(cellsIn(2, 2, 1, 1), moved)).toEqual([block(7, 7, 1, 1)]);
  });

  it("finds the sides of a cell that are an edge of its group", () => {
    // b and c of two rows, with d beside the second
    const cells = addCells(cellsIn(2, 3, 2, 3), cellsIn(3, 3, 4, 4));
    const getOuterEdges = createGetOuterEdges(cells, columns);
    expect(getOuterEdges(0, "b")).toEqual(["top", "left"]);
    expect(getOuterEdges(0, "c")).toEqual(["top", "right"]);
    expect(getOuterEdges(1, "c")).toEqual(["bottom"]);
    expect(getOuterEdges(1, "d")).toEqual(["top", "right", "bottom"]);
  });
});
