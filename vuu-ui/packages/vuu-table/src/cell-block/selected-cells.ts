import type { DataRow, RuntimeColumnDescriptor } from "@vuu-ui/vuu-table-types";
import type { TableCellBlock } from "./cellblock-utils";

/** The selected cells of one row. */
export type SelectedRowCells = {
  /** The names of the columns selected. */
  columns: ReadonlySet<string>;
  /** The row as it was when its cells were selected. */
  dataRow: DataRow;
};

/**
 * Selected cells, by row key. Cells are identified by row key and column
 * name, not by position or element, so the selection outlives the rendered
 * rows as the table scrolls.
 */
export type SelectedCells = ReadonlyMap<string, SelectedRowCells>;

export const isCellSelected = (
  cells: SelectedCells | undefined,
  rowKey: string,
  columnName: string,
) => cells?.get(rowKey)?.columns.has(columnName) === true;

export const countSelectedCells = (cells: SelectedCells) => {
  let count = 0;
  for (const { columns } of cells.values()) {
    count += columns.size;
  }
  return count;
};

const isWithin = (value: number, { from, to }: { from: number; to: number }) =>
  value >= from && value <= to;

/** The cells of the rendered rows that are within cellBlock. */
export const getCellsInBlock = (
  { columnRange, rowRange }: TableCellBlock,
  dataRows: readonly DataRow[],
  columns: readonly RuntimeColumnDescriptor[],
  headerCount: number,
): SelectedCells => {
  const columnNames = new Set(
    columns
      .filter(
        ({ ariaColIndex, hidden }) =>
          hidden !== true && isWithin(ariaColIndex, columnRange),
      )
      .map(({ name }) => name),
  );
  const cells = new Map<string, SelectedRowCells>();
  for (const dataRow of dataRows) {
    if (isWithin(dataRow.index + headerCount + 1, rowRange)) {
      cells.set(dataRow.key, { columns: columnNames, dataRow });
    }
  }
  return cells;
};

export const addCells = (
  cells: SelectedCells | undefined,
  added: SelectedCells,
): SelectedCells => {
  const result = new Map(cells);
  for (const [key, { columns, dataRow }] of added) {
    const selected = result.get(key)?.columns ?? [];
    result.set(key, { columns: new Set([...selected, ...columns]), dataRow });
  }
  return result;
};

export const removeCell = (
  cells: SelectedCells,
  rowKey: string,
  columnName: string,
): SelectedCells => {
  const row = cells.get(rowKey);
  if (row === undefined) return cells;
  const columns = new Set(row.columns);
  columns.delete(columnName);
  const result = new Map(cells);
  if (columns.size === 0) {
    result.delete(rowKey);
  } else {
    result.set(rowKey, { ...row, columns });
  }
  return result;
};

/** Ranges of consecutive numbers. numbers must be in ascending order. */
const getRanges = (numbers: number[]) => {
  const ranges: { from: number; to: number }[] = [];
  for (const n of numbers) {
    const range = ranges.at(-1);
    if (range?.to === n - 1) {
      range.to = n;
    } else {
      ranges.push({ from: n, to: n });
    }
  }
  return ranges;
};

/**
 * The selected cells as rectangular blocks: the runs of adjacent cells in
 * each row, joined with the same run in the row above.
 */
export const getCellBlocks = (
  cells: SelectedCells,
  dataRows: readonly DataRow[],
  columns: readonly RuntimeColumnDescriptor[],
  headerCount: number,
): TableCellBlock[] => {
  const currentRows = new Map(
    dataRows.map((dataRow) => [dataRow.key, dataRow]),
  );
  const rows = Array.from(cells, ([key, { columns: names, dataRow }]) => ({
    ariaRowIndex: (currentRows.get(key) ?? dataRow).index + headerCount + 1,
    columnRanges: getRanges(
      columns
        .filter(({ hidden, name }) => hidden !== true && names.has(name))
        .map(({ ariaColIndex }) => ariaColIndex)
        .sort((a, b) => a - b),
    ),
  })).sort((a, b) => a.ariaRowIndex - b.ariaRowIndex);

  const blocks: TableCellBlock[] = [];
  for (const { ariaRowIndex, columnRanges } of rows) {
    for (const columnRange of columnRanges) {
      const blockAbove = blocks.find(
        ({ columnRange: { from, to }, rowRange }) =>
          rowRange.to === ariaRowIndex - 1 &&
          from === columnRange.from &&
          to === columnRange.to,
      );
      if (blockAbove) {
        blockAbove.rowRange.to = ariaRowIndex;
      } else {
        blocks.push({
          columnRange,
          rowRange: { from: ariaRowIndex, to: ariaRowIndex },
        });
      }
    }
  }
  return blocks;
};

export type CellEdge = "top" | "right" | "bottom" | "left";

export type GetOuterEdges = (
  rowIndex: number,
  columnName: string,
) => CellEdge[];

/**
 * The sides of a selected cell with no selected cell next to them. Drawn for
 * every cell, they outline each group of adjacent cells.
 */
export const createGetOuterEdges = (
  cells: SelectedCells,
  columns: readonly RuntimeColumnDescriptor[],
): GetOuterEdges => {
  const rows = new Map(
    Array.from(cells.values(), (row) => [row.dataRow.index, row.columns]),
  );
  const names = columns
    .filter(({ hidden }) => hidden !== true)
    .sort((a, b) => a.ariaColIndex - b.ariaColIndex)
    .map(({ name }) => name);

  return (rowIndex, columnName) => {
    const colIndex = names.indexOf(columnName);
    const isSelected = (row: number, name?: string) =>
      name !== undefined && rows.get(row)?.has(name) === true;
    const edges: CellEdge[] = [];
    if (!isSelected(rowIndex - 1, columnName)) edges.push("top");
    if (!isSelected(rowIndex, names[colIndex + 1])) edges.push("right");
    if (!isSelected(rowIndex + 1, columnName)) edges.push("bottom");
    if (!isSelected(rowIndex, names[colIndex - 1])) edges.push("left");
    return edges;
  };
};
