import { type JsonValue, usePersistedState } from "@vuu-ui/core";
import type { TableSchema } from "@vuu-ui/vuu-data-types";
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

/** Saved state key of the column sets of every table, by module:table. */
const COLUMN_SETS_KEY = "column-sets";
/** Panel state key of the name of the column set the panel shows. */
const ACTIVE_COLUMN_SET_KEY = "column-set";

type ColumnSetsByTable = Record<string, ColumnSet[]>;

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

const isColumnSet = (value: unknown): value is ColumnSet =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as ColumnSet).name === "string" &&
  isStringArray((value as ColumnSet).columns) &&
  isStringArray((value as ColumnSet).savedColumns);

const loadAll = (value: JsonValue | undefined): ColumnSetsByTable =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as unknown as ColumnSetsByTable)
    : {};

export interface ColumnSetsHookProps {
  columnModel: ColumnModel;
  panelState: PanelState;
  tableSchema: TableSchema;
}

/**
 * The column sets of the panel's table. The sets belong to the table, so
 * every panel showing it has them, and an edit to a set in one panel shows
 * in the others. Each panel keeps which set it shows.
 */
export const useColumnSets = ({
  columnModel,
  panelState: { load, save },
  tableSchema,
}: ColumnSetsHookProps) => {
  const persistedState = usePersistedState();
  const { module, table } = tableSchema.table;
  const tableKey = `${module}:${table}`;

  const loadColumnSets = useCallback(() => {
    const columnSets = loadAll(persistedState.load(COLUMN_SETS_KEY))[tableKey];
    return Array.isArray(columnSets) ? columnSets.filter(isColumnSet) : [];
  }, [persistedState, tableKey]);

  const defaultColumnSets = useMemo(() => {
    const activeColumnSet = load?.(ACTIVE_COLUMN_SET_KEY);
    return {
      activeColumnSet:
        typeof activeColumnSet === "string" ? activeColumnSet : undefined,
      columnSets: loadColumnSets(),
    };
  }, [load, loadColumnSets]);

  const handleChange = useCallback<ColumnSetsChangeHandler>(
    ({ activeColumnSet, columnSets }, reason) => {
      save?.(activeColumnSet, ACTIVE_COLUMN_SET_KEY);
      // Sets "updated" came from the saved state; don't write them back.
      if (reason !== "updated") {
        persistedState.save(
          {
            ...loadAll(persistedState.load(COLUMN_SETS_KEY)),
            [tableKey]: columnSets,
          } as unknown as JsonValue,
          COLUMN_SETS_KEY,
        );
      }
    },
    [persistedState, save, tableKey],
  );

  const columnSetModel = useColumnSetModel({
    columnModel,
    defaultColumnSets,
    onChange: handleChange,
  });

  // The set shown may have been edited in another panel since this one last
  // showed it.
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

  useEffect(
    () =>
      persistedState.subscribe(COLUMN_SETS_KEY, () =>
        columnSetModel.setColumnSets(loadColumnSets()),
      ),
    [columnSetModel, loadColumnSets, persistedState],
  );

  return columnSetModel;
};
