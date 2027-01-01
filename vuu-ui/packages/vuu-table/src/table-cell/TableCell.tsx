import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import cx from "clsx";
import {
  isEditRowAdded,
  useCellEdited,
  useEditSession,
  useTableEditSession,
} from "@vuu-ui/vuu-data-editing";
import type {
  DataRow,
  TableCellEditHandler,
  TableCellProps,
} from "@vuu-ui/vuu-table-types";
import { isDataValueEditable } from "@vuu-ui/vuu-utils";
import { applyHighlighting } from "@vuu-ui/vuu-utils/react";
import { type MouseEventHandler, memo, useCallback } from "react";
import { useSelectedCellClassName } from "../cell-block/CellSelectionContext";
import { useCell } from "../useCell";

import tableCellCss from "./TableCell.css";

const classBase = "vuuTableCell";

/** The new row, or a row added in this session, uses the insert rules. */
const isInsertingRow = (
  editSession: ReturnType<typeof useEditSession> | undefined,
  dataRow: DataRow,
) => (editSession?.isNewRow(dataRow.key) ?? false) || isEditRowAdded(dataRow);

/**
 * A cell with the default renderer depends only on its column, its own
 * value and the row key, so it skips rendering when those are unchanged,
 * even if the row object is new. A custom CellRenderer may read any part of
 * the row, so those cells render whenever the row object changes.
 * Edit-session state reaches the cell through context, which memo does not
 * block.
 */
const tableCellUnchanged = (prev: TableCellProps, next: TableCellProps) =>
  prev.column === next.column &&
  prev.onClick === next.onClick &&
  prev.searchPattern === next.searchPattern &&
  (prev.dataRow === next.dataRow ||
    (next.column.CellRenderer === undefined &&
      prev.dataRow.key === next.dataRow.key &&
      prev.dataRow[prev.column.name] === next.dataRow[next.column.name]));

export const TableCell = memo(function TableCell({
  column,
  dataRow,
  onClick,
  searchPattern = "",
}: TableCellProps) {
  const targetWindow = useWindow();
  useComponentCssInjection({
    testId: "vuu-table-cell",
    css: tableCellCss,
    window: targetWindow,
  });

  const editSession = useTableEditSession();
  // Only a staged EditSession supports inline insertion of new rows
  const stagedEditSession = useEditSession();

  const { className, style } = useCell(column, classBase, false);
  const selectedClassName = useSelectedCellClassName(dataRow, column);
  const { ariaColIndex, CellRenderer, name, valueFormatter } = column;
  const isInsertRow = isInsertingRow(stagedEditSession, dataRow);
  const isInsertOnly =
    isDataValueEditable(column, "insert") &&
    !isDataValueEditable(column, "update");
  const editedDuringCurrentSession = useCellEdited(
    editSession,
    dataRow.key,
    name,
  );

  const handleDataItemEdited = useCallback<TableCellEditHandler>(
    async (editState, editPhase) => {
      const isNewRow = stagedEditSession?.isNewRow(dataRow.key) ?? false;
      const isInsertRow = isInsertingRow(stagedEditSession, dataRow);
      if (!isDataValueEditable(column, isInsertRow ? "insert" : "update")) {
        return;
      }

      const { editType, isValid = true, previousValue = "", value } = editState;
      if (editPhase === "commit" && editSession) {
        if (editType === "cancel") {
          if (isNewRow) {
            stagedEditSession?.clearNewRowError(name);
            // uncommitted values are never applied to the new row draft
            return { data: undefined, type: "SUCCESS_RESULT" };
          }
          return editSession.cancel(dataRow.key, name, value);
        }

        if (stagedEditSession && isNewRow) {
          const isEmptyValue =
            value === null ||
            (typeof value === "string" && value.trim() === "");
          if (!isValid && !isEmptyValue) {
            stagedEditSession.setNewRowError(name);
            return { errorMessage: "Invalid value", type: "ERROR_RESULT" };
          }
          stagedEditSession.setNewRowValue(
            name,
            isEmptyValue ? undefined : value,
          );
          return { data: undefined, type: "SUCCESS_RESULT" };
        }

        return editSession.commit(
          dataRow.key,
          name,
          previousValue,
          value,
          isValid,
        );
      }
    },
    [column, dataRow, editSession, name, stagedEditSession],
  );

  const handleClick = useCallback<MouseEventHandler>(
    (evt) => {
      onClick?.(evt, column);
    },
    [column, onClick],
  );

  return (
    <div
      aria-colindex={ariaColIndex}
      className={cx(className, selectedClassName, {
        [`${classBase}-editable`]: isInsertOnly && isInsertRow,
      })}
      data-field={name}
      onClick={onClick ? handleClick : undefined}
      role="cell"
      style={style}
    >
      {CellRenderer && (!isInsertOnly || isInsertRow) ? (
        <CellRenderer
          column={column}
          dataRow={dataRow}
          editedDuringCurrentSession={editedDuringCurrentSession}
          onEdit={handleDataItemEdited}
          searchPattern={searchPattern}
        />
      ) : (
        applyHighlighting(valueFormatter(dataRow[column.name]), searchPattern)
      )}
    </div>
  );
}, tableCellUnchanged);
