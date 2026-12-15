import type { DataSource } from "@vuu-ui/vuu-data-types";
import type { RpcResult } from "@vuu-ui/vuu-protocol-types";
import type {
  CellPos,
  DataRow,
  RuntimeColumnDescriptor,
} from "@vuu-ui/vuu-table-types";
import {
  type ArrowKey,
  type DataSourceConfigChanges,
  isArrowKey,
  isCharacterKey,
  queryClosest,
} from "@vuu-ui/vuu-utils";
import {
  type FocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type RefCallback,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ICellFocusState } from "../CellFocusState";
import {
  getAriaCellPos,
  getFocusedCell,
  getNextCellPos,
  getTableCell,
  getTableCellElement,
  rowQuery,
} from "../table-dom-utils";
import type { FocusCell, FocusCellWhenRendered } from "../useCellFocus";
import type { ScrollRequestHandler, ScrollingAPI } from "../useTableScroll";
import { CellBlock } from "./CellBlock";
import type { PendingCellEdit } from "./PendingCellEditContext";
import {
  PosTuple,
  RefState,
  TableCellBlock,
  getBlockText,
  getTableCellBlock,
  isNullCellBox,
  outsideBox,
  refState,
  setElementBox,
  updateCellBlockClassName,
} from "./cellblock-utils";
import {
  type SelectedCells,
  addCells,
  countSelectedCells,
  createGetOuterEdges,
  getCellBlocks,
  getCellsInBlock,
  isCellSelected,
  removeCell,
} from "./selected-cells";

const clone = (posTuple: PosTuple) => posTuple.slice() as PosTuple;

type NativeKeyboardHandler = (evt: KeyboardEvent) => void;
type NativeMouseHandler = (evt: MouseEvent) => void;
type MouseHandlers = {
  mouseMove: NativeMouseHandler;
  mouseMovePreDrag: NativeMouseHandler;
  mouseUp: NativeMouseHandler;
  mouseUpPreDrag: NativeMouseHandler;
};

const NullHandler = () => console.error("no handler installed");
const mouseHandlers: MouseHandlers = {
  mouseMove: NullHandler,
  mouseMovePreDrag: NullHandler,
  mouseUp: NullHandler,
  mouseUpPreDrag: NullHandler,
};

type MouseOperation = keyof typeof mouseHandlers;

const mouseType = (name: string) =>
  name.startsWith("mouseMove") ? "mousemove" : "mouseup";

const DRAG_THRESHOLD = 5;

/**
 * The element under the pointer. While a drag that began in an input goes
 * on, Firefox gives that input as the target of every mouse event.
 */
const pointerTarget = ({ clientX, clientY }: MouseEvent) =>
  document.elementFromPoint(clientX, clientY);

/** Ctrl on Windows and Linux, Cmd on a Mac, where Ctrl+click is a right click. */
const hasMultipleKey = (evt: { ctrlKey: boolean; metaKey: boolean }) =>
  evt.ctrlKey || evt.metaKey;

/**
 * The cell of the table body at the pointer, which may be covered by the
 * cell block. Cells with a row selection checkbox are for selecting rows.
 */
const cellAtPointer = ({ clientX, clientY, target }: ReactMouseEvent) => {
  if (queryClosest(target, ".vuuTable-body") === null) return undefined;
  const cell = document
    .elementsFromPoint(clientX, clientY)
    .map((el) => queryClosest<HTMLDivElement>(el, ".vuuTableCell"))
    .find((el) => el !== null);
  return cell?.closest(".vuuTable-body") &&
    !cell.querySelector(".vuuCheckboxRowSelector")
    ? cell
    : undefined;
};

/** A key that edits the focused cell. */
const isCellEditKey = ({
  altKey,
  ctrlKey,
  key,
  metaKey,
}: ReactKeyboardEvent) => {
  const shortcut = ctrlKey || metaKey;
  return shortcut || altKey
    ? shortcut && !altKey && key.toLowerCase() === "v"
    : isCharacterKey(key) ||
        ["Backspace", "Delete", "Enter", "F2"].includes(key);
};

type CellSelection = {
  /**
   * The cells of the block selected last, or the single cell. The CellBlock
   * covers it.
   */
  block: SelectedCells;
  /**
   * The corner of block it was selected from, which stays as Shift and the
   * arrow keys extend it. The first cell if undefined.
   */
  anchor?: CellPos;
  /** The cells selected before block was. */
  base?: SelectedCells;
  /** Every selected cell, those of block among them. */
  cells: SelectedCells;
  /** True when cells were added to, or removed from, the first block. */
  multiple: boolean;
};

type MousePress = {
  cell: HTMLDivElement;
  dragged: boolean;
  /** Ctrl (Cmd) was pressed: cells are added to the selection. */
  multiple: boolean;
  /** The cell can't be added to the selection. */
  notAllowed?: boolean;
  extendedCells?: SelectedCells;
};

export interface CellblockSelectionHookProps {
  allowCellBlockSelection?: boolean;
  /**
   * Ctrl (Cmd on a Mac) with a click, a drag or Enter adds cells to the
   * selection. Otherwise the selection is a single block. A selection that
   * starts from an editable cell is then limited to the column of that cell.
   */
  allowMultiple?: boolean;
  /** True when the selection has a cell that can be edited. */
  canEditCells?: (cells: SelectedCells) => boolean;
  cellFocusStateRef: RefObject<ICellFocusState>;
  columnCount?: number;
  columns: readonly RuntimeColumnDescriptor[];
  containerRef: RefObject<HTMLElement | null>;
  dataRowsRef: RefObject<readonly DataRow[]>;
  dataSource: DataSource;
  focusCell: FocusCell;
  focusCellWhenRendered: FocusCellWhenRendered;
  headerCount: number;
  /** True when an edit of the selection sets the cells of the column. */
  isEditableColumn: (column: RuntimeColumnDescriptor) => boolean;
  /**
   * Invoked once the block has been copied, with the block element and the
   * number of cells copied.
   */
  onCopyCellBlock?: (cellBlock: HTMLElement, cellCount: number) => void;
  /** Sets every editable cell of the selection to value, or clears them. */
  onEditCells?: (
    cells: SelectedCells,
    value: string | null,
  ) => Promise<RpcResult>;
  onSelectCellBlock?: (cellBlocks: TableCellBlock[]) => void;
  requestScroll: ScrollRequestHandler;
  rowCount?: number;
  scrollToIndex: ScrollingAPI["scrollToIndex"];
}

/**
 * The selection of cells, as a block or, with allowMultiple, as any number
 * of blocks and single cells. The selection holds row keys and column names.
 * The CellBlock, which has focus and the editor, covers the block selected
 * last. It is anchored to the elements that render that block, which change
 * as the table scrolls.
 */
export const useCellBlockSelection = (props: CellblockSelectionHookProps) => {
  const {
    allowCellBlockSelection,
    allowMultiple = false,
    columnCount = 0,
    containerRef,
    dataSource,
    rowCount = 0,
  } = props;
  // Native event handlers are registered once per operation, so they read
  // the latest props through a ref.
  const propsRef = useRef(props);
  propsRef.current = props;

  const stateRef = useRef<RefState>(refState);
  const handlersRef = useRef<MouseHandlers>(mouseHandlers);

  const [selection, setSelectionState] = useState<CellSelection | undefined>();
  const selectionRef = useRef<CellSelection | undefined>(undefined);
  /** The text of the block's cells when it was selected, for a copy. */
  const blockTextRef = useRef<(string | undefined)[][]>([]);
  /** True from the start of a drag, or of Shift+arrow, until its end. */
  const [selecting, setSelecting] = useState(false);
  const selectingRef = useRef(false);
  const focusBlockRef = useRef(false);

  const changeSelecting = useCallback((value: boolean) => {
    selectingRef.current = value;
    setSelecting(value);
  }, []);

  const releaseAnchors = useCallback(() => {
    const { startCell, endCell } = stateRef.current;
    startCell?.classList.remove("vuu-cellblock-start");
    endCell?.classList.remove("vuu-cellblock-end");
  }, []);

  const initializeStateRef = useCallback(() => {
    releaseAnchors();
    const { cellBlock, cellBlockClassName } = stateRef.current;
    if (cellBlockClassName) {
      cellBlock?.classList.remove(cellBlockClassName);
    }

    const { endBox, startBox } = refState;

    stateRef.current = {
      ...refState,
      cellBlock,
      endBox: { ...endBox },
      endPos: [-1, -1],
      startBox: { ...startBox },
      startPos: [-1, -1],
    };
  }, [releaseAnchors]);

  /** True while the block is to be scrolled into view, for its editor. */
  const revealBlockRef = useRef(false);

  /** Scrolls to the block, first to its row if that is not rendered. */
  const revealCellBlock = useCallback(() => {
    const { current: selection } = selectionRef;
    if (selection === undefined) {
      revealBlockRef.current = false;
      return;
    }
    const {
      columns,
      containerRef,
      dataRowsRef,
      headerCount,
      requestScroll,
      scrollToIndex,
    } = propsRef.current;
    const [block] = getCellBlocks(
      selection.block,
      dataRowsRef.current ?? [],
      columns,
      headerCount,
    );
    if (block === undefined) return;
    const { columnRange, rowRange } = block;
    const rowIndex = rowRange.from;
    if (stateRef.current.startCell) {
      revealBlockRef.current = false;
    }
    if (containerRef.current?.querySelector(rowQuery(rowIndex))) {
      const colIndex = columnRange.from;
      requestScroll({ type: "scroll-row", rowIndex });
      requestScroll({ type: "scroll-cell", colIndex, rowIndex });
    } else {
      scrollToIndex(rowIndex - headerCount - 1);
    }
  }, []);

  /**
   * Places the editor over the first rendered cell of the block that can be
   * edited, aligned as the cell is.
   */
  const placeEditor = useCallback(
    (cellBlock: HTMLElement, rows: number[], cols: number[]) => {
      const { columns, containerRef, isEditableColumn } = propsRef.current;
      const column = columns.find(
        (column) =>
          cols.includes(column.ariaColIndex) && isEditableColumn(column),
      );
      const cell =
        column &&
        rows
          .map((row) =>
            getTableCellElement(containerRef, [row, column.ariaColIndex]),
          )
          .find((el) => el !== null && el !== undefined);
      const place = (name: string, value: string | null) =>
        cellBlock.style.setProperty(`--cellblock-editor-${name}`, value);
      if (cell) {
        const control =
          cell.querySelector(".vuuTableInputCell,.vuuTableDropdownCell") ??
          cell;
        const { height, left, top, width } = control.getBoundingClientRect();
        const block = cellBlock.getBoundingClientRect();
        place("left", `${left - block.left - cellBlock.clientLeft}px`);
        place("top", `${top - block.top - cellBlock.clientTop}px`);
        place("height", `${height}px`);
        place("width", `${width}px`);
        place("textAlign", column.align ?? "left");
      } else {
        for (const name of ["left", "top", "height", "width", "textAlign"]) {
          place(name, null);
        }
      }
    },
    [],
  );

  /**
   * Anchors the CellBlock to the first and last rendered cells of the block.
   */
  const anchorCellBlock = useCallback(() => {
    const { current: selection } = selectionRef;
    const { current: state } = stateRef;
    const { cellBlock } = state;
    if (selection === undefined || cellBlock === null || selectingRef.current) {
      return;
    }
    const { columns, containerRef, dataRowsRef, headerCount } =
      propsRef.current;
    const { block } = selection;
    const rows = (dataRowsRef.current ?? [])
      .filter(({ key }) => block.has(key))
      .map(({ index }) => index + headerCount + 1)
      .sort((a, b) => a - b);
    const [blockRow] = block.values();
    const cols = columns
      .filter(
        ({ hidden, name }) => hidden !== true && blockRow.columns.has(name),
      )
      .map(({ ariaColIndex }) => ariaColIndex)
      .sort((a, b) => a - b);

    const firstRendered = (rowIndices: number[], colIndices: number[]) => {
      for (const row of rowIndices) {
        for (const col of colIndices) {
          const cell = getTableCellElement(containerRef, [row, col]);
          if (cell) return cell;
        }
      }
      return null;
    };
    const startCell = firstRendered(rows, cols);
    const endCell = firstRendered(rows.toReversed(), cols.toReversed());

    const isAnchored =
      state.startCell === startCell &&
      state.endCell === endCell &&
      startCell?.classList.contains("vuu-cellblock-start") &&
      (endCell === startCell ||
        endCell?.classList.contains("vuu-cellblock-end"));
    if (!isAnchored) {
      releaseAnchors();
      state.startCell = startCell;
      state.endCell = endCell;
      startCell?.classList.add("vuu-cellblock-start");
      if (endCell !== startCell) {
        endCell?.classList.add("vuu-cellblock-end");
      }
      cellBlock.classList.toggle("vuuCellBlock-outOfView", startCell === null);
      if (startCell && endCell) {
        setElementBox(startCell, state.startBox);
        setElementBox(endCell, state.endBox);
        updateCellBlockClassName(state);
      }
    }
    if (pendingEditRef.current && startCell) {
      placeEditor(cellBlock, rows, cols);
    }
    if (focusBlockRef.current) {
      focusBlockRef.current = false;
      cellBlock.focus({ preventScroll: true });
    }
    if (revealBlockRef.current) {
      revealCellBlock();
    }
  }, [placeEditor, releaseAnchors, revealCellBlock]);

  // Row elements are reused as the table scrolls, so the elements that
  // render the block can change with any render.
  useLayoutEffect(anchorCellBlock);

  const changeSelection = useCallback(
    (selection: CellSelection | undefined) => {
      selectionRef.current = selection;
      setSelectionState(selection);
      if (selection) {
        const { columns, containerRef, dataRowsRef, headerCount } =
          propsRef.current;
        const [block] = getCellBlocks(
          selection.block,
          dataRowsRef.current ?? [],
          columns,
          headerCount,
        );
        blockTextRef.current =
          block && containerRef.current
            ? getBlockText(containerRef.current, block)
            : [];
      }
    },
    [],
  );

  const notifySelection = useCallback(() => {
    const { columns, dataRowsRef, headerCount, onSelectCellBlock } =
      propsRef.current;
    const { current: selection } = selectionRef;
    onSelectCellBlock?.(
      selection
        ? getCellBlocks(
            selection.cells,
            dataRowsRef.current ?? [],
            columns,
            headerCount,
          )
        : [],
    );
  }, []);

  const canEdit = useCallback(() => {
    const { current: selection } = selectionRef;
    return (
      selection !== undefined &&
      propsRef.current.canEditCells?.(selection.cells) === true
    );
  }, []);

  const handleEdit = useCallback(
    async (value: string | null): Promise<RpcResult> => {
      const { current: selection } = selectionRef;
      const { onEditCells } = propsRef.current;
      // The cells show the pending value until the edit completes, but it is
      // not to be committed again
      pendingEditRef.current = undefined;
      return selection && onEditCells
        ? onEditCells(selection.cells, value)
        : { errorMessage: "No cells to edit", type: "ERROR_RESULT" };
    },
    [],
  );

  /**
   * Copies a single block or cell. There is no one layout for the text of
   * several, so they are not copied.
   */
  const handleCopy = useCallback(async () => {
    const { current: selection } = selectionRef;
    const { columns, containerRef, dataRowsRef, headerCount, onCopyCellBlock } =
      propsRef.current;
    if (selection === undefined || containerRef.current === null) return;
    const cellCount = countSelectedCells(selection.cells);
    if (selection.multiple && cellCount > 1) return;
    const [block] = getCellBlocks(
      selection.block,
      dataRowsRef.current ?? [],
      columns,
      headerCount,
    );
    if (block === undefined) return;
    const text = getBlockText(containerRef.current, block);
    // cells scrolled out of view have the text they had when selected
    const tsvText = text
      .map((row, i) =>
        row
          .map((cell, j) => cell ?? blockTextRef.current[i]?.[j] ?? "")
          .join("\t"),
      )
      .join("\n");
    const type = "text/plain";
    const blob = new Blob([tsvText], { type });
    await navigator.clipboard.write([new ClipboardItem({ [type]: blob })]);
    const { cellBlock } = stateRef.current;
    if (cellBlock) {
      onCopyCellBlock?.(cellBlock, cellCount);
    }
  }, []);

  const cellBlockRef = useCallback<RefCallback<HTMLDivElement>>((el) => {
    const { current: state } = stateRef;
    state.cellBlock = el;
    // the selection may have grown before the block was rendered
    if (el && state.cellBlockClassName) {
      el.classList.add(state.cellBlockClassName);
    }
  }, []);

  const [pendingEdit, setPendingEdit] = useState<PendingCellEdit | undefined>();
  const pendingEditRef = useRef<PendingCellEdit | undefined>(undefined);

  /** An edit of the selected cells, pending until committed or discarded. */
  const handlePendingChange = useCallback((pending?: PendingCellEdit) => {
    pendingEditRef.current = pending;
    setPendingEdit(pending);
  }, []);

  const discardCellBlock = useCallback(() => {
    pendingEditRef.current = undefined;
    setPendingEdit(undefined);
    changeSelecting(false);
    changeSelection(undefined);
    initializeStateRef();
  }, [changeSelecting, changeSelection, initializeStateRef]);

  /** Moving away from the block commits a pending value, as blur does. */
  const clearCellBlock = useCallback(() => {
    const { current: pending } = pendingEditRef;
    const { current: selection } = selectionRef;
    if (selection && pending?.value !== undefined) {
      propsRef.current.onEditCells?.(selection.cells, pending.value);
    }
    discardCellBlock();
  }, [discardCellBlock]);

  useEffect(() => {
    if (!allowCellBlockSelection) {
      clearCellBlock();
    }
  }, [allowCellBlockSelection, clearCellBlock]);

  useEffect(() => {
    if (!allowMultiple && selectionRef.current?.multiple) {
      discardCellBlock();
    }
  }, [allowMultiple, discardCellBlock]);

  // Sorting, filtering or grouping moves the selected cells apart
  useEffect(() => {
    const handleConfig = (
      _config: unknown,
      _range: unknown,
      _confirmed?: boolean,
      changes?: DataSourceConfigChanges,
    ) => {
      if (
        selectionRef.current &&
        (changes?.sortChanged ||
          changes?.filterChanged ||
          changes?.baseFilterChanged ||
          changes?.groupByChanged)
      ) {
        clearCellBlock();
      }
    };
    dataSource.on("config", handleConfig);
    return () => {
      dataSource.removeListener("config", handleConfig);
      discardCellBlock();
    };
  }, [clearCellBlock, dataSource, discardCellBlock]);

  /** Focus a cell, which need not be a tab stop. */
  const focusCellElement = useCallback((cellPos: CellPos) => {
    const cell = getTableCell(propsRef.current.containerRef, cellPos);
    if (cell) {
      if (cell.role === "cell") cell.tabIndex = 0;
      cell.focus({ preventScroll: true });
    }
  }, []);

  const addingCellsRef = useRef(false);
  const isAddingCells = useCallback(() => addingCellsRef.current, []);

  /**
   * Makes the cell the one the arrow keys move from. The CellBlock then takes
   * focus back, so an edit in progress goes on.
   */
  const moveFocusedCell = useCallback((cell: HTMLDivElement) => {
    addingCellsRef.current = true;
    propsRef.current.focusCell(getAriaCellPos(cell));
    addingCellsRef.current = false;
  }, []);

  /** Escape clears the selection and returns focus to the table's cell. */
  const handleClear = useCallback(() => {
    clearCellBlock();
    const { cellPos } = propsRef.current.cellFocusStateRef.current;
    if (cellPos) focusCellElement(cellPos);
  }, [clearCellBlock, focusCellElement]);

  /** The block is being edited, so scroll it into view. */
  const handleEditStart = useCallback(() => {
    revealBlockRef.current = true;
    revealCellBlock();
  }, [revealCellBlock]);

  const cellsOf = useCallback((cellBlock: TableCellBlock) => {
    const { columns, dataRowsRef, headerCount } = propsRef.current;
    return getCellsInBlock(
      cellBlock,
      dataRowsRef.current ?? [],
      columns,
      headerCount,
    );
  }, []);

  /** The row key and column name of a rendered cell, and it as a block. */
  const identifyCell = useCallback(
    (cell: HTMLDivElement) => {
      const block = cellsOf(getTableCellBlock(cell, cell));
      for (const [rowKey, { columns }] of block) {
        for (const columnName of columns) {
          return { block, columnName, rowKey };
        }
      }
    },
    [cellsOf],
  );

  const columnAt = useCallback(
    (colIndex: number) =>
      propsRef.current.columns.find(
        ({ ariaColIndex, hidden }) =>
          ariaColIndex === colIndex && hidden !== true,
      ),
    [],
  );

  /**
   * The column every cell added to cells has to be in: that of the selected
   * cells, if they are all editable. A selection with a read-only cell, or
   * none, can have any cell added.
   */
  const getLimitColumn = useCallback((cells: SelectedCells | undefined) => {
    const { allowMultiple, columns, isEditableColumn } = propsRef.current;
    if (!allowMultiple) return undefined;
    const rows = Array.from(cells?.values() ?? []);
    const selected = columns.filter((column) =>
      rows.some((row) => row.columns.has(column.name)),
    );
    return selected.length > 0 && selected.every(isEditableColumn)
      ? selected[0]
      : undefined;
  }, []);

  const isWithinLimit = useCallback(
    (limit: RuntimeColumnDescriptor | undefined, colIndex: number) => {
      if (limit === undefined) return true;
      const column = columnAt(colIndex);
      return column === undefined || column.name === limit.name;
    },
    [columnAt],
  );

  /**
   * The furthest column a block from fromColIndex can extend to, towards
   * toColIndex. If limit is undefined and the cell at fromColIndex is
   * editable, its column is the limit.
   */
  const reachColumn = useCallback(
    (
      limit: RuntimeColumnDescriptor | undefined,
      fromColIndex: number,
      toColIndex: number,
    ) => {
      if (!propsRef.current.allowMultiple) return toColIndex;
      const fromColumn = columnAt(fromColIndex);
      const blockLimit =
        limit ??
        (fromColumn && propsRef.current.isEditableColumn(fromColumn)
          ? fromColumn
          : undefined);
      const step = Math.sign(toColIndex - fromColIndex);
      let colIndex = fromColIndex;
      while (
        colIndex !== toColIndex &&
        isWithinLimit(blockLimit, colIndex + step)
      ) {
        colIndex += step;
      }
      return colIndex;
    },
    [columnAt, isWithinLimit],
  );

  /** The column that limits the block being selected, set by other cells. */
  const limitColumnRef = useRef<RuntimeColumnDescriptor | undefined>(undefined);

  /**
   * The cell a block from startCell can extend to, in the row of cell: cell
   * itself or, if a column before it is not within the limit, the cell before
   * that column.
   */
  const limitEndCell = useCallback(
    (cell: HTMLDivElement) => {
      const { startCell } = stateRef.current;
      if (startCell === null) return cell;
      const [rowIndex, toColIndex] = getAriaCellPos(cell);
      const colIndex = reachColumn(
        limitColumnRef.current,
        getAriaCellPos(startCell)[1],
        toColIndex,
      );
      return colIndex === toColIndex
        ? cell
        : (getTableCellElement(propsRef.current.containerRef, [
            rowIndex,
            colIndex,
          ]) as HTMLDivElement | null);
    },
    [reachColumn],
  );

  /** The cursor shows that the cell at the pointer can't be selected. */
  const showNotAllowed = useCallback((notAllowed: boolean) => {
    propsRef.current.containerRef.current?.classList.toggle(
      "vuuTable-cellNotAllowed",
      notAllowed,
    );
  }, []);

  /**
   * The cells a Ctrl+click or Ctrl+drag adds to. With nothing selected, that
   * is the focused cell.
   */
  const getCellsToExtend = useCallback((): SelectedCells | undefined => {
    const { current: selection } = selectionRef;
    if (selection) return selection.cells;
    const { activeElement } = document;
    const { containerRef } = propsRef.current;
    if (activeElement && containerRef.current?.contains(activeElement)) {
      const cell = getFocusedCell(activeElement);
      if (
        cell?.closest(".vuuTable-body") &&
        !cell.querySelector(".vuuCheckboxRowSelector")
      ) {
        return cellsOf(getTableCellBlock(cell, cell));
      }
    }
  }, [cellsOf]);

  /**
   * Adds a cell to cells, or removes it if it is one of them. The CellBlock
   * takes focus, so that typing edits every selected cell.
   */
  const toggleCell = useCallback(
    (cell: HTMLDivElement, cells: SelectedCells | undefined) => {
      const identity = identifyCell(cell);
      if (identity === undefined) return;
      const { block, columnName, rowKey } = identity;

      if (!isCellSelected(cells, rowKey, columnName)) {
        focusBlockRef.current = true;
        changeSelection({
          base: cells,
          block,
          cells: addCells(cells, block),
          multiple: true,
        });
      } else if (cells) {
        const remaining = removeCell(cells, rowKey, columnName);
        const lastRow = Array.from(remaining).at(-1);
        if (lastRow === undefined) {
          discardCellBlock();
          focusCellElement(getAriaCellPos(cell));
        } else {
          const [lastKey, { columns, dataRow }] = lastRow;
          const lastColumns = new Set(Array.from(columns).slice(-1));
          focusBlockRef.current = true;
          changeSelection({
            base: remaining,
            block: new Map([[lastKey, { columns: lastColumns, dataRow }]]),
            cells: remaining,
            multiple: true,
          });
        }
      }
      notifySelection();
    },
    [
      changeSelection,
      discardCellBlock,
      focusCellElement,
      identifyCell,
      notifySelection,
    ],
  );

  const startCellBlock = useCallback(
    (method: "mouse" | "keyboard") => {
      const { startBox, startCell } = stateRef.current;
      if (startCell) {
        const table = queryClosest<HTMLDivElement>(startCell, ".vuuTable");
        table?.classList.add(`vuu-cellblock-select-in-progress-${method}`);
        setElementBox(startCell, startBox);
        startCell.classList.add("vuu-cellblock-start");
        stateRef.current.cellBlock?.classList.remove("vuuCellBlock-outOfView");
        changeSelecting(true);
      }
    },
    [changeSelecting],
  );

  /** The block being selected becomes the selection, or is added to it. */
  const completeCellBlock = useCallback(
    (extendedCells?: SelectedCells) => {
      const { cellBlock, endCell, startCell } = stateRef.current;
      changeSelecting(false);
      if (startCell && endCell) {
        const block = cellsOf(getTableCellBlock(startCell, endCell));
        if (block.size > 0) {
          changeSelection({
            anchor: getAriaCellPos(startCell),
            base: extendedCells,
            block,
            cells: addCells(extendedCells, block),
            multiple: extendedCells !== undefined,
          });
          notifySelection();
        }
      }
      anchorCellBlock();
      cellBlock?.focus({ preventScroll: true });
    },
    [
      anchorCellBlock,
      cellsOf,
      changeSelecting,
      changeSelection,
      notifySelection,
    ],
  );

  const addMouseListener = useCallback(
    (mouseOperation: MouseOperation, handler: NativeMouseHandler) => {
      window.addEventListener(mouseType(mouseOperation), handler);
      handlersRef.current[mouseOperation] = handler;
    },
    [],
  );

  const removeMouseListener = useCallback((name: MouseOperation) => {
    window.removeEventListener(mouseType(name), handlersRef.current[name]);
  }, []);

  /** The press that may start a drag. */
  const pressRef = useRef<MousePress | undefined>(undefined);

  handlersRef.current.mouseMove = useCallback(
    (evt: MouseEvent) => {
      const { clientX: x, clientY: y } = evt;
      const { endBox, startBox } = stateRef.current;
      if (outsideBox(startBox, x, y) && outsideBox(endBox, x, y)) {
        const cell = queryClosest<HTMLDivElement>(
          pointerTarget(evt),
          ".vuuTableCell, .vuuCellBlock",
        );
        const endCell = cell?.classList.contains("vuuTableCell")
          ? limitEndCell(cell)
          : null;
        if (endCell) {
          setElementBox(endCell, endBox);
          stateRef.current.endCell?.classList.remove("vuu-cellblock-end");
          stateRef.current.endCell = endCell;
          endCell.classList.add("vuu-cellblock-end");
          updateCellBlockClassName(stateRef.current);
        }
      }
    },
    [limitEndCell],
  );

  handlersRef.current.mouseUp = useCallback(() => {
    removeMouseListener("mouseMove");
    removeMouseListener("mouseUp");
    showNotAllowed(false);

    const { current: press } = pressRef;
    const { current: state } = stateRef;
    const table = queryClosest<HTMLDivElement>(state.startCell, ".vuuTable");
    table?.classList.remove("vuu-cellblock-select-in-progress-mouse");

    if (press?.multiple && state.endCell === null) {
      // dragged within the cell
      state.endCell = state.startCell;
    }
    state.endCell?.classList.add("vuu-cellblock-end");
    if (press) {
      // the arrow keys move from the cell the block was started from
      moveFocusedCell(press.cell);
    }
    completeCellBlock(press?.extendedCells);
  }, [completeCellBlock, moveFocusedCell, removeMouseListener, showNotAllowed]);

  const handleNativeMouseOver = useCallback(
    (evt: MouseEvent) => {
      const cell = queryClosest<HTMLDivElement>(
        pointerTarget(evt),
        ".vuuTableCell",
      );
      const { current: state } = stateRef;
      if (cell && selectingRef.current) {
        const endCell = limitEndCell(cell);
        showNotAllowed(endCell !== cell);
        if (endCell === null) return;
        state.endPos = getAriaCellPos(endCell);
        state.endCell?.classList.remove("vuu-cellblock-end");
        state.endCell = endCell;
        setElementBox(endCell, state.endBox);
        updateCellBlockClassName(state);

        endCell.classList.add("vuu-cellblock-end");
      }
    },
    [limitEndCell, showNotAllowed],
  );

  const handleNativeMouseUp = useCallback(() => {
    window.removeEventListener("mouseover", handleNativeMouseOver);
    window.removeEventListener("mouseup", handleNativeMouseUp);
  }, [handleNativeMouseOver]);

  handlersRef.current.mouseMovePreDrag = useCallback(
    (evt: MouseEvent) => {
      const { current: press } = pressRef;
      const { current: state } = stateRef;
      const { mouseStartX, mouseStartY } = state;

      const x = (state.mousePosX = evt.clientX);
      const y = (state.mousePosY = evt.clientY);

      const distance = Math.max(
        Math.abs(x - mouseStartX),
        Math.abs(y - mouseStartY),
      );

      if (press && !press.notAllowed && distance > DRAG_THRESHOLD) {
        press.dragged = true;
        limitColumnRef.current = getLimitColumn(press.extendedCells);
        if (press.multiple) {
          press.extendedCells ??= new Map();
          changeSelection({
            block: cellsOf(getTableCellBlock(press.cell, press.cell)),
            cells: press.extendedCells,
            multiple: true,
          });
        }
        initializeStateRef();
        stateRef.current.startCell = press.cell;
        startCellBlock("mouse");
        if (!press.cell.contains(pointerTarget(evt))) {
          handleNativeMouseOver(evt);
        }

        const { mouseMove, mouseUp } = handlersRef.current;
        removeMouseListener("mouseMovePreDrag");
        removeMouseListener("mouseUpPreDrag");
        addMouseListener("mouseMove", mouseMove);
        addMouseListener("mouseUp", mouseUp);
      }
    },
    [
      addMouseListener,
      cellsOf,
      changeSelection,
      getLimitColumn,
      handleNativeMouseOver,
      initializeStateRef,
      removeMouseListener,
      startCellBlock,
    ],
  );

  handlersRef.current.mouseUpPreDrag = useCallback(() => {
    removeMouseListener("mouseMovePreDrag");
    removeMouseListener("mouseUpPreDrag");
  }, [removeMouseListener]);

  const handlePress = useCallback(
    (evt: ReactMouseEvent, cell: HTMLDivElement, multiple: boolean) => {
      const { current: state } = stateRef;
      const press: MousePress = { cell, dragged: false, multiple };
      pressRef.current = press;
      state.mouseStartX = evt.clientX;
      state.mouseStartY = evt.clientY;

      const { mouseMovePreDrag, mouseUpPreDrag } = handlersRef.current;
      addMouseListener("mouseMovePreDrag", mouseMovePreDrag);
      addMouseListener("mouseUpPreDrag", mouseUpPreDrag);
      window.addEventListener("mouseover", handleNativeMouseOver);
      window.addEventListener("mouseup", handleNativeMouseUp);
      return press;
    },
    [addMouseListener, handleNativeMouseOver, handleNativeMouseUp],
  );

  /**
   * A press with Ctrl (Cmd) that will add to the selection. Returns true if
   * it is one, and is not for anything else in the table. Focus stays where
   * it is until the click or drag is complete.
   */
  const handleMultipleMouseDown = useCallback(
    (evt: ReactMouseEvent) => {
      pressRef.current = undefined;
      if (
        !allowMultiple ||
        evt.button !== 0 ||
        !hasMultipleKey(evt) ||
        queryClosest(evt.target, ".vuuCellBlock-editor")
      ) {
        return false;
      }
      const cell = cellAtPointer(evt);
      if (cell === undefined) return false;
      evt.preventDefault();
      const press = handlePress(evt, cell, true);
      const cells = getCellsToExtend();
      if (isWithinLimit(getLimitColumn(cells), getAriaCellPos(cell)[1])) {
        press.extendedCells = cells;
      } else if (selectionRef.current) {
        press.extendedCells = cells;
        press.notAllowed = true;
      }
      // otherwise the selection starts from this cell, not the focused one
      return true;
    },
    [
      allowMultiple,
      getCellsToExtend,
      getLimitColumn,
      handlePress,
      isWithinLimit,
    ],
  );

  const handleMouseDown = useCallback(
    (evt: ReactMouseEvent) => {
      // a press on the block is for the block
      if (evt.button === 0 && !queryClosest(evt.target, ".vuuCellBlock")) {
        clearCellBlock();
        const cell = queryClosest<HTMLDivElement>(evt.target, ".vuuTableCell");
        if (cell) {
          handlePress(evt, cell, false);
        }
      }
    },
    [clearCellBlock, handlePress],
  );

  /**
   * A click with Ctrl (Cmd) adds the cell to the selection, or removes it.
   * It does nothing else: it does not select the row or use a control in the
   * cell.
   */
  const handleClickCapture = useCallback(
    (evt: ReactMouseEvent) => {
      const { current: press } = pressRef;
      if (press?.multiple) {
        pressRef.current = undefined;
        evt.preventDefault();
        evt.stopPropagation();
        if (!press.dragged) {
          const { cell, extendedCells: cells, notAllowed } = press;
          const identity = identifyCell(cell);
          if (
            notAllowed &&
            identity &&
            !isCellSelected(cells, identity.rowKey, identity.columnName)
          ) {
            return;
          }
          const isFocusedCell =
            selectionRef.current === undefined &&
            cell.contains(document.activeElement);
          moveFocusedCell(cell);
          toggleCell(cell, isFocusedCell ? undefined : cells);
        }
      }
    },
    [identifyCell, moveFocusedCell, toggleCell],
  );

  /**
   * The arrow keys have moved focus to a selected cell. The CellBlock takes
   * focus, as typing edits every selected cell.
   */
  const handleFocus = useCallback(
    ({ target }: FocusEvent<HTMLElement>) => {
      const { current: selection } = selectionRef;
      if (
        selection?.multiple &&
        !addingCellsRef.current &&
        !selectingRef.current &&
        target.role === "cell" &&
        target.closest(".vuuTable-body")
      ) {
        const identity = identifyCell(target as HTMLDivElement);
        if (identity === undefined) return;
        const { block, columnName, rowKey } = identity;
        if (isCellSelected(selection.cells, rowKey, columnName)) {
          focusBlockRef.current = true;
          if (isCellSelected(selection.block, rowKey, columnName)) {
            anchorCellBlock();
          } else {
            changeSelection({
              ...selection,
              anchor: undefined,
              base: selection.cells,
              block,
            });
          }
        }
      }
    },
    [anchorCellBlock, changeSelection, identifyCell],
  );

  /** Shift and an arrow key move the corner of the block opposite its anchor. */
  const handleExtend = useCallback(
    (key: ArrowKey) => {
      const { current: selection } = selectionRef;
      const {
        columns,
        containerRef,
        dataRowsRef,
        headerCount,
        requestScroll,
        scrollToIndex,
      } = propsRef.current;
      const dataRows = dataRowsRef.current ?? [];
      const [range] = selection
        ? getCellBlocks(selection.block, dataRows, columns, headerCount)
        : [];
      if (selection === undefined || range === undefined) return;
      const { columnRange, rowRange } = range;
      const { anchor = [rowRange.from, columnRange.from], base } = selection;
      const end = getNextCellPos(
        key,
        [
          anchor[0] === rowRange.from ? rowRange.to : rowRange.from,
          anchor[1] === columnRange.from ? columnRange.to : columnRange.from,
        ],
        columnCount,
        rowCount,
      );
      const [rowIndex, colIndex] = end;
      if (
        rowIndex <= headerCount ||
        reachColumn(getLimitColumn(base), anchor[1], colIndex) !== colIndex
      ) {
        return;
      }

      // Rows of the block may be scrolled out of view, and no longer loaded
      const rows = new Map(
        Array.from(selection.block.values(), ({ dataRow }) => [
          dataRow.key,
          dataRow,
        ]),
      );
      for (const dataRow of dataRows) rows.set(dataRow.key, dataRow);
      const block = getCellsInBlock(
        {
          columnRange: {
            from: Math.min(anchor[1], colIndex),
            to: Math.max(anchor[1], colIndex),
          },
          rowRange: {
            from: Math.min(anchor[0], rowIndex),
            to: Math.max(anchor[0], rowIndex),
          },
        },
        Array.from(rows.values()),
        columns,
        headerCount,
      );
      const rowCountOfBlock = Math.abs(anchor[0] - rowIndex) + 1;
      if (block.size === rowCountOfBlock) {
        const endCell = getTableCellElement(containerRef, end);
        if (endCell) {
          // scrolls to it too
          moveFocusedCell(endCell as HTMLDivElement);
        } else if (containerRef.current?.querySelector(rowQuery(rowIndex))) {
          requestScroll({ type: "scroll-cell", colIndex, rowIndex });
        }
        focusBlockRef.current = true;
        changeSelection({
          ...selection,
          anchor,
          block,
          cells: addCells(base, block),
        });
        notifySelection();
      }
      if (!containerRef.current?.querySelector(rowQuery(rowIndex))) {
        scrollToIndex(rowIndex - headerCount - 1);
      }
    },
    [
      changeSelection,
      columnCount,
      getLimitColumn,
      moveFocusedCell,
      notifySelection,
      reachColumn,
      rowCount,
    ],
  );

  const nativeKeyDownHandlerRef = useRef<NativeKeyboardHandler>(NullHandler);

  const handleNativeKeyUp = useCallback(
    (evt: KeyboardEvent) => {
      if (evt.key === "Shift") {
        const { endCell, startCell } = stateRef.current;
        const table = queryClosest<HTMLDivElement>(startCell, ".vuuTable");
        table?.classList.remove("vuu-cellblock-select-in-progress-keyboard");

        window.removeEventListener("keydown", nativeKeyDownHandlerRef.current, {
          capture: true,
        });
        window.removeEventListener("keyup", handleNativeKeyUp, {
          capture: true,
        });

        // a block of more than one cell was selected
        if (startCell && endCell && startCell !== endCell) {
          endCell.classList.add("vuu-cellblock-end");
          completeCellBlock();
        } else {
          changeSelecting(false);
          anchorCellBlock();
        }
      }
    },
    [anchorCellBlock, changeSelecting, completeCellBlock],
  );

  const handleNativeKeyDown = useCallback(
    (evt: KeyboardEvent) => {
      const { key } = evt;
      if (isArrowKey(key)) {
        const { endBox, endPos, startBox, startPos } = stateRef.current;
        const nextCell = getNextCellPos(key, endPos, columnCount, rowCount);
        const fromColIndex = isNullCellBox(startBox) ? endPos[1] : startPos[1];
        if (
          reachColumn(limitColumnRef.current, fromColIndex, nextCell[1]) !==
          nextCell[1]
        ) {
          // the focused cell marks the end of the block, so stays too
          evt.preventDefault();
          evt.stopPropagation();
          return;
        }
        if (isNullCellBox(startBox)) {
          changeSelection(undefined);
          startCellBlock("keyboard");
        }
        stateRef.current.endPos = nextCell;
        const cell = getTableCell(containerRef, nextCell);
        stateRef.current.endCell = cell as HTMLDivElement;
        setElementBox(cell, endBox);
        updateCellBlockClassName(stateRef.current);
      }
    },
    [
      changeSelection,
      columnCount,
      containerRef,
      reachColumn,
      rowCount,
      startCellBlock,
    ],
  );

  const handleShiftKeyDown = useCallback(
    (evt: ReactKeyboardEvent, cell: HTMLDivElement) => {
      initializeStateRef();
      const startPos = getAriaCellPos(cell);
      stateRef.current.startPos = startPos;
      stateRef.current.endPos = clone(startPos);
      stateRef.current.startCell = cell;
      limitColumnRef.current = undefined;

      nativeKeyDownHandlerRef.current = handleNativeKeyDown;
      window.addEventListener("keydown", handleNativeKeyDown, {
        capture: true,
      });
      window.addEventListener("keyup", handleNativeKeyUp, {
        capture: true,
      });

      evt.preventDefault();
    },
    [handleNativeKeyDown, handleNativeKeyUp, initializeStateRef],
  );

  const handleKeyDown = useCallback(
    (evt: ReactKeyboardEvent) => {
      // Shift pressed on the block itself is for typing in it
      const cell = queryClosest<HTMLDivElement>(evt.target, ".vuuTableCell");
      if (evt.key === "Shift") {
        if (cell) handleShiftKeyDown(evt, cell);
        return;
      }

      const { cellFocusStateRef, containerRef } = propsRef.current;
      const { cellPos } = cellFocusStateRef.current;
      const isCellTarget =
        cell !== null && cell === evt.target && cell.closest(".vuuTable-body");
      const { current: selection } = selectionRef;

      if (
        isArrowKey(evt.key) &&
        cellPos &&
        queryClosest(evt.target, ".vuuCellBlock") &&
        !containerRef.current?.querySelector(rowQuery(cellPos[0]))
      ) {
        // The focused cell is scrolled out of view, so return to it
        const { focusCellWhenRendered, headerCount, scrollToIndex } =
          propsRef.current;
        evt.preventDefault();
        focusCellWhenRendered(cellPos);
        scrollToIndex(cellPos[0] - headerCount - 1);
      } else if (
        allowMultiple &&
        evt.key === "Enter" &&
        hasMultipleKey(evt) &&
        !evt.altKey &&
        !evt.shiftKey
      ) {
        const focusedCell = isCellTarget
          ? cell
          : cell === null && cellPos
            ? getTableCellElement(containerRef, cellPos)
            : null;
        if (
          focusedCell?.closest(".vuuTable-body") &&
          !focusedCell.querySelector(".vuuCheckboxRowSelector")
        ) {
          evt.preventDefault();
          const cells = selection?.cells;
          const identity = identifyCell(focusedCell as HTMLDivElement);
          if (
            identity &&
            selection &&
            countSelectedCells(selection.block) > 1 &&
            isCellSelected(
              selection.block,
              identity.rowKey,
              identity.columnName,
            )
          ) {
            // At the end of a block just selected, as with Shift and the
            // arrow keys, the block is kept, so that more cells can be added
            if (!selection.multiple) {
              changeSelection({ ...selection, multiple: true });
            }
          } else if (
            identity &&
            (isCellSelected(cells, identity.rowKey, identity.columnName) ||
              isWithinLimit(
                getLimitColumn(cells),
                getAriaCellPos(focusedCell as HTMLDivElement)[1],
              ))
          ) {
            toggleCell(focusedCell, cells);
          }
        }
      } else if (selection?.multiple && isCellTarget) {
        // the focused cell is not one of those selected
        if (evt.key === "Escape") {
          evt.preventDefault();
          clearCellBlock();
        } else if (isCellEditKey(evt)) {
          clearCellBlock();
        } else if (hasMultipleKey(evt) && evt.key.toLowerCase() === "c") {
          evt.preventDefault();
        }
      }
    },
    [
      allowMultiple,
      clearCellBlock,
      getLimitColumn,
      handleShiftKeyDown,
      identifyCell,
      isWithinLimit,
      toggleCell,
    ],
  );

  // While Ctrl (Cmd) is pressed, the cursor shows which cells can't be added
  const limitsAddedCells = allowMultiple && selection !== undefined;
  useEffect(() => {
    const { current: container } = containerRef;
    if (!limitsAddedCells || container === null) return;
    const handleMouseMove = (evt: MouseEvent) => {
      if (selectingRef.current) return;
      const cell = queryClosest<HTMLDivElement>(evt.target, ".vuuTableCell");
      showNotAllowed(
        hasMultipleKey(evt) &&
          cell !== null &&
          cell.closest(".vuuTable-body") !== null &&
          !isWithinLimit(
            getLimitColumn(selectionRef.current?.cells),
            getAriaCellPos(cell)[1],
          ),
      );
    };
    const handleKeyUp = () => {
      if (!selectingRef.current) showNotAllowed(false);
    };
    container.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      container.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("keyup", handleKeyUp);
      showNotAllowed(false);
    };
  }, [
    containerRef,
    getLimitColumn,
    isWithinLimit,
    limitsAddedCells,
    showNotAllowed,
  ]);

  const multiple = selection?.multiple === true;
  const cells = selection?.cells;
  const editedCells = useMemo(
    () => (pendingEdit && cells ? { ...pendingEdit, cells } : undefined),
    [cells, pendingEdit],
  );

  const isEditing = editedCells !== undefined;
  const { columns } = props;
  const selectedCells = useMemo(
    () =>
      multiple && cells
        ? {
            cells,
            getOuterEdges: isEditing
              ? createGetOuterEdges(cells, columns)
              : undefined,
          }
        : undefined,
    [cells, columns, isEditing, multiple],
  );

  return {
    cellBlock:
      selection || selecting ? (
        <CellBlock
          canEdit={canEdit}
          isAddingCells={isAddingCells}
          multiple={multiple}
          onClear={handleClear}
          onCopy={handleCopy}
          onDismiss={clearCellBlock}
          onEdit={handleEdit}
          onEditStart={handleEditStart}
          onExtend={handleExtend}
          onPendingChange={handlePendingChange}
          ref={cellBlockRef}
        />
      ) : null,
    /** The edit in progress, and the cells it will set. */
    pendingEdit: editedCells,
    /** The cells to highlight one by one. */
    selectedCells,
    onClickCapture: allowMultiple ? handleClickCapture : undefined,
    onFocus: handleFocus,
    onKeyDown: allowCellBlockSelection ? handleKeyDown : undefined,
    onMouseDown: allowCellBlockSelection ? handleMouseDown : undefined,
    onMultipleMouseDown: handleMultipleMouseDown,
  };
};
