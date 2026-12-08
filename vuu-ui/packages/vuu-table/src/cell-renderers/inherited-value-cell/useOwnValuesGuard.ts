import { useTableEditSession } from "@vuu-ui/vuu-data-editing";
import type { VuuRowDataItemType } from "@vuu-ui/vuu-protocol-types";
import type {
  DataRow,
  EditEventState,
  EditType,
  RuntimeColumnDescriptor,
  TableCellEditHandler,
} from "@vuu-ui/vuu-table-types";
import { isRpcSuccess } from "@vuu-ui/vuu-utils";
import { useCallback, useRef, useState } from "react";

/** A row below the edited row that sets its own value. */
export interface OwnValueBelow {
  key: string;
  value: VuuRowDataItemType;
}

export interface OwnValuesGuardState {
  ownValues: readonly OwnValueBelow[];
  /** The value just set on the edited row. */
  value: VuuRowDataItemType;
}

export interface OwnValuesGuardHookProps {
  column: RuntimeColumnDescriptor;
  dataRow: DataRow;
  onEdit?: TableCellEditHandler;
}

const isOwnValues = (data: unknown): data is OwnValueBelow[] =>
  Array.isArray(data) &&
  data.every((item) => typeof item?.key === "string" && "value" in item);

/**
 * Guards the commit of a value that the rows below inherit. Once the value
 * is committed, the getOwnValuesBelow RPC lists the rows below that set
 * their own value, so won't take it. If there are any, the user can keep
 * them, reset them to the new value, or undo the edit.
 *
 * Only an edit session that keeps a history of changes, whose dataSource
 * has the getOwnValuesBelow RPC, guards commits.
 */
export const useOwnValuesGuard = ({
  column,
  dataRow,
  onEdit,
}: OwnValuesGuardHookProps) => {
  const editSession = useTableEditSession();
  const [guard, setGuard] = useState<OwnValuesGuardState>();
  const focusedElementRef = useRef<HTMLElement | null>(null);
  const { key } = dataRow;
  const { name } = column;

  const findOwnValuesBelow = useCallback(
    async (value: VuuRowDataItemType) => {
      const dataSource = editSession?.dataSource;
      if (dataSource?.rpcRequest === undefined) return;
      const response = await dataSource.rpcRequest({
        params: { column: name, key },
        rpcName: "getOwnValuesBelow",
        type: "RPC_REQUEST",
      });
      if (isRpcSuccess(response) && isOwnValues(response.data)) {
        if (response.data.length > 0) {
          focusedElementRef.current = document.activeElement as HTMLElement;
          setGuard({ ownValues: response.data, value });
        }
      }
    },
    [editSession, key, name],
  );

  const handleEdit = useCallback(
    (editState: EditEventState, editPhase: EditType) => {
      const result = onEdit?.(editState, editPhase);
      if (editPhase !== "commit" || editSession?.undoLastChange === undefined) {
        return result;
      }
      return (async () => {
        const response = await result;
        const { editType, isValid, value } = editState;
        if (
          editType === "commit" &&
          isValid &&
          value !== null &&
          isRpcSuccess(response)
        ) {
          await findOwnValuesBelow(value);
        }
        return response;
      })();
    },
    [editSession, findOwnValuesBelow, onEdit],
  ) as TableCellEditHandler;

  const close = useCallback(() => {
    setGuard(undefined);
    const { current: focusedElement } = focusedElementRef;
    focusedElementRef.current = null;
    requestAnimationFrame(() => focusedElement?.focus());
  }, []);

  /** The rows below keep their own value. */
  const keepOwnValues = close;

  /** The rows below are reset, so take the new value, in the same change. */
  const resetOwnValues = useCallback(() => {
    if (guard) {
      editSession?.commitChange(
        guard.ownValues.map(({ key, value }) => ({
          column: name,
          key,
          previous: value,
          value: null,
        })),
        { extendLastChange: true },
      );
    }
    close();
  }, [close, editSession, guard, name]);

  const undoEdit = useCallback(() => {
    editSession?.undoLastChange?.();
    close();
  }, [close, editSession]);

  return { guard, handleEdit, keepOwnValues, resetOwnValues, undoEdit };
};
