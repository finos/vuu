import { type CellChange, useTableEditSession } from "@vuu-ui/vuu-data-editing";
import type { EditValue } from "@vuu-ui/vuu-data-types";
import type {
  RpcResult,
  VuuRowDataItemType,
} from "@vuu-ui/vuu-protocol-types";
import type { DataRow, RuntimeColumnDescriptor } from "@vuu-ui/vuu-table-types";
import {
  dataDescriptorTypeToVuuRowDataItemType,
  getTypedValue,
  isDataValueEditable,
} from "@vuu-ui/vuu-utils";
import { type RefObject, useCallback } from "react";
import { canEditTogether } from "./edit-groups";
import { isCellSelected, type SelectedCells } from "./selected-cells";

export interface RangeEditingHookProps {
  columns: readonly RuntimeColumnDescriptor[];
  dataRowsRef: RefObject<readonly DataRow[]>;
  /** The key column of the data source, which a block edit never sets. */
  keyColumn?: string;
  treeColumnName?: string;
}

/**
 * The value to set, typed for the column. null clears the cell, which only
 * an optional column allows.
 */
const typedValue = (
  column: RuntimeColumnDescriptor,
  value: string | null,
): EditValue | undefined => {
  if (value === null || value.trim() === "") {
    return column.required === false ? null : undefined;
  }
  const check = column.clientSideEditValidationCheck?.(value, "*");
  if (check?.ok === false) {
    throw Error(
      check.messages?.join(",") ?? `invalid value for ${column.name}`,
    );
  }
  return getTypedValue(
    value,
    column.serverDataType ?? dataDescriptorTypeToVuuRowDataItemType(column),
    true,
  ) as VuuRowDataItemType;
};

/**
 * Edits every editable cell of a cell selection as one change: sets each to
 * the same value, or clears each. Cells of unique columns, the key column
 * among them, and of the tree column are left as they are.
 */
export const useRangeEditing = ({
  columns,
  dataRowsRef,
  keyColumn,
  treeColumnName,
}: RangeEditingHookProps) => {
  const editSession = useTableEditSession();

  const isEditableColumn = useCallback(
    ({ name, ...column }: RuntimeColumnDescriptor) =>
      !column.unique &&
      name !== keyColumn &&
      name !== treeColumnName &&
      isDataValueEditable(column, "update"),
    [keyColumn, treeColumnName],
  );

  /**
   * The editable columns that have a selected cell. None, if one value can't
   * be set in all of them.
   */
  const selectedColumns = useCallback(
    (cells: SelectedCells) => {
      const names = new Set<string>();
      for (const row of cells.values()) {
        for (const name of row.columns) names.add(name);
      }
      const selected = columns.filter(
        (column) => names.has(column.name) && isEditableColumn(column),
      );
      return selected.every((column) => canEditTogether(selected[0], column))
        ? selected
        : [];
    },
    [columns, isEditableColumn],
  );

  /** True when the selection has a cell that can be edited. */
  const isRangeEditable = useCallback(
    (cells: SelectedCells) =>
      editSession !== undefined && selectedColumns(cells).length > 0,
    [editSession, selectedColumns],
  );

  /** True when the selection has a cell that can be cleared. */
  const isRangeClearable = useCallback(
    (cells: SelectedCells) =>
      editSession !== undefined &&
      selectedColumns(cells).some(({ required }) => required === false),
    [editSession, selectedColumns],
  );

  const editRange = useCallback(
    async (cells: SelectedCells, value: string | null): Promise<RpcResult> => {
      if (editSession === undefined) {
        return { errorMessage: "Not editing", type: "ERROR_RESULT" };
      }
      const loadedRows = new Map(
        dataRowsRef.current?.map((dataRow) => [dataRow.key, dataRow]),
      );

      const currentValue = (
        key: string,
        selectedRow: DataRow,
        columnName: string,
      ): EditValue => {
        const loadedRow = loadedRows.get(key);
        if (loadedRow) return loadedRow[columnName] ?? null;
        const committed = editSession.getCommittedValue?.(key, columnName);
        return committed === undefined
          ? (selectedRow[columnName] ?? null)
          : committed;
      };

      const edits: CellChange[] = [];
      try {
        for (const column of selectedColumns(cells)) {
          const newValue = typedValue(column, value);
          if (newValue === undefined) continue;
          for (const [key, row] of cells) {
            if (!row.columns.has(column.name)) continue;
            const previous = currentValue(key, row.dataRow, column.name);
            // A row scrolled out of view may have changed since it was
            // selected, so its cells are always set
            if (!loadedRows.has(key) || previous !== newValue) {
              edits.push({
                key,
                column: column.name,
                previous,
                value: newValue,
              });
            }
          }
        }
      } catch (error) {
        return {
          errorMessage: (error as Error).message,
          type: "ERROR_RESULT",
        };
      }
      return editSession.commitChange(edits);
    },
    [dataRowsRef, editSession, selectedColumns],
  );

  /** True when an edit of the selection sets the cell. */
  const isRangeCell = useCallback(
    (
      cells: SelectedCells,
      dataRow: DataRow,
      column: RuntimeColumnDescriptor,
    ) =>
      isCellSelected(cells, dataRow.key, column.name) &&
      isEditableColumn(column),
    [isEditableColumn],
  );

  return {
    editRange,
    isEditableColumn,
    isRangeCell,
    isRangeClearable,
    isRangeEditable,
  };
};
