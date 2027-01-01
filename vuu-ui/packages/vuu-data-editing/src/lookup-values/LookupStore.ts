import type {
  DataSource,
  DataSourceRow,
  DataSourceSubscribeCallback,
} from "@vuu-ui/vuu-data-types";
import type { VuuTable } from "@vuu-ui/vuu-protocol-types";
import type { DataSourceConstructor } from "@vuu-ui/core";
import { metadataKeys, Range } from "@vuu-ui/vuu-utils";

const { IDX } = metadataKeys;

/** Rows requested before the size of the lookup table is known. */
const INITIAL_ROW_COUNT = 100;
/** Lookup tables are expected to be small; larger ones are cut to this. */
export const MAX_LOOKUP_ROWS = 1000;
/** How long an unused lookup stays subscribed, in case it is used again. */
export const RELEASE_DELAY = 1000;

export interface LookupSpec {
  columns: readonly string[];
  filter?: string;
  table: VuuTable;
}

export interface LookupSnapshot {
  /** The columns of each row, as confirmed by the subscription. */
  columns?: string[];
  error?: Error;
  loading: boolean;
  rows: readonly DataSourceRow[];
}

export const LOADING_SNAPSHOT: LookupSnapshot = { loading: true, rows: [] };

interface LookupEntry {
  dataSource: DataSource;
  listeners: Set<() => void>;
  refCount: number;
  releaseTimer?: ReturnType<typeof setTimeout>;
  /** Rows in index order; an update replaces rows by index. */
  rows: DataSourceRow[];
  /** The number of rows loaded, once the size of the table is known. */
  rowCount?: number;
  snapshot: LookupSnapshot;
}

/**
 * One store per data source constructor, so local and remote data never
 * share an entry.
 */
const stores = new WeakMap<DataSourceConstructor, Map<string, LookupEntry>>();

const getStore = (VuuDataSource: DataSourceConstructor) => {
  let store = stores.get(VuuDataSource);
  if (store === undefined) {
    store = new Map();
    stores.set(VuuDataSource, store);
  }
  return store;
};

export const lookupKey = ({ columns, filter = "", table }: LookupSpec) =>
  `${table.module}:${table.table}|${columns.join(",")}|${filter}`;

const publish = (entry: LookupEntry, snapshot: Partial<LookupSnapshot>) => {
  entry.snapshot = { ...entry.snapshot, ...snapshot };
  entry.listeners.forEach((listener) => listener());
};

const createEntry = (
  VuuDataSource: DataSourceConstructor,
  { columns, filter, table }: LookupSpec,
): LookupEntry => {
  const dataSource = new VuuDataSource({
    columns: [...columns],
    filterSpec: filter ? { filter } : undefined,
    table,
  });

  const entry: LookupEntry = {
    dataSource,
    listeners: new Set(),
    refCount: 0,
    rows: [],
    snapshot: LOADING_SNAPSHOT,
  };

  let warnedTooLarge = false;
  const fail = (error: Error) => publish(entry, { error, loading: false });

  const handleMessage: DataSourceSubscribeCallback = (message) => {
    if (message.type === "subscribed") {
      entry.snapshot = { ...entry.snapshot, columns: message.columns };
    } else if (message.type === "viewport-clear") {
      entry.rows = [];
      publish(entry, { rows: [] });
    } else if (message.type === "viewport-update") {
      const { rows, size } = message;
      if (size !== undefined) {
        entry.rowCount = Math.min(size, MAX_LOOKUP_ROWS);
        if (size > MAX_LOOKUP_ROWS && !warnedTooLarge) {
          warnedTooLarge = true;
          console.warn(
            `[LookupStore] lookup table ${table.table} has ${size} rows, only ${MAX_LOOKUP_ROWS} are loaded`,
          );
        }
        if (entry.rowCount > dataSource.range.to) {
          dataSource.range = Range(0, entry.rowCount);
        }
      }
      rows?.forEach((row) => {
        entry.rows[row[IDX]] = row;
      });
      if (entry.rowCount !== undefined) {
        entry.rows.length = Math.min(entry.rows.length, entry.rowCount);
      }
      if (rows !== undefined || size === 0) {
        publish(entry, {
          loading: false,
          rows: entry.rows.filter((row) => row !== undefined),
        });
      }
    } else if (message.type === "subscribe-failed") {
      fail(
        new Error(
          `[LookupStore] subscription to ${table.table} failed: ${message.msg}`,
        ),
      );
    }
  };

  dataSource
    .subscribe({ range: Range(0, INITIAL_ROW_COUNT) }, handleMessage)
    .catch((cause) =>
      fail(cause instanceof Error ? cause : new Error(String(cause))),
    );

  return entry;
};

/**
 * Registers a listener for a lookup, subscribing to the lookup table if no
 * one else is using it. Returns the function that releases it. The table is
 * unsubscribed a short time after its last listener is released.
 */
export const retainLookup = (
  VuuDataSource: DataSourceConstructor,
  spec: LookupSpec,
  listener: () => void,
) => {
  const store = getStore(VuuDataSource);
  const key = lookupKey(spec);
  let entry = store.get(key);
  if (entry === undefined) {
    entry = createEntry(VuuDataSource, spec);
    store.set(key, entry);
  }
  clearTimeout(entry.releaseTimer);
  entry.refCount += 1;
  entry.listeners.add(listener);

  const retained = entry;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    retained.listeners.delete(listener);
    retained.refCount -= 1;
    if (retained.refCount === 0) {
      retained.releaseTimer = setTimeout(() => {
        if (retained.refCount === 0 && store.get(key) === retained) {
          store.delete(key);
          retained.dataSource.unsubscribe();
        }
      }, RELEASE_DELAY);
    }
  };
};

export const getLookupSnapshot = (
  VuuDataSource: DataSourceConstructor,
  spec: LookupSpec,
): LookupSnapshot =>
  stores.get(VuuDataSource)?.get(lookupKey(spec))?.snapshot ?? LOADING_SNAPSHOT;
