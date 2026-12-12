import { RefObject } from "react";
import { ScrollDirection } from "./useTableScroll";
import {
  getAriaColIndex,
  getAriaRowIndex,
  type ArrowKey,
  type PageKey,
} from "@vuu-ui/vuu-utils";
import type {
  CellPos,
  RuntimeColumnDescriptor,
} from "@vuu-ui/vuu-table-types";

export type NavigationKey = PageKey | ArrowKey;

export const headerCellQuery = (colIdx: number) =>
  `.vuuTable-col-headers .vuuTableHeaderCell[aria-colindex='${colIdx}']`;

export const rowQuery = (ariaRowIdx: number) =>
  `.vuuTable-table [aria-rowindex='${ariaRowIdx}']`;

export const dataCellQuery = (ariaRowIdx: number, ariaColIdx: number) =>
  `.vuuTable-table [aria-rowindex='${ariaRowIdx}'] > [aria-colindex='${ariaColIdx}']`;

export const getLevelUp = (
  containerRef: RefObject<HTMLElement | null>,
  cellPos: CellPos,
): CellPos => {
  const cell = getTableCell(containerRef, cellPos);
  const row = cell?.parentElement;
  const level = parseInt(row?.getAttribute("aria-level") ?? "1");
  if (level > 1 && containerRef.current) {
    // Rows are not rendered in row order (see render-order.ts), so we cannot
    // walk DOM siblings, look up preceding rows by aria-rowindex instead.
    const targetLevel = `${level - 1}`;
    let ariaRowIndex = parseInt(row?.getAttribute("aria-rowindex") ?? "0") - 1;
    while (ariaRowIndex > 0) {
      const prevRow = containerRef.current.querySelector<HTMLElement>(
        `.vuuTableRow[aria-rowindex='${ariaRowIndex}']`,
      );
      if (prevRow === null) {
        break;
      } else if (prevRow.getAttribute("aria-level") === targetLevel) {
        return [ariaRowIndex, 1];
      }
      ariaRowIndex -= 1;
    }
  }
  return cellPos;
};

export const getTableCellElement = (
  containerRef: RefObject<HTMLElement | null>,
  [rowIdx, colIdx]: CellPos,
) => {
  const cssQuery = dataCellQuery(rowIdx, colIdx);
  return containerRef.current?.querySelector(cssQuery) as HTMLDivElement;
};

export const getTableCell = (
  containerRef: RefObject<HTMLElement | null>,
  cellPos: CellPos,
) => {
  const cell = getTableCellElement(containerRef, cellPos);

  if (cellIsEditable(cell)) {
    // Controls that don't use arrow keys (buttons, checkboxes) take focus
    // directly. Controls that do (Input, Dropdown) leave focus on the cell
    // until Enter moves it into the control.
    const focusableContent = cell.querySelector(
      `button:not(.saltDropdown),input[type="checkbox"]`,
    ) as HTMLElement;
    return focusableContent || cell;
  } else if (cellIsRowSelector(cell)) {
    // Space on the checkbox itself toggles row selection
    return cell.querySelector<HTMLElement>('input[type="checkbox"]') ?? cell;
  } else {
    return cell;
  }
};

export const getHeaderCell = (
  containerRef: RefObject<HTMLElement | null>,
  columnName: string,
) =>
  containerRef.current?.querySelector(
    `.vuuTableHeaderCell[data-column-name="${columnName}"]`,
  ) as HTMLDivElement | null;

export const getFocusedCell = (el: HTMLElement | Element | null) => {
  if (el?.role == "cell" || el?.role === "columnheader") {
    return el as HTMLDivElement;
  } else {
    return el?.closest(
      "[role='columnHeader'],[role='cell']",
    ) as HTMLDivElement | null;
  }
};

export const cellIsEditable = (cell: HTMLDivElement | null) =>
  cell?.classList.contains("vuuTableCell-editable");

const cellIsRowSelector = (cell: HTMLDivElement | null) =>
  cell?.querySelector(".vuuCheckboxRowSelector") != null;

export const cellDropdownShowing = (cell: HTMLDivElement | null) => {
  if (cellIsEditable(cell)) {
    return cell?.querySelector('.saltDropdown[aria-expanded="true"]') !== null;
  }
  return false;
};

/**
 * A closed Salt Dropdown calls preventDefault on ArrowUp/ArrowDown/Home/End
 * (it would open its list). A cell Dropdown can be focused while closed, after
 * a click or Escape. It only opens on Enter or click, so these keys belong to
 * table navigation.
 */
export const isClosedCellDropdown = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  target.matches('.vuuTableCell-editable .saltDropdown[aria-expanded="false"]');

const cellIsGroupCell = (cell: HTMLElement | null) =>
  cell?.classList.contains("vuuTableGroupCell");

const rowIsExpanded = (cell: HTMLElement) => {
  switch (cell.parentElement?.ariaExpanded) {
    case "true":
      return true;
    case "false":
      return false;
    default:
      return undefined;
  }
};

export const cellIsTextInput = (cell: HTMLElement) =>
  cell.querySelector(".vuuTableInputCell") !== null;

export const getCellDropdown = (cell: HTMLElement) =>
  cell.querySelector<HTMLButtonElement>(".saltDropdown");

export const getRowElementByAriaIndex = (
  container: HTMLDivElement | EventTarget,
  rowIndex: number,
) => {
  if (rowIndex === -1) {
    return null;
  } else {
    const activeRow = (container as HTMLElement).querySelector(
      `[aria-rowindex="${rowIndex}"]`,
    ) as HTMLElement;

    if (activeRow) {
      return activeRow;
    } else {
      throw Error(
        `getRowElementAtIndex no row found for index index ${rowIndex}`,
      );
    }
  }
};

export const getIndexFromCellElement = (cellElement: HTMLElement | null) =>
  getAriaColIndex(cellElement);

/**
 * The text a cell presents: the value of its text field, if it has one,
 * otherwise its text content.
 */
export const getCellText = (cell: Element) => {
  const input = cell.querySelector<HTMLInputElement>(
    "input:not([type='checkbox']):not([type='radio'])",
  );
  return input ? input.value : (cell.textContent ?? "");
};

export const getAriaCellPos = (tableCell: HTMLDivElement): CellPos => {
  const focusedRow = tableCell.closest("[role='row']") as HTMLElement;
  return [getAriaRowIndex(focusedRow), getAriaColIndex(tableCell)];
};

const closestRow = (el: HTMLElement) =>
  el.closest('[role="row"]') as HTMLElement;

export const closestRowIndex = (el: HTMLElement) =>
  getAriaRowIndex(closestRow(el));

export function getNextCellPos(
  key: ArrowKey,
  [rowIdx, colIdx]: CellPos,
  columnCount: number,
  maxRowIndex: number,
): CellPos {
  if (key === "ArrowUp") {
    if (rowIdx > -1) {
      return [rowIdx - 1, colIdx];
    } else {
      return [rowIdx, colIdx];
    }
  } else if (key === "ArrowDown") {
    if (rowIdx === -1) {
      return maxRowIndex >= 1 ? [1, colIdx] : [rowIdx, colIdx];
    } else if (rowIdx >= maxRowIndex) {
      return [rowIdx, colIdx];
    } else {
      return [rowIdx + 1, colIdx];
    }
  } else if (key === "ArrowRight") {
    if (colIdx < columnCount) {
      return [rowIdx, colIdx + 1];
    } else {
      return [rowIdx, colIdx];
    }
  } else if (key === "ArrowLeft") {
    if (colIdx > 1) {
      return [rowIdx, colIdx - 1];
    } else {
      return [rowIdx, colIdx];
    }
  }
  return [rowIdx, colIdx];
}

/**
 * The next cell, in the direction of the arrow key, that holds an editable
 * value or a row selection checkbox.
 */
export const getNextEditableCellPos = (
  containerRef: RefObject<HTMLElement | null>,
  key: ArrowKey,
  cellPos: CellPos,
  columnCount: number,
  maxRowIndex: number,
) => {
  let [lastRowIdx, lastColIdx] = cellPos;
  do {
    const [nextRowIdx, nextColIdx] = getNextCellPos(
      key,
      [lastRowIdx, lastColIdx],
      columnCount,
      maxRowIndex,
    );
    if (nextRowIdx === lastRowIdx && nextColIdx === lastColIdx) {
      // we have not moved, we never found a new editable cell, bail
      return cellPos;
    }

    const cell = getTableCellElement(containerRef, [nextRowIdx, nextColIdx]);
    if (cellIsEditable(cell) || cellIsRowSelector(cell)) {
      return [nextRowIdx, nextColIdx];
    }
    // keep going
    [lastRowIdx, lastColIdx] = [nextRowIdx, nextColIdx];
    // biome-ignore lint/correctness/noConstantCondition: loop exits by returning when an editable cell is found
  } while (true);
};

export type TreeNodeOperation = "expand" | "collapse" | "level-up";

export const getTreeNodeOperation = (
  containerRef: RefObject<HTMLElement | null>,
  navigationStyle: "cell" | "tree",
  cellPos: CellPos,
  key: NavigationKey,
  shiftKey: boolean,
): TreeNodeOperation | undefined => {
  const cell = getTableCell(containerRef, cellPos);
  if (navigationStyle === "cell" && !cellIsGroupCell(cell)) {
    return undefined;
  }
  if (navigationStyle == "cell" && !shiftKey) {
    return undefined;
  }
  if (cellIsGroupCell(cell)) {
    const isExpanded = rowIsExpanded(cell);
    if (isExpanded === true) {
      if (key === "ArrowLeft") {
        return "collapse";
      }
    } else if (isExpanded === false) {
      if (key === "ArrowRight") {
        return "expand";
      } else if (key === "ArrowLeft") {
        return "level-up";
      }
    } else if (key === "ArrowLeft") {
      return "level-up";
    }
  }
};

const NO_SCROLL_NECESSARY = [undefined, undefined] as const;

const isPinned = (el: Element) =>
  el.classList.contains("vuuPinLeft") || el.classList.contains("vuuPinRight");

/** Total width of the visible columns that precede column in columns. */
const columnOffset = (
  columns: RuntimeColumnDescriptor[],
  column: RuntimeColumnDescriptor,
) => {
  let offset = 0;
  for (const col of columns) {
    if (col === column) {
      break;
    } else if (!col.hidden) {
      offset += col.width;
    }
  }
  return offset;
};

export type CellClientPosition = {
  left: number;
  right: number;
  /** false when the cell's column is outside the rendered columns */
  rendered: boolean;
};

/**
 * Client x position of the cell at ariaColIndex within row. A cell whose
 * column is not rendered (columns are virtualized) is positioned from the
 * column widths, relative to a rendered cell of the same row. Returns
 * undefined for a pinned cell, which never needs a horizontal scroll.
 */
export const getCellClientPosition = (
  rowEl: HTMLElement,
  ariaColIndex: number,
  columns: RuntimeColumnDescriptor[],
): CellClientPosition | undefined => {
  const cell = rowEl.querySelector<HTMLElement>(
    `:scope > [aria-colindex='${ariaColIndex}']`,
  );
  if (cell) {
    if (isPinned(cell)) {
      return undefined;
    }
    const { left, right } = cell.getBoundingClientRect();
    return { left, right, rendered: true };
  }

  const column = columns.find((col) => col.ariaColIndex === ariaColIndex);
  if (column === undefined || column.hidden || column.pin) {
    return undefined;
  }
  const anchor = Array.from(
    rowEl.querySelectorAll<HTMLElement>(":scope > [aria-colindex]"),
  ).find((el) => !isPinned(el));
  const anchorColumn = anchor
    ? columns.find((col) => col.ariaColIndex === getAriaColIndex(anchor))
    : undefined;
  if (anchor === undefined || anchorColumn === undefined) {
    return undefined;
  }
  const left =
    anchor.getBoundingClientRect().left +
    columnOffset(columns, column) -
    columnOffset(columns, anchorColumn);
  return { left, right: left + column.width, rendered: false };
};

/**
 * The client x range in which the unpinned cells of row are visible: the
 * content container, less the pinned cells and sticky row decorations (the
 * selection decorators) that cover either edge.
 */
const getHorizontalViewport = (
  rowEl: HTMLElement,
  contentContainer: HTMLElement,
) => {
  let left =
    contentContainer.getBoundingClientRect().left + contentContainer.clientLeft;
  let right = left + contentContainer.clientWidth;
  for (const el of rowEl.querySelectorAll(
    ":scope > .vuuPinLeft, :scope > .vuuStickyLeft",
  )) {
    left = Math.max(left, el.getBoundingClientRect().right);
  }
  for (const el of rowEl.querySelectorAll(
    ":scope > .vuuPinRight, :scope > .vuuStickyRight",
  )) {
    right = Math.min(right, el.getBoundingClientRect().left);
  }
  return { left, right };
};

/**
 * The horizontal distance to scroll the content container to bring the cell
 * at position fully into view: negative to scroll left, positive to scroll
 * right, 0 if it is already in view. A cell wider than the visible area is
 * aligned with its left edge.
 */
export const howFarIsCellOutsideViewport = (
  rowEl: HTMLElement,
  { left, right }: CellClientPosition,
  contentContainer: HTMLElement,
) => {
  const viewport = getHorizontalViewport(rowEl, contentContainer);
  if (left < viewport.left) {
    return left - viewport.left;
  } else if (right > viewport.right) {
    return Math.min(right - viewport.right, left - viewport.left);
  } else {
    return 0;
  }
};

export const howFarIsRowOutsideViewport = (
  rowEl: HTMLElement,
  totalHeaderHeight: number,
  contentContainer = rowEl.closest(".vuuTable-contentContainer"),
): readonly [ScrollDirection | undefined, number | undefined] => {
  //TODO lots of scope for optimisation here
  if (contentContainer) {
    // TODO take totalHeaderHeight into consideration
    const viewport = contentContainer?.getBoundingClientRect();
    const upperBoundary = viewport.top + totalHeaderHeight;
    const row = rowEl.getBoundingClientRect();
    if (row) {
      if (row.bottom > viewport.bottom) {
        return ["down", row.bottom - viewport.bottom];
      } else if (row.top < upperBoundary) {
        return ["up", row.top - upperBoundary];
      } else {
        return NO_SCROLL_NECESSARY;
      }
    } else {
      throw Error("Whats going on, row not found");
    }
  } else {
    throw Error("Whats going on, scrollbar container not found");
  }
};
