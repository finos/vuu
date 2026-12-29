import { useEditSession, useTableEditSession } from '@vuu-ui/vuu-data-editing';
import type {
  DataSourceConfigChangeHandler,
  DataSourceSubscribedMessage,
  TableSchema,
} from "@vuu-ui/vuu-data-types";
import type { VuuSortType } from "@vuu-ui/vuu-protocol-types";
import type { ColumnDisplayActionHandler } from "./column-menu/column-action-types";
import { useColumnActions } from "./column-menu/useColumnActions";
import { measureColumnContentWidths } from "./column-autosize";
import type {
  ColumnDescriptor,
  ColumnMoveHandler,
  ColumnPinAction,
  DataRow,
  RuntimeColumnDescriptor,
  SelectionChangeHandler,
  TableColumnResizeHandler,
  TableConfig,
  TableConfigChangeType,
  TableRowClickHandlerInternal,
  TableRowSelectHandlerInternal,
  TableSelectionModel,
} from "@vuu-ui/vuu-table-types";
import {
  type DragStartHandler,
  type MeasuredProps,
  type MeasuredSize,
  useDragDrop,
} from "@vuu-ui/vuu-ui-controls";
import {
  getAllCellsInColumn,
  getAriaRowIndex,
  getPinStateFromElement,
  isGroupColumn,
  isDataValueEditable,
  isJsonGroup,
  isValidNumber,
  logUnhandledMessage,
  metadataKeys,
  type PinState,
  toggleOrApplySort,
  updateColumn,
  useLayoutEffectSkipFirst,
  useStableReference,
} from "@vuu-ui/vuu-utils";
import {
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type MouseEventHandler,
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { TableCellBlock } from "./cell-block/cellblock-utils";
import { useCellBlockSelection } from "./cell-block/useCellBlockSelection";
import { getCellsInBlock } from "./cell-block/selected-cells";
import { useRangeEditing } from "./cell-block/useRangeEditing";
import type { GetPendingCellEdit } from "./cell-block/PendingCellEditContext";
import { isSelectOperation, usePinnedRows } from "./pinned-rows/usePinnedRows";
import { CellFocusState } from "./CellFocusState";
import type { TableNavigationStyle, TableProps } from "./Table";
import { updateTableConfig } from "./table-config";
import { useDataSource } from "./table-data-source/useDataSource";
import {
  getAriaCellPos,
  getCellText,
  getHeaderCell,
  isClosedCellDropdown,
} from "./table-dom-utils";
import { useCellEditing } from "./useCellEditing";
import { useCellTabNavigation } from "./useCellTabNavigation";
import { type FocusCell, useCellFocus } from "./useCellFocus";
import {
  type GroupToggleHandler,
  useKeyboardNavigation,
} from "./useKeyboardNavigation";
import { useRowClassNameGenerators } from "./useRowClassNameGenerators";
import { useSelection } from "./useSelection";
import { useTableContextMenu } from "./useTableContextMenu";
import {
  type ColumnActionHide,
  type ColumnActionRemove,
  useTableModel,
} from "./useTableModel";
import { type ScrollRequestHandler, useTableScroll } from "./useTableScroll";
import { useTableViewport } from "./useTableViewport";
import {
  copiedTextMessage,
  useCopiedTooltip,
} from "./copied-tooltip/CopiedTooltip";

type HeaderState = {
  height: number;
  count: number;
};

type CellResizeState = {
  cells: HTMLDivElement[];
  startWidth: number;
  pinState?: PinState;
};

const nullHeaderState = {
  height: -1,
  count: -1,
};
const zeroHeaderState = {
  height: 0,
  count: 0,
};

export interface TableHookProps
  extends MeasuredProps,
  Pick<
    TableProps,
    | "allowCellBlockEditing"
    | "allowCellBlockSelection"
    | "allowDragDrop"
    | "allowSelectCheckboxRow"
    | "autoSelectFirstRow"
    | "autoSelectRowKey"
    | "config"
    | "dataSource"
    | "disableFocus"
    | "editOptions"
    | "highlightedIndex"
    | "id"
    | "isRowSelectable"
    | "navigationStyle"
    | "onConfigChange"
    | "onDragStart"
    | "onPinnedRowCountChange"
    | "onDrop"
    | "onHighlight"
    | "onSelect"
    | "onSelectCellBlock"
    | "onSelectionChange"
    | "onRowClick"
    | "followNewRows"
    | "pinnedRows"
    | "renderBufferSize"
    | "revealSelected"
    | "scrollingApiRef"
    | "showColumnHeaders"
    | "showPaginationControls"
  > {
  containerRef: RefObject<HTMLDivElement | null>;
  rowHeight: number;
  selectionModel: TableSelectionModel;
  size: MeasuredSize;
}

const { IS_EXPANDED, IS_LEAF } = metadataKeys;

const NULL_DRAG_DROP = {
  draggable: undefined,
  onMouseDown: undefined,
};
const useNullDragDrop = () => NULL_DRAG_DROP;

const isWithinPinnedRows = (target: EventTarget | null) =>
  target instanceof Element && target.closest(".vuuTable-pinnedRows") !== null;

export const useTable = ({
  allowCellBlockEditing = false,
  allowCellBlockSelection = allowCellBlockEditing,
  allowSelectCheckboxRow,
  allowDragDrop = false,
  autoSelectFirstRow,
  autoSelectRowKey,
  // colHeaderRowHeight,
  config,
  containerRef,
  dataSource,
  disableFocus,
  editOptions,
  highlightedIndex: highlightedIndexProp,
  id,
  isRowSelectable,
  navigationStyle = "cell",
  onConfigChange,
  onDragStart,
  onDrop,
  onHighlight,
  onPinnedRowCountChange,
  onRowClick: onRowClickProp,
  onSelect,
  onSelectCellBlock,
  onSelectionChange,
  pinnedRows,
  renderBufferSize = 0,
  revealSelected,
  rowHeight,
  scrollingApiRef,
  selectionModel,
  showColumnHeaders,
  showPaginationControls,
  size,
  followNewRows,
}: TableHookProps) => {
  const tableConfigRef = useRef<TableConfig>(config);
  // We need scrollTop from the scrolling hook, just to detect when we need to scroll after a config change
  const scrollTopRef = useRef(0);
  // avoids a hook dependency on requestScroll, important to avoid re-registering config handler
  const requestScrollRef = useRef<ScrollRequestHandler | undefined>(undefined);
  useMemo(() => {
    tableConfigRef.current = config;
  }, [config]);

  const editSession = useEditSession();
  // Row navigation moves between editable cells while editing
  const activeNavigationStyle: TableNavigationStyle =
    navigationStyle === "row" && editSession?.inEditMode
      ? "editable-cell"
      : navigationStyle;

  // state is mutated, so make every component gets a fresh copy
  const initialState = useMemo(() => new CellFocusState(), []);

  const cellFocusStateRef = useRef<CellFocusState>(initialState);
  // Needed to avoid circular dependency between useTableScroll and useCellFocus
  const focusCellRef = useRef<FocusCell>(undefined);

  const [columnHeaderState, setHeaderState] = useState<HeaderState>(
    showColumnHeaders ? nullHeaderState : zeroHeaderState,
  );

  const [subscribedTableSchema, setSubscribedTableSchema] =
    useState<TableSchema>();
  const tableSchemaForPinnedRows =
    dataSource.tableSchema ?? subscribedTableSchema;

  const {
    height: pinnedRowsHeight,
    pinnedRows: pinnedRowsModel,
    rowCount: pinnedRowCount,
    scrollPinnedRowIntoView,
  } = usePinnedRows({
    columnHeaderCount: Math.max(0, columnHeaderState.count),
    containerRef,
    dataSource,
    onPinnedRowCountChange,
    onRowClick: onRowClickProp,
    onSelectionChange,
    pinnedRows,
    rowHeight,
    tableSchema: tableSchemaForPinnedRows,
  });
  const pinnedDataSource = pinnedRowsModel?.dataSource;

  /**
   * Pinned rows sit between the column headers and the body. For the
   * purposes of layout, scrolling and aria row indices, they are treated
   * as part of the header.
   */
  const headerState = useMemo<HeaderState>(
    () =>
      columnHeaderState.height === -1
        ? columnHeaderState
        : {
            height: columnHeaderState.height + pinnedRowsHeight,
            count: columnHeaderState.count + pinnedRowCount,
          },
    [columnHeaderState, pinnedRowCount, pinnedRowsHeight],
  );


  const [rowCount, setRowCount] = useState<number>(Math.min(dataSource.size, dataSource.maxRangeEnd ?? Number.MAX_SAFE_INTEGER));
  if (dataSource === undefined) {
    throw Error("no data source provided to Vuu Table");
  }

  const onDataRowcountChange = useCallback((newRowCount: number, maxRangeEnd = Number.MAX_SAFE_INTEGER) => {
    setRowCount(Math.min(newRowCount, maxRangeEnd));
  }, []);

  const { selectionBookendWidth = 4 } = config;
  const virtualContentHeight = rowHeight * rowCount;
  const viewportBodyHeight =
    size.height - (headerState.height === -1 ? 0 : headerState.height);
  const verticalScrollbarWidth =
    virtualContentHeight > viewportBodyHeight ? 10 : 0;
  const availableWidth =
    size.width - (verticalScrollbarWidth + 2 * selectionBookendWidth);

  const rowClassNameGenerator = useRowClassNameGenerators(config);

  const useRowDragDrop = allowDragDrop ? useDragDrop : useNullDragDrop;

  const {
    columns,
    dispatchTableModelAction,
    headings,
    tableAttributes,
    tableConfig,
  } = useTableModel({ config, dataSource, selectionModel, availableWidth });

  const columnsRef = useStableReference(columns);

  // The tree config confirmed by the data source's latest config event
  const [treeState, setTreeState] = useState({
    dataSource,
    tree: dataSource.config?.tree,
  });
  const tree =
    treeState.dataSource === dataSource
      ? treeState.tree
      : dataSource.config?.tree;
  // In a parent-key tree, the first visible data column is the tree column.
  // Experimental, local only: the Vuu server does not support tree yet.
  const treeColumnName = useMemo(
    () =>
      tree
        ? columns.find(
          (column) =>
            !column.hidden &&
            !column.isSystemColumn &&
            !isGroupColumn(column),
        )?.name
        : undefined,
    [columns, tree],
  );

  // this is really here to capture changes to available Width - typically when we get
  // rowcount so add allowance for vertical scrollbar, reducing available width
  // including dataSource is causing us to do unnecessary work in useTableModel
  // split this into multiple effects
  useLayoutEffectSkipFirst(() => {
    dispatchTableModelAction({
      availableWidth,
      selectionModel,
      type: "init",
      tableConfig: tableConfigRef.current,
      dataSource,
    });
  }, [
    availableWidth,
    config,
    dataSource,
    dispatchTableModelAction,
    selectionModel,
  ]);

  const applyTableConfigChange = useCallback(
    (config: TableConfig, changeType: TableConfigChangeType) => {
      dispatchTableModelAction({
        availableWidth,
        selectionModel,
        type: "init",
        tableConfig: config,
        dataSource,
      });
      tableConfigRef.current = config;
      onConfigChange?.(config, changeType);
    },
    [
      availableWidth,
      dataSource,
      dispatchTableModelAction,
      onConfigChange,
      selectionModel,
    ],
  );

  /**
   * There is a single selection across body and pinned rows. Selecting a
   * row in one area clears the selection in the other.
   */
  const handleSelectionChange: SelectionChangeHandler =
    useCallback<SelectionChangeHandler>(
      (selectRequest) => {
        if (
          pinnedDataSource &&
          isSelectOperation(selectRequest) &&
          pinnedDataSource.selectedRowsCount > 0
        ) {
          pinnedDataSource.select?.({ type: "DESELECT_ALL" });
          onSelectionChange?.({ type: "DESELECT_ALL" }, "pinned");
        }
        dataSource.select?.(selectRequest);
        onSelectionChange?.(selectRequest, "body");
      },
      [dataSource, onSelectionChange, pinnedDataSource],
    );

  const handleSelect = useCallback<TableRowSelectHandlerInternal>(
    (dataRow) => {
      if (onSelect) {
        onSelect(dataRow, "body");
      }
    },
    [onSelect],
  );

  // A row revealed when the table subscribed, to scroll into view once the
  // table has rendered enough rows to reach it.
  const revealedRowIndexRef = useRef<number | undefined>(undefined);

  const onSubscribed = useCallback(
    ({ revealedRowIndex, tableSchema }: DataSourceSubscribedMessage) => {
      revealedRowIndexRef.current = revealedRowIndex;
      if (tableSchema) {
        setSubscribedTableSchema(tableSchema);
        dispatchTableModelAction({
          type: "setTableSchema",
          tableSchema,
        });
      } else {
        console.log("subscription message with no schema");
      }
    },
    [dispatchTableModelAction],
  );

  const {
    getRowAtPosition,
    getRowOffset,
    setInSituRowOffset: viewportHookSetInSituRowOffset,
    setScrollTop: viewportHookSetScrollTop,
    ...viewportMeasurements
  } = useTableViewport({
    columns,
    headerHeight: headerState.height,
    rowCount,
    rowHeight,
    selectionEndSize: selectionBookendWidth,
    size: size,
    showPaginationControls,
  });

  const {
    dataRows,
    dataRowsRef,
    getSelectedRows,
    range,
    setRange,
  } = useDataSource({
    autoSelectFirstRow,
    autoSelectRowKey,
    dataSource,
    renderBufferSize,
    revealSelected,
    onSelect: handleSelect,
    onSizeChange: onDataRowcountChange,
    onSubscribed,
    selectionModel,
  });

  const { requestScroll, scrollToIndex, scrollTop, ...scrollProps } = useTableScroll({
    cellFocusStateRef,
    columns,
    followNewRows,
    getRowAtPosition,
    headerCount: headerState.count,
    scrollPinnedRowIntoView,
    rowCount,
    rowHeight,
    scrollingApiRef,
    setRange,
    showPaginationControls,
    onVerticalScroll: viewportHookSetScrollTop,
    onVerticalScrollInSitu: viewportHookSetInSituRowOffset,
    viewportMeasurements,
  });
  useEffect(() => {
    const { current: rowIndex } = revealedRowIndexRef;
    if (
      rowIndex !== undefined &&
      rowIndex < rowCount &&
      viewportMeasurements.rowCount > 0
    ) {
      revealedRowIndexRef.current = undefined;
      scrollToIndex(rowIndex);
    }
  }, [rowCount, scrollToIndex, viewportMeasurements.rowCount]);

  // to avoid invalidating the dependencies of consumers of scrollTp every time we scroll
  scrollTopRef.current = scrollTop;
  // avoids a hook dependency on requestScroll, important to avoid re-registering config handler
  requestScrollRef.current = requestScroll;

  const handleConfigChange = useCallback<DataSourceConfigChangeHandler>(
    (config, _range, confirmed, changes) => {
      const scrollSensitiveChanges =
        changes?.filterChanged || changes?.groupByChanged;
      if (scrollSensitiveChanges && scrollTopRef.current > 0) {
        // don't wait for the scroll event to fire and trigger a range change,
        //we might miss data in the meantime
        setRange(range.reset);
        requestScrollRef.current?.({
          type: "scroll-top",
          scrollPos: 0,
          instant: true,
        });
      }
      setTreeState({ dataSource, tree: config.tree });
      dispatchTableModelAction({
        type: "tableConfig",
        ...config,
        confirmed,
      });
    },
    [dataSource, dispatchTableModelAction, range, setRange],
  );

  useEffect(() => {
    dataSource.on("config", handleConfigChange);
    return () => {
      dataSource.removeListener("config", handleConfigChange);
    };
  }, [dataSource, dispatchTableModelAction, handleConfigChange]);

  //TODO careful with autoSubscribeColumns
  const removeColumn = useCallback(
    (action: ColumnActionRemove) => {
      const { column } = action;
      const newTableConfig = {
        ...tableConfig,
        columns: tableConfig.columns.filter((col) => col.name !== column.name),
      };
      // this will not trigger a render, simply splice the removed column from cached row arrays
      // removeColumnDataFromCache(column.name);
      // this will trigger a render and will render with the correct data, even before
      // we receive refresh from server
      applyTableConfigChange(newTableConfig, {
        type: "column-removed",
        column,
      });
    },
    [applyTableConfigChange, tableConfig],
  );

  const hideColumns = useCallback(
    (action: ColumnActionHide) => {
      const { columns } = action;
      const hiddenColumns = columns.map((c) => c.name);
      const newTableConfig = {
        ...tableConfig,
        columns: tableConfig.columns.map((col) =>
          hiddenColumns.includes(col.name) ? { ...col, hidden: true } : col,
        ),
      };
      applyTableConfigChange(newTableConfig, {
        type: "columns-hidden",
        columns,
      });
    },
    [tableConfig, applyTableConfigChange],
  );

  const pinColumn = useCallback(
    ({ column, pin }: ColumnPinAction) => {
      applyTableConfigChange(
        {
          ...tableConfig,
          columns: updateColumn(tableConfig.columns, {
            ...column,
            pin,
          }),
        },
        {
          type: "column-pinned",
          column,
        },
      );
    },
    [tableConfig, applyTableConfigChange],
  );

  /**
   * Sizes columns to their widest rendered cell, as if the user had dragged
   * each one to that width. The widths are not recalculated when the table
   * scrolls or the data changes.
   */
  const autoSizeColumns = useCallback(
    (columnsToSize: RuntimeColumnDescriptor[]) => {
      if (containerRef.current === null) {
        return;
      }
      const measuredWidths = measureColumnContentWidths(
        containerRef.current,
        columnsToSize,
      );
      const widths = new Map(
        Array.from(measuredWidths).filter(
          ([name, width]) =>
            columnsToSize.find((col) => col.name === name)?.width !== width,
        ),
      );
      if (widths.size === 0) {
        return;
      }

      dispatchTableModelAction({ type: "resizeColumns", widths });

      if (onConfigChange) {
        const resizedColumns = columnsToSize.filter((col) =>
          widths.has(col.name),
        );
        const newTableConfig = resizedColumns.reduce(
          (config, column) =>
            updateTableConfig(config, {
              type: "col-size",
              column,
              columns,
              width: widths.get(column.name) as number,
            }),
          tableConfig,
        );
        if (resizedColumns.length === 1) {
          const [column] = resizedColumns;
          onConfigChange(newTableConfig, {
            type: "column-resized",
            column,
            width: widths.get(column.name) as number,
          });
        } else {
          onConfigChange(newTableConfig, {
            type: "columns-resized",
            columns: resizedColumns,
          });
        }
      }
    },
    [columns, containerRef, dispatchTableModelAction, onConfigChange, tableConfig],
  );

  const handleColumnDisplayAction = useCallback<ColumnDisplayActionHandler>(
    (action) => {
      const { type } = action;
      switch (type) {
        case "autoSizeColumn": {
          const column = columnsRef.current.find(
            (col) => col.name === action.column.name,
          );
          return column ? autoSizeColumns([column]) : undefined;
        }
        case "autoSizeAllColumns":
          return autoSizeColumns(
            columnsRef.current.filter(
              (col) => !col.hidden && col.resizeable !== false,
            ),
          );
        case "hideColumn":
          return hideColumns({
            type: "hideColumns",
            columns: [action.column],
          });
        case "removeColumn":
          return removeColumn({
            type: "removeColumn",
            column: action.column,
          });
        case "pinColumn":
          return pinColumn(action);
        default:
          logUnhandledMessage(type, "[vuu-table] handleColumnDisplayAction");
      }
      // }
    },
    [autoSizeColumns, columnsRef, hideColumns, pinColumn, removeColumn],
  );

  const handleColumnAction = useColumnActions({
    dataSource,
    onColumnDisplayAction: handleColumnDisplayAction,
  });

  const handleSort = useCallback(
    (column: ColumnDescriptor, extendSort = false, sortType?: VuuSortType) => {
      if (dataSource) {
        dataSource.sort = toggleOrApplySort(
          dataSource.sort,
          column,
          extendSort,
          sortType,
        );
      }
    },
    [dataSource],
  );

  const cellResizeState = useRef<CellResizeState | undefined>(undefined);

  const onResizeColumn: TableColumnResizeHandler = useCallback(
    (phase, columnName, width = 0) => {
      if (phase === "resize") {
        cellResizeState.current?.cells.forEach((cell) => {
          cell.style.width = `${width}px`;
        });
        if (cellResizeState.current?.pinState) {
          const { pinState, startWidth } = cellResizeState.current;
          const { cell: pinnedCell, pinnedWidth } = pinState;
          const diff = width - startWidth;

          if (pinState.pinnedCells) {
            pinState.pinnedCells.forEach((cell) => {
              cell.style.left = `${parseInt(cell.style.left) + diff}px`;
            });
          }

          pinnedCell.style.setProperty(
            "--pin-width",
            `${pinnedWidth + diff}px`,
          );
        }
      } else {
        const column = columnsRef.current.find(
          (column) => column.name === columnName,
        );

        if (column) {
          if (phase === "end") {
            cellResizeState.current = undefined;
            if (isValidNumber(width) && width === column.width) {
              // A click on the resize handle, with no drag, leaves the width
              // as it was: end the resize, with no change to report.
              dispatchTableModelAction({
                type: "updateColumnProp",
                column,
                resizing: false,
              });
            } else if (isValidNumber(width)) {
              dispatchTableModelAction({
                type: "resizeColumn",
                phase,
                column,
                width,
              });
              onConfigChange?.(
                updateTableConfig(tableConfig, {
                  type: "col-size",
                  column,
                  columns,
                  width,
                }),
                {
                  type: "column-resized",
                  column,
                  width,
                },
              );
            }
          } else if (phase === "begin") {
            // Store a list of the cells that will be affected by resize operation, so we do not
            // incur this cost on every resize.
            cellResizeState.current = {
              cells: getAllCellsInColumn(
                containerRef.current,
                column.ariaColIndex,
              ),
              startWidth: column.width,
            };

            const [headerCell] = cellResizeState.current.cells;
            cellResizeState.current.pinState =
              getPinStateFromElement(headerCell);

            dispatchTableModelAction({
              type: "resizeColumn",
              phase,
              column,
              width,
            });
          }
        } else {
          throw Error(
            `useDataTable.handleColumnResize, column ${columnName} not found`,
          );
        }
      }
    },
    [
      columnsRef,
      dispatchTableModelAction,
      onConfigChange,
      tableConfig,
      columns,
      containerRef,
    ],
  );

  const onToggleGroup = useCallback(
    (dataRow: DataRow, column: RuntimeColumnDescriptor) => {
      const isJson = isJsonGroup(column, dataRow);
      const { key } = dataRow;

      if (dataRow.isExpanded) {
        dataSource.closeTreeNode(key, true);
        if (isJson) {
          // TODO could this be instigated by an event emitted by the JsonDataSOurce ? "hide-columns" ?
          const idx = columns.indexOf(column);
          const rows = dataSource.getRowsAtDepth?.(idx + 1);
          if (rows && !rows.some((row) => row[IS_EXPANDED] || row[IS_LEAF])) {
            dispatchTableModelAction({
              type: "hideColumns",
              columns: columns.slice(idx + 2),
            });
          }
        }
      } else {
        dataSource.openTreeNode(key);
        if (isJson) {
          const childRows = dataSource.getChildRows?.(key);
          const idx = columns.indexOf(column) + 1;
          const columnsToShow = [columns[idx]];
          if (childRows && childRows.some((row) => row[IS_LEAF])) {
            columnsToShow.push(columns[idx + 1]);
          }
          if (columnsToShow.some((col) => col.hidden)) {
            dispatchTableModelAction({
              type: "showColumns",
              columns: columnsToShow,
            });
          }
        }
      }
    },
    [columns, dataSource, dispatchTableModelAction],
  );

  // TODO combine with aboue
  const handleToggleGroup = useCallback<GroupToggleHandler>(
    (treeNodeOperation, rowIdx) => {
      if (treeNodeOperation === "expand") {
        dataSource.openTreeNode(rowIdx);
      } else {
        dataSource.closeTreeNode(rowIdx);
      }
    },
    [dataSource],
  );

  const {
    focusCell,
    focusCellWhenRendered,
    focusCellPlaceholderKeyDown,
    focusCellPlaceholderRef,
    setTableBodyRef: tableBodyRef,
  } = useCellFocus({
    cellFocusStateRef,
    containerRef,
    disableFocus,
    requestScroll,
  });

  focusCellRef.current = focusCell;

  const columnCount = columns.filter((c) => c.hidden !== true).length;
  const hasEditableColumns = useMemo(
    () =>
      columns.some(
        (c) => c.hidden !== true && isDataValueEditable(c, "update"),
      ),
    [columns],
  );

  const {
    highlightedIndexRef,
    navigateCell: navigate,
    onFocus: navigationFocus,
    onKeyDown: navigationKeyDown,
    ...containerProps
  } = useKeyboardNavigation({
    cellFocusStateRef,
    columnCount,
    containerRef,
    disableFocus,
    editableCellsOnly:
      editSession?.inEditMode === true ||
      (activeNavigationStyle === "editable-cell" && hasEditableColumns),
    focusCell,
    focusCellWhenRendered,
    headerCount: headerState.count,
    highlightedIndex: highlightedIndexProp,
    navigationStyle: activeNavigationStyle,
    pinnedRowCount,
    requestScroll,
    rowCount,
    onHighlight,
    onToggleGroup: handleToggleGroup,
    viewportRange: range,
    viewportRowCount: viewportMeasurements.rowCount,
  });

  const {
    onBlur: editingBlur,
    onDoubleClick: editingDoubleClick,
    onKeyDown: editingKeyDown,
    onFocus: editingFocus,
    onMouseDown: editingMouseDown,
  } = useCellEditing({
    clickAction: editOptions?.clickAction,
    navigate,
  });

  const tabKeyDown = useCellTabNavigation({
    columns,
    containerRef,
    headerCount: headerState.count,
    requestScroll,
    rowCount,
  });

  const bodyContextMenu = useTableContextMenu({
    columns,
    dataRows,
    dataSource,
    getSelectedRows,
    headerCount: headerState.count,
  });

  // pinned rows handle their own context menu
  const onContextMenu = useCallback(
    (evt: MouseEvent<HTMLElement>) => {
      if (!isWithinPinnedRows(evt.target)) {
        bodyContextMenu?.(evt);
      }
    },
    [bodyContextMenu],
  );

  const onMoveGroupColumn = useCallback(
    (columns: ColumnDescriptor[]) => {
      dataSource.groupBy = columns.map((col) => col.name);
    },
    [dataSource],
  );

  const onRemoveGroupColumn = useCallback(
    (column: RuntimeColumnDescriptor) => {
      if (isGroupColumn(column)) {
        dataSource.groupBy = [];
      } else {
        if (dataSource && dataSource.groupBy?.includes(column.name)) {
          dataSource.groupBy = dataSource.groupBy.filter(
            (columnName) => columnName !== column.name,
          );
        }
      }
    },
    [dataSource],
  );

  const {
    allRowsSelected,
    onCheckBoxColumnHeaderClick,
    onKeyDown: selectionHookKeyDown,
    onRowClick: selectionHookOnRowClick,
  } = useSelection({
    allowSelectCheckboxRow,
    containerRef,
    dataSource,
    dataRowsRef,
    highlightedIndexRef,
    isRowSelectable,
    onSelect: handleSelect,
    onSelectionChange: handleSelectionChange,
    selectionModel,
  });

  const handleSelectCellBlock = useCallback(
    (cellBlocks: TableCellBlock[]) => {
      handleSelectionChange({
        type: "DESELECT_ALL",
      });
      onSelectCellBlock?.(cellBlocks);
    },
    [handleSelectionChange, onSelectCellBlock],
  );

  const { copiedTooltip, showCopied } = useCopiedTooltip(
    editOptions?.showCopiedTooltip,
  );
  const showCopiedCellBlock = useCallback(
    (cellBlock: HTMLElement, cellCount: number) =>
      showCopied(cellBlock, `Copied ${cellCount} cells`),
    [showCopied],
  );

  const {
    editRange,
    isEditableColumn,
    isRangeCell,
    isRangeClearable,
    isRangeEditable,
  } = useRangeEditing({
    columns,
    dataRowsRef,
    keyColumn: tableSchemaForPinnedRows?.key,
    treeColumnName,
  });

  const tableEditSession = useTableEditSession();

  const {
    cellBlock,
    onClickCapture,
    onFocus: cellBlockHookFocus,
    onKeyDown: cellBlockSelectionKeyDown,
    onMouseDown: cellBlockHookMouseDown,
    onMultipleMouseDown: cellBlockHookMultipleMouseDown,
    pendingEdit,
    selectedCells,
  } = useCellBlockSelection({
    allowCellBlockSelection,
    allowMultiple:
      allowCellBlockEditing &&
      tableEditSession !== undefined &&
      hasEditableColumns,
    canEditCells: allowCellBlockEditing ? isRangeEditable : undefined,
    cellFocusStateRef,
    columnCount,
    columns,
    containerRef,
    dataRowsRef,
    dataSource,
    focusCell,
    focusCellWhenRendered,
    headerCount: headerState.count,
    isEditableColumn,
    onCopyCellBlock: showCopiedCellBlock,
    onEditCells: editRange,
    onSelectCellBlock: handleSelectCellBlock,
    requestScroll,
    rowCount,
    scrollToIndex,
  });

  const handleFocus = useCallback(
    (e: FocusEvent<HTMLElement>) => {
      // console.log(`[useTable] handleFocus`);
      navigationFocus();
      // navigationFocus does not call preventDefault
      if (!e.defaultPrevented) {
        editingFocus(e);
      }
      cellBlockHookFocus(e);
    },
    [cellBlockHookFocus, editingFocus, navigationFocus],
  );

  const getPendingCellEdit = useMemo<GetPendingCellEdit | undefined>(
    () =>
      pendingEdit
        ? (dataRow, column) =>
            isRangeCell(pendingEdit.cells, dataRow, column)
              ? pendingEdit
              : undefined
        : undefined,
    [isRangeCell, pendingEdit],
  );

  /**
   * Ctrl+Z (Cmd+Z on a Mac) undoes the latest change. Delete or Backspace on
   * a focused cell clears it, where its column allows an empty value. In an
   * input cell that isn't being edited, Delete clears it; Backspace edits
   * the text.
   */
  const editingShortcutKeyDown = useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      const target = e.target as HTMLElement;
      const isInput = target.matches("input");
      // the inline add row is a draft, not a row of data
      const isIdleInputCell =
        isInput &&
        target.closest(".vuuTableInputCell:not(.vuuEditing)") !== null &&
        target.closest(".vuuInlineAddRow") === null;
      if (
        e.key.toLowerCase() === "z" &&
        (e.ctrlKey || e.metaKey) &&
        !e.shiftKey &&
        (!isInput || isIdleInputCell)
      ) {
        if (tableEditSession?.undoLastChange) {
          e.preventDefault();
          tableEditSession.undoLastChange();
        }
      } else if (
        (e.key === "Delete" && (target.role === "cell" || isIdleInputCell)) ||
        (e.key === "Backspace" && target.role === "cell")
      ) {
        const cell = target.closest<HTMLDivElement>("[role='cell']");
        if (cell === null || cell.closest(".vuuInlineAddRow")) return;
        const [rowIndex, colIndex] = getAriaCellPos(cell);
        const cells = getCellsInBlock(
          {
            columnRange: { from: colIndex, to: colIndex },
            rowRange: { from: rowIndex, to: rowIndex },
          },
          dataRowsRef.current,
          columns,
          headerState.count,
        );
        if (isRangeClearable(cells)) {
          e.preventDefault();
          editRange(cells, null);
        }
      }
    },
    [
      columns,
      dataRowsRef,
      editRange,
      headerState.count,
      isRangeClearable,
      tableEditSession,
    ],
  );

  /**
   * Cmd+C (Ctrl+C) with a cell focused copies the cell's text. The cell
   * stays focused, it is not edited. (With no selection, the browser's copy
   * event targets the document body, not the focused cell.)
   */
  const copyCellKeyDown = useCallback((e: KeyboardEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    if (
      target.role === "cell" &&
      e.key.toLowerCase() === "c" &&
      (e.ctrlKey || e.metaKey) &&
      !e.altKey &&
      !e.shiftKey
    ) {
      e.preventDefault();
      const text = getCellText(target);
      navigator.clipboard
        ?.writeText(text)
        .then(
          () => showCopied(target, copiedTextMessage(text)),
          () => undefined,
        );
    }
  }, [showCopied]);

  const handleRowClick = useCallback<TableRowClickHandlerInternal>(
    (evt, dataRow, rangeSelect, keepExistingSelection) => {
      selectionHookOnRowClick?.(
        evt,
        dataRow,
        rangeSelect,
        keepExistingSelection,
      );
      onRowClickProp?.(evt, dataRow, "body");
    },
    [onRowClickProp, selectionHookOnRowClick],
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      // console.log(`[useTable] handleKeyDown, delegates to ...`);

      cellBlockSelectionKeyDown?.(e);
      if (!e.defaultPrevented) {
        tabKeyDown(e);
      }
      if (!e.defaultPrevented || isClosedCellDropdown(e.target)) {
        navigationKeyDown(e);
      }
      if (!e.defaultPrevented) {
        editingShortcutKeyDown(e);
      }
      if (!e.defaultPrevented) {
        copyCellKeyDown(e);
      }
      if (!e.defaultPrevented) {
        editingKeyDown(e);
      }
      if (!e.defaultPrevented) {
        selectionHookKeyDown(e);
      }
    },
    [
      cellBlockSelectionKeyDown,
      copyCellKeyDown,
      navigationKeyDown,
      editingKeyDown,
      editingShortcutKeyDown,
      selectionHookKeyDown,
      tabKeyDown,
    ],
  );

  const onMoveColumn = useCallback<ColumnMoveHandler>(
    (columnName, columns) => {
      const newTableConfig = {
        ...tableConfig,
        columns,
      };

      tableConfigRef.current = newTableConfig;

      dispatchTableModelAction({
        availableWidth,
        type: "init",
        tableConfig: newTableConfig,
        dataSource,
      });
      onConfigChange?.(newTableConfig, {
        columnName,
        columns,
        type: "column-moved",
      });

      setTimeout(() => {
        const headerCell = getHeaderCell(containerRef, columnName);
        if (headerCell) {
          const { ariaColIndex } = headerCell;
          const { ariaRowIndex } = headerCell.parentElement as HTMLDivElement;
          const col = parseInt(ariaColIndex ?? "-1");
          const row = parseInt(ariaRowIndex ?? "-1");
          if (!isNaN(col) && col !== -1 && !isNaN(row) && row !== -1) {
            focusCell([row, col]);
          }
        }
      }, 300);
    },
    [
      availableWidth,
      containerRef,
      dataSource,
      dispatchTableModelAction,
      focusCell,
      onConfigChange,
      tableConfig,
    ],
  );

  const handleDropRow = useCallback(
    // TODO - this should be GlobalDropHandler
    // biome-ignore lint/suspicious/noExplicitAny: drop handler is passed through to onDrop unchanged
    (dragDropState: any) => {
      onDrop?.(dragDropState);
    },
    [onDrop],
  );

  const handleDragStartRow = useCallback<DragStartHandler>(
    (dragDropState) => {
      const { initialDragElement } = dragDropState;
      const rowIndex =
        getAriaRowIndex(initialDragElement) - headerState.count - 1;
      const row = dataRowsRef.current.find((row) => row.index === rowIndex);
      if (row) {
        dragDropState.setPayload(row);
      } else {
        // should we abort the operation ?
      }
      onDragStart?.(dragDropState);
    },
    [dataRowsRef, headerState.count, onDragStart],
  );

  const onHeaderHeightMeasured = useCallback(
    (height: number, count: number) => {
      setHeaderState({ height, count });
    },
    [],
  );

  // Drag Drop rows
  const { onMouseDown: rowDragMouseDown, draggable: draggableRow } =
    useRowDragDrop({
      allowDragDrop,
      containerRef,
      draggableClassName: `vuuTable`,
      id,
      onDragStart: handleDragStartRow,
      onDrop: handleDropRow,
      orientation: "vertical",
      itemQuery: ".vuuTableRow",
    });

  const handleMouseDown = useCallback<MouseEventHandler>(
    (evt) => {
      if (
        !isWithinPinnedRows(evt.target) &&
        cellBlockHookMultipleMouseDown(evt)
      ) {
        return;
      }
      editingMouseDown(evt);
      // Pinned rows do not support row drag drop or cell block selection
      if (isWithinPinnedRows(evt.target)) {
        return;
      }
      rowDragMouseDown?.(evt);
      if (!evt.isPropagationStopped()) {
        cellBlockHookMouseDown?.(evt);
      }
    },
    [
      cellBlockHookMouseDown,
      cellBlockHookMultipleMouseDown,
      editingMouseDown,
      rowDragMouseDown,
    ],
  );

  const { maxRangeEnd = Number.MAX_SAFE_INTEGER, size: totalRowCount } = dataSource;
  const scrollLimitInEffect = maxRangeEnd !== Number.MAX_SAFE_INTEGER && maxRangeEnd < totalRowCount;

  return {
    ...containerProps,
    allRowsSelected,
    copiedTooltip,
    "aria-rowcount": Math.max(0, headerState.count) + dataSource.size,
    activeNavigationStyle,
    cellBlock,
    columns,
    dataRows,
    draggableRow,
    editSessionInProgress: editSession?.inEditMode,
    focusCellPlaceholderKeyDown,
    hasEditableColumns,
    focusCellPlaceholderRef,
    getRowOffset,
    handleColumnAction,
    columnHeaderState,
    headerState,
    headings,
    highlightedIndex: highlightedIndexRef.current,
    maxRangeEnd,
    onBlur: editingBlur,
    onCheckBoxColumnHeaderClick,
    onClickCapture,
    onDoubleClick: editingDoubleClick,
    onFocus: handleFocus,
    onKeyDown: handleKeyDown,
    onMouseDown: handleMouseDown,
    onContextMenu,
    onHeaderHeightMeasured,
    getPendingCellEdit,
    onMoveColumn,
    onMoveGroupColumn,
    onRemoveGroupColumn,
    onRowClick: handleRowClick,
    onSortColumn: handleSort,
    pinnedRows: pinnedRowsModel,
    onResizeColumn,
    onToggleGroup,
    rowClassNameGenerator,
    scrollLimitInEffect,
    scrollProps,
    selectedCells,
    // TODO don't think we need these ...
    tableAttributes,
    tableBodyRef,
    tableConfig,
    treeColumnName,
    viewportMeasurements,
  };
};
