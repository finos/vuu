import type { DataRow, RuntimeColumnDescriptor } from "@vuu-ui/vuu-table-types";
import { createContext, useContext } from "react";
import { isCellSelected, type SelectedCells } from "./selected-cells";

/**
 * The selected cells, when they are highlighted one by one. A selection that
 * is a single block is highlighted by the CellBlock that covers it.
 */
const CellSelectionContext = createContext<SelectedCells | undefined>(
  undefined,
);

export const CellSelectionProvider = CellSelectionContext.Provider;

/** The class name that highlights the cell, if it is selected. */
export const useSelectedCellClassName = (
  dataRow: DataRow,
  column: RuntimeColumnDescriptor,
) =>
  isCellSelected(useContext(CellSelectionContext), dataRow.key, column.name)
    ? "vuuTableCell-selected"
    : undefined;
