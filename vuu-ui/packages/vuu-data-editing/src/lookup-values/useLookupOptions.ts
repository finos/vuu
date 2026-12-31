import type { DataSourceRow } from "@vuu-ui/vuu-data-types";
import type { VuuRowDataItemType, VuuTable } from "@vuu-ui/vuu-protocol-types";
import { useMemo } from "react";
import { useLookupRows } from "./useLookupRows";
import {
  lookupOptionsFromRows,
  type LookupOption,
  type OptionMap,
} from "./lookup-utils";

const DATA_ROW_COLUMN_OFFSET = 10;

export type LookupRow = Readonly<Record<string, VuuRowDataItemType>>;

export interface LookupOptionsHookProps<T = LookupOption> {
  /** @default true */
  enabled?: boolean;
  /** The lookup table. */
  table?: VuuTable;
  /**
   * Maps rows to `LookupOption` (`{ value, label, metadata }`). Either
   * `optionMap` or `columns` plus `mapRow` is required.
   */
  optionMap?: OptionMap;
  /** Columns to subscribe to. Defaults to the columns named in `optionMap`. */
  columns?: readonly string[];
  /** Maps a row (column name to value) to an option. Overrides `optionMap`. */
  mapRow?: (row: LookupRow) => T;
  /** A Vuu filter expression, e.g. `ccy = "EUR"`. */
  filter?: string;
  /** @default 100 */
  maxRows?: number;
}

export interface LookupOptionsHookResult<T> {
  options: T[];
  loading: boolean;
  error?: Error;
}

const rowToRecord = (columns: string[], row: DataSourceRow): LookupRow =>
  Object.fromEntries(
    columns.map((column, i) => [column, row[i + DATA_ROW_COLUMN_OFFSET]]),
  ) as LookupRow;

/**
 * Maps the rows of a (typically small) lookup table to options, e.g. for a
 * dropdown. Unlike `useLookupValues`, this supports any row mapping, a filter
 * and a row limit, and reports `loading` and `error`. Every caller with the
 * same table, columns and filter shares one subscription, and the options
 * follow changes to the lookup table.
 *
 * Pass stable (memoized) values for `optionMap`, `columns` and `mapRow`.
 */
export const useLookupOptions = <T = LookupOption>({
  columns: columnsProp,
  enabled = true,
  filter,
  mapRow,
  maxRows = 100,
  optionMap,
  table,
}: LookupOptionsHookProps<T>): LookupOptionsHookResult<T> => {
  const columns = useMemo<string[]>(() => {
    if (columnsProp) {
      return [...columnsProp];
    } else if (optionMap) {
      return [
        optionMap.value,
        optionMap.label,
        ...(optionMap.additionalFields ?? []),
      ];
    }
    return [];
  }, [columnsProp, optionMap]);

  const hasMapping = mapRow !== undefined || optionMap !== undefined;
  const {
    columns: subscribedColumns,
    error,
    loading,
    rows,
  } = useLookupRows({
    columns,
    enabled: enabled && hasMapping,
    filter,
    table,
  });

  return useMemo<LookupOptionsHookResult<T>>(() => {
    if (!enabled || !table || columns.length === 0) {
      return { loading: false, options: [] };
    } else if (!hasMapping) {
      return {
        error: new Error(
          "[useLookupOptions] either optionMap or mapRow must be provided",
        ),
        loading: false,
        options: [],
      };
    } else if (error) {
      return { error, loading: false, options: [] };
    } else if (loading || subscribedColumns === undefined) {
      return { loading: true, options: [] };
    }
    try {
      const limitedRows = rows.slice(0, maxRows);
      const options = mapRow
        ? limitedRows.map((row) => mapRow(rowToRecord(subscribedColumns, row)))
        : (lookupOptionsFromRows(
            subscribedColumns,
            limitedRows,
            optionMap as OptionMap,
          ) as T[]);
      return { loading: false, options };
    } catch (cause) {
      return {
        error: cause instanceof Error ? cause : new Error(String(cause)),
        loading: false,
        options: [],
      };
    }
  }, [
    columns,
    enabled,
    error,
    hasMapping,
    loading,
    mapRow,
    maxRows,
    optionMap,
    rows,
    subscribedColumns,
    table,
  ]);
};
