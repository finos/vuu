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
import type { TableCellBlock } from "./cellblock-utils";

export interface RangeEditingHookProps {
  columns: readonly RuntimeColumnDescriptor[];
  dataRowsRef: RefObject<readonly DataRow[]>;
  headerCount: number;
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
 * Edits every editable cell of a cell block as one change: sets each to the
 * same value, or clears each. Cells of unique columns, the key column among
 * them, and of the tree column are left as they are.
 */
export const useRangeEditing = ({
  columns,
  dataRowsRef,
  headerCount,
  keyColumn,
  treeColumnName,
}: RangeEditingHookProps) => {
  const editSession = useTableEditSession();

  const blockColumns = useCallback(
    ({ columnRange }: TableCellBlock) =>
      columns.filter(
        ({ ariaColIndex, name, ...column }) =>
          ariaColIndex >= columnRange.from &&
          ariaColIndex <= columnRange.to &&
          !column.unique &&
          name !== keyColumn &&
          name !== treeColumnName &&
          isDataValueEditable(column, "update"),
      ),
    [columns, keyColumn, treeColumnName],
  );

  /** True when the block has a cell that can be edited. */
  const isRangeEditable = useCallback(
    (cellBlock: TableCellBlock) =>
      editSession !== undefined && blockColumns(cellBlock).length > 0,
    [blockColumns, editSession],
  );

  /** True when the block has a cell that can be cleared. */
  const isRangeClearable = useCallback(
    (cellBlock: TableCellBlock) =>
      editSession !== undefined &&
      blockColumns(cellBlock).some(({ required }) => required === false),
    [blockColumns, editSession],
  );

  const editRange = useCallback(
    async (
      cellBlock: TableCellBlock,
      value: string | null,
    ): Promise<RpcResult> => {
      if (editSession === undefined) {
        return { errorMessage: "Not editing", type: "ERROR_RESULT" };
      }
      const { rowRange } = cellBlock;
      const blockRows = (dataRowsRef.current ?? []).filter(({ index }) => {
        const ariaRowIndex = index + headerCount + 1;
        return ariaRowIndex >= rowRange.from && ariaRowIndex <= rowRange.to;
      });

      const edits: CellChange[] = [];
      try {
        for (const column of blockColumns(cellBlock)) {
          const newValue = typedValue(column, value);
          if (newValue === undefined) continue;
          for (const dataRow of blockRows) {
            const previous = dataRow[column.name] ?? null;
            if (previous !== newValue) {
              edits.push({
                key: dataRow.key,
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
    [blockColumns, dataRowsRef, editSession, headerCount],
  );

  /** True when a block edit of cellBlock sets the cell. */
  const isBlockCell = useCallback(
    (
      cellBlock: TableCellBlock,
      dataRow: DataRow,
      column: RuntimeColumnDescriptor,
    ) => {
      const { rowRange } = cellBlock;
      const ariaRowIndex = dataRow.index + headerCount + 1;
      return (
        ariaRowIndex >= rowRange.from &&
        ariaRowIndex <= rowRange.to &&
        blockColumns(cellBlock).some(({ name }) => name === column.name)
      );
    },
    [blockColumns, headerCount],
  );

  return { editRange, isBlockCell, isRangeClearable, isRangeEditable };
};
