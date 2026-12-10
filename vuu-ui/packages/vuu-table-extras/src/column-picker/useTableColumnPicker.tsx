import { useContextPanel, useHideContextPanel } from "@vuu-ui/vuu-ui-controls";
import { useCallback, useEffect, useRef } from "react";
import { ColumnPicker } from "./ColumnPicker";
import { ColumnModel } from "@vuu-ui/vuu-table";
import type { ColumnSetModel } from "../column-sets/ColumnSetModel";
import { ColumnSetPanel } from "../column-sets/ColumnSetPanel";

export interface TableColumnPickerHookProps {
  columnModel: ColumnModel;
  /**
   * When provided, the context panel shows the column sets of the grid, with
   * the columns of the set in view.
   */
  columnSetModel?: ColumnSetModel;
}

export const useTableColumnPicker = ({
  columnModel,
  columnSetModel,
}: TableColumnPickerHookProps) => {
  const showContextPanel = useContextPanel();
  const hideContextPanel = useHideContextPanel();
  const contextPanelShowing = useRef(false);

  const showColumnPicker = useCallback(
    (title = "Column Picker") => {
      contextPanelShowing.current = true;
      showContextPanel(
        columnSetModel ? (
          <ColumnSetPanel columnSetModel={columnSetModel} />
        ) : (
          <ColumnPicker columnModel={columnModel} />
        ),
        title,
      );
    },
    [columnModel, columnSetModel, showContextPanel],
  );

  // TODO what's this for ?
  useEffect(
    () => () => {
      if (contextPanelShowing.current) {
        // It might already be closed, but this won't do any harm
        hideContextPanel?.();
      }
    },
    [hideContextPanel],
  );

  return {
    showColumnPicker,
  };
};
