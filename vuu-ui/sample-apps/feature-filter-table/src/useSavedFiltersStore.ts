import {
  type JsonValue,
  useOptionalApplicationState,
  usePersistedState,
} from "@vuu-ui/core";
import { WorkspaceContext } from "@vuu-ui/vuu-utils";
import { useContext, useMemo } from "react";

const SAVED_FILTERS_KEY = "filters";

export interface SavedFiltersStore {
  load: () => unknown;
  save: (savedFilters: unknown) => void;
}

/**
 * Where the user's named filters are saved: in the application's saved state
 * (@vuu-ui/core) if it has any, otherwise in the application settings of the
 * enclosing WorkspaceContext.
 */
export const useSavedFiltersStore = (): SavedFiltersStore => {
  const hasApplicationState = useOptionalApplicationState() !== undefined;
  const persistedState = usePersistedState();
  const { getApplicationSettings, saveApplicationSettings } =
    useContext(WorkspaceContext);

  return useMemo(
    () =>
      hasApplicationState
        ? {
            load: () => persistedState.load(SAVED_FILTERS_KEY),
            save: (savedFilters) =>
              persistedState.save(savedFilters as JsonValue, SAVED_FILTERS_KEY),
          }
        : {
            load: () => getApplicationSettings(SAVED_FILTERS_KEY),
            save: (savedFilters) =>
              saveApplicationSettings(
                savedFilters as Parameters<typeof saveApplicationSettings>[0],
                SAVED_FILTERS_KEY,
              ),
          },
    [
      getApplicationSettings,
      hasApplicationState,
      persistedState,
      saveApplicationSettings,
    ],
  );
};
