import type { CellPos, RuntimeColumnDescriptor } from "@vuu-ui/vuu-table-types";
import { isDataValueEditable, queryClosest } from "@vuu-ui/vuu-utils";
import { KeyboardEvent, RefObject, useCallback, useMemo } from "react";
import {
  cellIsEditable,
  getAriaCellPos,
  getCellDropdown,
  getTableCellElement,
} from "./table-dom-utils";
import type { ScrollRequestHandler } from "./useTableScroll";

/** Frames to wait for a cell scrolled into view to be rendered */
const MAX_RENDER_WAIT_FRAMES = 10;

export interface CellTabNavigationHookProps {
  columns: RuntimeColumnDescriptor[];
  containerRef: RefObject<HTMLElement | null>;
  headerCount: number;
  requestScroll?: ScrollRequestHandler;
  rowCount: number;
}

/**
 * The control that edits a cell's value: a Dropdown, a text field or a
 * checkbox.
 */
const getCellEditControl = (cell: HTMLElement) =>
  getCellDropdown(cell) ?? cell.querySelector<HTMLInputElement>("input");

/**
 * The edited cell, when the event target is a control within an editable
 * cell of the table body.
 */
const getEditedCell = (target: EventTarget | null) => {
  const cell = queryClosest<HTMLDivElement>(target, ".vuuTableCell");
  if (
    cell &&
    cell !== target &&
    cellIsEditable(cell) &&
    cell.closest(".vuuTable-body")
  ) {
    return cell;
  }
};

/** A focused cell of the table body, not editing */
const isFocusedBodyCell = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  target.classList.contains("vuuTableCell") &&
  target.closest(".vuuTable-body") !== null;

/** Milliseconds to wait for a Tab to move focus out of the table */
const RESTORE_TAB_ORDER_TIMEOUT = 500;

const FOCUSABLE =
  "a[href],button,input,select,textarea,[contenteditable],[tabindex]";

/**
 * Firefox makes a scroll container a tab stop, whatever its tabIndex
 * property says, unless it has an explicit negative tabindex.
 */
const SCROLL_CONTAINERS =
  ".vuuTable-contentContainer,.vuuTable-scrollbarContainer,.vuuTable-pinnedRowsScrollbar";

/**
 * Lets the browser's Tab move focus out of the container, by taking every
 * other focusable element in it out of the tab order until the Tab has
 * been handled.
 */
const tabOutOf = (container: HTMLElement, from: HTMLElement) => {
  const removed: [HTMLElement, string | null][] = [];
  container.querySelectorAll<HTMLElement>(FOCUSABLE).forEach((el) => {
    if (el !== from && el.tabIndex >= 0) {
      removed.push([el, el.getAttribute("tabindex")]);
      el.tabIndex = -1;
    }
  });
  container.querySelectorAll<HTMLElement>(SCROLL_CONTAINERS).forEach((el) => {
    if (!el.hasAttribute("tabindex")) {
      removed.push([el, null]);
      el.tabIndex = -1;
    }
  });
  const restore = () => {
    clearTimeout(timer);
    from.removeEventListener("blur", restore);
    for (const [el, tabIndex] of removed) {
      if (tabIndex === null) {
        el.removeAttribute("tabindex");
      } else {
        el.setAttribute("tabindex", tabIndex);
      }
    }
  };
  // Restore once focus has left the cell. The timer restores the tab order
  // if the Tab does not move focus within the page.
  from.addEventListener("blur", restore);
  const timer = setTimeout(restore, RESTORE_TAB_ORDER_TIMEOUT);
};

/**
 * Tab and Shift+Tab in the table body.
 *
 * While a cell is being edited, they move to the next or previous editable
 * cell, row by row, and start editing it. Moving focus commits the edited
 * value. The order comes from the columns, not the DOM, as row elements are
 * reused as the table scrolls and columns outside the viewport are not
 * rendered. Tab from the last editable cell of the table, and Shift+Tab
 * from the first, leave the table, as the browser would.
 *
 * On a focused cell, not editing, they leave the table: the arrow keys move
 * within it, so the table is a single tab stop.
 */
export const useCellTabNavigation = ({
  columns,
  containerRef,
  headerCount,
  requestScroll,
  rowCount,
}: CellTabNavigationHookProps) => {
  const editableColIndices = useMemo(
    () =>
      columns
        .filter((c) => c.hidden !== true && isDataValueEditable(c, "update"))
        .map((c) => c.ariaColIndex)
        .sort((a, b) => a - b),
    [columns],
  );

  const getNextCellPos = useCallback(
    ([rowIdx, colIdx]: CellPos, backwards: boolean): CellPos | undefined => {
      const firstRowIdx = headerCount + 1;
      const lastRowIdx = headerCount + rowCount;
      if (backwards) {
        const prevCol = editableColIndices.findLast((c) => c < colIdx);
        if (prevCol !== undefined) {
          return [rowIdx, prevCol];
        } else if (rowIdx > firstRowIdx) {
          return [
            rowIdx - 1,
            editableColIndices[editableColIndices.length - 1],
          ];
        }
      } else {
        const nextCol = editableColIndices.find((c) => c > colIdx);
        if (nextCol !== undefined) {
          return [rowIdx, nextCol];
        } else if (rowIdx < lastRowIdx) {
          return [rowIdx + 1, editableColIndices[0]];
        }
      }
    },
    [editableColIndices, headerCount, rowCount],
  );

  const focusEditControl = useCallback(
    (cellPos: CellPos, framesToWait = MAX_RENDER_WAIT_FRAMES) => {
      const cell = getTableCellElement(containerRef, cellPos);
      const control = cell ? getCellEditControl(cell) : null;
      if (control) {
        control.focus({ preventScroll: true });
        if (control instanceof HTMLInputElement && control.type === "text") {
          // As browser Tab does, so typing replaces the value
          control.select();
        }
      } else if (framesToWait > 0) {
        requestAnimationFrame(() =>
          focusEditControl(cellPos, framesToWait - 1),
        );
      }
    },
    [containerRef],
  );

  return useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      if (e.key !== "Tab" || e.altKey || e.ctrlKey || e.metaKey) {
        return;
      }
      if (isFocusedBodyCell(e.target)) {
        if (containerRef.current) {
          tabOutOf(containerRef.current, e.target as HTMLElement);
        }
        return;
      }
      const cell = getEditedCell(e.target);
      if (cell) {
        const nextCellPos = getNextCellPos(getAriaCellPos(cell), e.shiftKey);
        if (nextCellPos) {
          e.preventDefault();
          const [rowIndex, colIndex] = nextCellPos;
          requestScroll?.({ type: "scroll-row", rowIndex });
          requestScroll?.({ type: "scroll-cell", rowIndex, colIndex });
          focusEditControl(nextCellPos);
        }
      }
    },
    [containerRef, focusEditControl, getNextCellPos, requestScroll],
  );
};
