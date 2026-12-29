import { RuntimeColumnDescriptor } from "@vuu-ui/vuu-table-types";
import { getAllCellsInColumn } from "@vuu-ui/vuu-utils";

type SavedStyle = {
  element: HTMLElement;
  fieldSizing: string;
  width: string;
};

const clamp = (
  width: number,
  { maxWidth, minWidth }: RuntimeColumnDescriptor,
) => Math.min(maxWidth ?? Infinity, Math.max(minWidth ?? 0, width));

/**
 * The width each column needs to show its widest cell, header included, in
 * full. Only the cells the table has rendered are measured, so a column with
 * no rendered cells (scrolled out of view horizontally) has no entry.
 *
 * Every cell is set to its max-content width, then all are measured in one
 * layout, then restored. Inputs in editable cells are sized to their value
 * (field-sizing: content), otherwise an input would be measured at its
 * default width, whatever its value.
 */
export const measureColumnContentWidths = (
  container: HTMLElement,
  columns: RuntimeColumnDescriptor[],
) => {
  const saved: SavedStyle[] = [];
  const save = (element: HTMLElement) => {
    const { fieldSizing = "", width } = element.style;
    saved.push({ element, fieldSizing, width });
  };

  const cellsByColumn = columns.map((column) => {
    const cells = getAllCellsInColumn(container, column.ariaColIndex);
    cells.forEach((cell) => {
      save(cell);
      cell.style.width = "max-content";
      cell.querySelectorAll("input").forEach((input) => {
        save(input);
        input.style.fieldSizing = "content";
      });
    });
    return { cells, column };
  });

  const widths = new Map<string, number>();
  cellsByColumn.forEach(({ cells, column }) => {
    if (cells.length > 0) {
      const width = cells.reduce(
        (max, cell) => Math.max(max, cell.getBoundingClientRect().width),
        0,
      );
      widths.set(column.name, clamp(Math.ceil(width), column));
    }
  });

  saved.forEach(({ element, fieldSizing, width }) => {
    element.style.width = width;
    element.style.fieldSizing = fieldSizing;
  });

  return widths;
};
