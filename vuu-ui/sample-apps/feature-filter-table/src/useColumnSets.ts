import {
  type ColumnModel,
  type ColumnSet,
  type ColumnSetsChangeHandler,
  ColumnChangeSource,
  useColumnSetModel,
} from "@vuu-ui/vuu-table-extras";
import { itemsOrOrderChanged } from "@vuu-ui/vuu-utils";
import { useCallback, useEffect, useMemo } from "react";
import type { PanelState } from "./usePanelState";

/** Panel state key of the panel's column sets. */
const COLUMN_SETS_KEY = "column-sets";
/** Panel state key of the name of the column set the panel shows. */
const ACTIVE_COLUMN_SET_KEY = "column-set";

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

const isColumnSet = (value: unknown): value is ColumnSet =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as ColumnSet).name === "string" &&
  isStringArray((value as ColumnSet).columns) &&
  isStringArray((value as ColumnSet).savedColumns);

export interface ColumnSetsHookProps {
  columnModel: ColumnModel;
  panelState: PanelState;
}

/**
 * The panel's column sets, and which one it shows, kept with the panel.
 */
export const useColumnSets = ({
  columnModel,
  panelState: { load, save },
}: ColumnSetsHookProps) => {
  const defaultColumnSets = useMemo(() => {
    const activeColumnSet = load?.(ACTIVE_COLUMN_SET_KEY);
    const columnSets = load?.(COLUMN_SETS_KEY);
    return {
      activeColumnSet:
        typeof activeColumnSet === "string" ? activeColumnSet : undefined,
      columnSets: Array.isArray(columnSets)
        ? columnSets.filter(isColumnSet)
        : [],
    };
  }, [load]);

  const handleChange = useCallback<ColumnSetsChangeHandler>(
    ({ activeColumnSet, columnSets }) => {
      save?.(activeColumnSet, ACTIVE_COLUMN_SET_KEY);
      save?.(columnSets, COLUMN_SETS_KEY);
    },
    [save],
  );

  const columnSetModel = useColumnSetModel({
    columnModel,
    defaultColumnSets,
    onChange: handleChange,
  });

  // The columns in view are those of the set shown.
  useEffect(() => {
    const active = columnSetModel.activeColumnSet;
    if (
      active &&
      itemsOrOrderChanged(
        active.columns,
        columnModel.selectedColumns.map(({ name }) => name),
      )
    ) {
      columnModel.replaceSelectedColumns(
        active.columns,
        ColumnChangeSource.ColumnSet,
      );
    }
  }, [columnModel, columnSetModel]);

  return columnSetModel;
};
