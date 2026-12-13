import type { DataRow, RuntimeColumnDescriptor } from "@vuu-ui/vuu-table-types";
import cx from "clsx";
import { createContext, useContext } from "react";
import {
  type GetOuterEdges,
  isCellSelected,
  type SelectedCells,
} from "./selected-cells";

export interface CellSelection {
  cells: SelectedCells;
  /**
   * While the cells are being edited, the sides of a cell that are an edge
   * of the selection.
   */
  getOuterEdges?: GetOuterEdges;
}

/**
 * The selected cells, when they are highlighted one by one. A selection that
 * is a single block is highlighted by the CellBlock that covers it.
 */
const CellSelectionContext = createContext<CellSelection | undefined>(
  undefined,
);

export const CellSelectionProvider = CellSelectionContext.Provider;

const classBase = "vuuTableCell";

/**
 * The class names that highlight the cell, if it is selected, and outline
 * the group of cells it is in while they are being edited.
 */
export const useSelectedCellClassName = (
  dataRow: DataRow,
  column: RuntimeColumnDescriptor,
) => {
  const selection = useContext(CellSelectionContext);
  return isCellSelected(selection?.cells, dataRow.key, column.name)
    ? cx(
        `${classBase}-selected`,
        selection
          ?.getOuterEdges?.(dataRow.index, column.name)
          .map((edge) => `${classBase}-selected-${edge}`),
      )
    : undefined;
};
