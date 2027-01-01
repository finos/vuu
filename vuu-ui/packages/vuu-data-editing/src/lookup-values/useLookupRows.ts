import { useData } from "@vuu-ui/core";
import type { VuuTable } from "@vuu-ui/vuu-protocol-types";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  getLookupSnapshot,
  type LookupSnapshot,
  type LookupSpec,
  lookupKey,
  retainLookup,
} from "./LookupStore";

const IDLE_SNAPSHOT: LookupSnapshot = { loading: false, rows: [] };
const NO_SUBSCRIPTION = () => () => undefined;

export interface LookupRowsHookProps {
  columns: readonly string[];
  enabled?: boolean;
  filter?: string;
  table?: VuuTable;
}

/**
 * The rows of a lookup table. Every caller with the same table, columns and
 * filter shares one subscription, which stays live while any of them is
 * mounted.
 */
export const useLookupRows = ({
  columns,
  enabled = true,
  filter,
  table,
}: LookupRowsHookProps): LookupSnapshot => {
  const { VuuDataSource } = useData();
  const lookupTable = enabled && columns.length > 0 ? table : undefined;
  const key = lookupTable
    ? lookupKey({ columns, filter, table: lookupTable })
    : undefined;

  // The spec changes only when its key does, so callers need not memoise.
  // biome-ignore lint/correctness/useExhaustiveDependencies: key captures columns, filter and table
  const spec = useMemo<LookupSpec | undefined>(
    () =>
      lookupTable
        ? { columns: [...columns], filter, table: lookupTable }
        : undefined,
    [key],
  );

  const subscribe = useCallback(
    (listener: () => void) =>
      spec ? retainLookup(VuuDataSource, spec, listener) : NO_SUBSCRIPTION(),
    [VuuDataSource, spec],
  );
  const getSnapshot = useCallback(
    () => (spec ? getLookupSnapshot(VuuDataSource, spec) : IDLE_SNAPSHOT),
    [VuuDataSource, spec],
  );

  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return spec ? snapshot : IDLE_SNAPSHOT;
};
