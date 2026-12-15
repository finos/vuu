import type { DataRow, RuntimeColumnDescriptor } from "@vuu-ui/vuu-table-types";
import { createContext, useContext } from "react";

/** An edit of the selected cells that is not yet committed. */
export interface PendingCellEdit {
  /**
   * The value typed or pasted, which every cell shows. While it is undefined,
   * each cell shows its own value as selected text, to be replaced by typing.
   */
  value?: string;
  /** Why the value was rejected. Each cell shows it, as none is changed. */
  error?: string;
}

/** The pending edit of a cell, if it is one of those the edit will set. */
export type GetPendingCellEdit = (
  dataRow: DataRow,
  column: RuntimeColumnDescriptor,
) => PendingCellEdit | undefined;

const PendingCellEditContext = createContext<GetPendingCellEdit | undefined>(
  undefined,
);

export const PendingCellEditProvider = PendingCellEditContext.Provider;

/**
 * For a cell renderer with editable text: the pending edit of the cell, when
 * it is one of several cells being edited together.
 */
export const usePendingCellEdit = (
  dataRow: DataRow,
  column: RuntimeColumnDescriptor,
) => useContext(PendingCellEditContext)?.(dataRow, column);
