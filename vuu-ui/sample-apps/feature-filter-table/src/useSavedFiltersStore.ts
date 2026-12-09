import { type JsonValue, usePersistedState } from "@vuu-ui/core";
import { WorkspaceContext } from "@vuu-ui/vuu-utils";
import { useCallback, useContext } from "react";

const SAVED_FILTERS_KEY = "filters";

export interface SavedFiltersStore {
  load: () => unknown;
  save: (savedFilters: unknown) => void;
}

/**
 * Where the user's named filters are saved: inside a @vuu-ui/workspace panel,
 * in the application's saved state (@vuu-ui/core); otherwise in the vuu-shell
 * application settings.
 */
export const useSavedFiltersStore = (
  inWorkspacePanel: boolean,
): SavedFiltersStore => {
  const persistedState = usePersistedState();
  const { getApplicationSettings, saveApplicationSettings } =
    useContext(WorkspaceContext);

  const load = useCallback(
    () =>
      inWorkspacePanel
        ? persistedState.load(SAVED_FILTERS_KEY)
        : getApplicationSettings(SAVED_FILTERS_KEY),
    [getApplicationSettings, inWorkspacePanel, persistedState],
  );

  const save = useCallback(
    (savedFilters: unknown) => {
      if (inWorkspacePanel) {
        persistedState.save(savedFilters as JsonValue, SAVED_FILTERS_KEY);
      } else {
        saveApplicationSettings(
          savedFilters as Parameters<typeof saveApplicationSettings>[0],
          SAVED_FILTERS_KEY,
        );
      }
    },
    [inWorkspacePanel, persistedState, saveApplicationSettings],
  );

  return { load, save };
};
