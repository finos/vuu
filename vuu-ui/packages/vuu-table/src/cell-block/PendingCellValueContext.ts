import type { DataRow, RuntimeColumnDescriptor } from "@vuu-ui/vuu-table-types";
import { createContext, useContext } from "react";

/**
 * The value pasted into a cell block, for a cell of the block that it will
 * set, while the paste is pending (not yet committed).
 */
export type PendingCellValue = (
  dataRow: DataRow,
  column: RuntimeColumnDescriptor,
) => string | undefined;

const PendingCellValueContext = createContext<PendingCellValue | undefined>(
  undefined,
);

export const PendingCellValueProvider = PendingCellValueContext.Provider;

export const usePendingCellValue = (
  dataRow: DataRow,
  column: RuntimeColumnDescriptor,
) => useContext(PendingCellValueContext)?.(dataRow, column);
