import type { ApplicationStateStore, JsonValue } from "@vuu-ui/core";
import { useEffect } from "react";

/** A saved filter: the filter's JSON, with its name. */
export type SavedFilter = { name: string } & Record<string, JsonValue>;

/**
 * Saved filters by table, `<module>:<table>`: what Explorer keeps in the
 * application state under FILTERS_KEY, and what config.json gives a server.
 */
export type SavedFilters = Record<string, SavedFilter[]>;

/** Where the filter table feature keeps the user's saved filters. */
export const FILTERS_KEY = "filters";
/**
 * The names of the config's filters already added to the user's, by table,
 * so that a filter the user deletes or renames isn't added again.
 */
export const SEEDED_FILTERS_KEY = "seeded-filters";

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isSavedFilter = (value: unknown): value is SavedFilter =>
  isObject(value) && typeof value.name === "string" && value.name !== "";

/** Saved filters from JSON, leaving out what isn't a named filter. */
export const toSavedFilters = (value: unknown): SavedFilters | undefined => {
  if (!isObject(value)) return undefined;
  const filters: SavedFilters = {};
  for (const [table, list] of Object.entries(value)) {
    if (Array.isArray(list)) {
      const named = list.filter(isSavedFilter);
      if (named.length > 0) filters[table] = named;
    }
  }
  return Object.keys(filters).length > 0 ? filters : undefined;
};

/**
 * Adds filters to saved filters, table by table, leaving out any whose
 * name the table has already: the saved filter is kept. Returns `saved`
 * itself when nothing is added.
 */
export const addSavedFilters = (
  saved: SavedFilters,
  filters: SavedFilters,
  include: (table: string, filter: SavedFilter) => boolean = () => true,
): SavedFilters => {
  let result = saved;
  for (const [table, list] of Object.entries(filters)) {
    const existing = result[table] ?? [];
    const names = new Set(existing.map(({ name }) => name));
    const added = list.filter(
      (filter) => !names.has(filter.name) && include(table, filter),
    );
    if (added.length > 0) {
      result = { ...result, [table]: existing.concat(added) };
    }
  }
  return result;
};

export interface SeedResult {
  filters: SavedFilters;
  seeded: Record<string, string[]>;
}

/**
 * The user's saved filters with the config's added, each the first time
 * it is listed: a filter already added once (by name, in `seeded`) isn't
 * added again, so one the user has deleted or renamed stays gone. A user's
 * filter of the same name is kept, and the config's counts as added.
 */
export const seedSavedFilters = (
  saved: SavedFilters,
  seeded: Record<string, string[]>,
  configured: SavedFilters,
): SeedResult => {
  const filters = addSavedFilters(
    saved,
    configured,
    (table, { name }) => !seeded[table]?.includes(name),
  );
  let nowSeeded = seeded;
  for (const [table, list] of Object.entries(configured)) {
    const names = seeded[table] ?? [];
    const unseen = list
      .map(({ name }) => name)
      .filter((name) => !names.includes(name));
    if (unseen.length > 0) {
      nowSeeded = { ...nowSeeded, [table]: names.concat(unseen) };
    }
  }
  return { filters, seeded: nowSeeded };
};

/** The saved filters in the application state. */
export const loadSavedFilters = (store: ApplicationStateStore) =>
  toSavedFilters(store.get(FILTERS_KEY)) ?? {};

/** Adds filters to the user's saved filters, keeping any of the same name. */
export const saveSavedFilters = (
  store: ApplicationStateStore,
  filters: SavedFilters,
) => {
  const saved = loadSavedFilters(store);
  const updated = addSavedFilters(saved, filters);
  if (updated !== saved) {
    store.set(FILTERS_KEY, updated);
  }
};

/**
 * Adds the server's configured saved filters to the user's, once the
 * application state has loaded.
 */
export const useSeedSavedFilters = (
  store: ApplicationStateStore,
  configured: SavedFilters | undefined,
) => {
  useEffect(() => {
    if (!configured) return;
    let current = true;
    store.ready.then(() => {
      if (!current) return;
      const saved = loadSavedFilters(store);
      const seeded = (store.get(SEEDED_FILTERS_KEY) ?? {}) as Record<
        string,
        string[]
      >;
      const result = seedSavedFilters(saved, seeded, configured);
      if (result.filters !== saved) {
        store.set(FILTERS_KEY, result.filters);
      }
      if (result.seeded !== seeded) {
        store.set(SEEDED_FILTERS_KEY, result.seeded);
      }
    });
    return () => {
      current = false;
    };
  }, [configured, store]);
};
