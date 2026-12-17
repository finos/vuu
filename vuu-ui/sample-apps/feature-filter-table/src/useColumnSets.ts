import {
  type ColumnModel,
  type ColumnSet,
  type ColumnSetsChangeHandler,
  type ColumnSetsState,
  type ColumnSettingsByName,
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
/** Panel state key of the column settings that apply in every set. */
const COLUMN_SETTINGS_KEY = "column-settings";

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

const isColumnSet = (value: unknown): value is ColumnSet =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as ColumnSet).name === "string" &&
  isStringArray((value as ColumnSet).columns) &&
  isStringArray((value as ColumnSet).savedColumns);

/**
 * The panel's column sets, which one it shows, and its column settings, as
 * saved with the panel.
 */
export const useSavedColumnSets = ({ load }: PanelState): ColumnSetsState =>
  useMemo(() => {
    const activeColumnSet = load?.(ACTIVE_COLUMN_SET_KEY);
    const columnSets = load?.(COLUMN_SETS_KEY);
    const columnSettings = load?.(COLUMN_SETTINGS_KEY);
    return {
      activeColumnSet:
        typeof activeColumnSet === "string" ? activeColumnSet : undefined,
      columnSets: Array.isArray(columnSets)
        ? columnSets.filter(isColumnSet)
        : [],
      ...(columnSettings && typeof columnSettings === "object"
        ? { columnSettings: columnSettings as ColumnSettingsByName }
        : {}),
    };
  }, [load]);

export interface ColumnSetsHookProps {
  columnModel: ColumnModel;
  defaultColumnSets: ColumnSetsState;
  panelState: PanelState;
}

/**
 * The panel's column sets, which one it shows, and its column settings,
 * kept with the panel.
 */
export const useColumnSets = ({
  columnModel,
  defaultColumnSets,
  panelState: { save },
}: ColumnSetsHookProps) => {
  const handleChange = useCallback<ColumnSetsChangeHandler>(
    ({ activeColumnSet, columnSets, columnSettings }) => {
      save?.(activeColumnSet, ACTIVE_COLUMN_SET_KEY);
      save?.(columnSets, COLUMN_SETS_KEY);
      save?.(columnSettings, COLUMN_SETTINGS_KEY);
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
