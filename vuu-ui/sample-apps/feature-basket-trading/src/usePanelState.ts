import {
  useOptionalWorkspacePersistentStateStore,
  WorkspacePersistentStateStore,
} from "@vuu-ui/workspace";
import { useMemo } from "react";

const COMPONENT_TYPE = "vuu-basket-trading";
const SCHEMA_VERSION = 1;

type PanelStateValues = Record<string, unknown>;

export interface PanelState {
  load: <T>(key: string) => T | undefined;
  save: (state: unknown, key: string) => void;
}

// Keeps state between mounts, for the life of the page.
const sessionStore = new WorkspacePersistentStateStore();

const createPanelState = (
  store: WorkspacePersistentStateStore,
  componentId: string,
): PanelState => {
  const getValues = () => {
    const state = store.get(componentId);
    if (
      state?.componentType === COMPONENT_TYPE &&
      state.schemaVersion === SCHEMA_VERSION
    ) {
      return state.value as PanelStateValues;
    }
  };
  return {
    load: <T>(key: string) => getValues()?.[key] as T | undefined,
    save: (state, key) =>
      store.update(componentId, {
        componentType: COMPONENT_TYPE,
        schemaVersion: SCHEMA_VERSION,
        // Saved state must be strict JSON. A table config can hold undefined
        // properties, which JSON drops.
        value: JSON.parse(JSON.stringify({ ...getValues(), [key]: state })),
      }),
  };
};

/**
 * The saved state of the feature. In a @vuu-ui/workspace panel (when the host
 * passes `componentId`) it is saved with the workspace. Otherwise it is kept
 * until the page is reloaded.
 */
export const usePanelState = (componentId?: string): PanelState => {
  const workspaceStore = useOptionalWorkspacePersistentStateStore();
  return useMemo(
    () =>
      workspaceStore && componentId
        ? createPanelState(workspaceStore, componentId)
        : createPanelState(sessionStore, componentId ?? COMPONENT_TYPE),
    [componentId, workspaceStore],
  );
};
