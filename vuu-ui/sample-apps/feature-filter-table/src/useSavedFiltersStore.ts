import { type JsonValue, usePersistedState } from "@vuu-ui/core";
import { useMemo } from "react";

const SAVED_FILTERS_KEY = "filters";

export interface SavedFiltersStore {
  load: () => unknown;
  save: (savedFilters: unknown) => void;
}

/**
 * Where the user's named filters are saved: in the application's saved state
 * (@vuu-ui/core). Without application state, they are not saved.
 */
export const useSavedFiltersStore = (): SavedFiltersStore => {
  const persistedState = usePersistedState();

  return useMemo(
    () => ({
      load: () => persistedState.load(SAVED_FILTERS_KEY),
      save: (savedFilters) =>
        persistedState.save(savedFilters as JsonValue, SAVED_FILTERS_KEY),
    }),
    [persistedState],
  );
};
