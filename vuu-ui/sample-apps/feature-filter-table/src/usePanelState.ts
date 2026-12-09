import type { JsonValue } from "@vuu-ui/core";
import { useViewContext, type ViewDispatch } from "@vuu-ui/vuu-layout";
import {
  useOptionalWorkspacePersistentStateStore,
  type WorkspacePersistentStateStore,
} from "@vuu-ui/workspace";
import { useMemo } from "react";

export const FILTER_TABLE_COMPONENT_TYPE = "vuu-filter-table";
const SCHEMA_VERSION = 1;

type PanelStateValues = Record<string, unknown>;

export interface PanelState {
  dispatch?: ViewDispatch | null;
  id?: string;
  /** True when hosted in a @vuu-ui/workspace panel rather than a View. */
  inWorkspacePanel: boolean;
  /** Returns the value saved under `key`, or all saved values without one. */
  load?: <T = unknown>(key?: string) => T;
  save?: (state: unknown, key: string) => void;
  title?: string;
}

const isPanelStateValues = (value: unknown): value is PanelStateValues =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const loadPanelValues = (
  store: WorkspacePersistentStateStore,
  componentId: string,
): PanelStateValues | undefined => {
  const state = store.get(componentId);
  if (
    state?.componentType === FILTER_TABLE_COMPONENT_TYPE &&
    state.schemaVersion === SCHEMA_VERSION &&
    isPanelStateValues(state.value)
  ) {
    return state.value;
  }
};

const createWorkspacePanelState = (
  store: WorkspacePersistentStateStore,
  componentId: string,
  title?: string,
): PanelState => ({
  id: componentId,
  inWorkspacePanel: true,
  load: (<T>(key?: string) => {
    const values = loadPanelValues(store, componentId);
    return (key === undefined ? values : values?.[key]) as T;
  }) as PanelState["load"],
  save: (state, key) => {
    const values = { ...loadPanelValues(store, componentId) };
    if (state === undefined) {
      delete values[key];
    } else {
      // Workspace state must be strict JSON. Feature state, e.g. a data
      // source config, can hold undefined properties, which JSON drops.
      values[key] = JSON.parse(JSON.stringify(state));
    }
    store.update(componentId, {
      componentType: FILTER_TABLE_COMPONENT_TYPE,
      schemaVersion: SCHEMA_VERSION,
      value: values as JsonValue,
    });
  },
  title,
});

/**
 * The id, title and saved state of the panel hosting the feature. Inside a
 * @vuu-ui/workspace panel (when the host passes `componentId`), state is
 * saved with the workspace. Otherwise it comes from the enclosing vuu-layout
 * View.
 */
export const usePanelState = (
  componentId?: string,
  title?: string,
): PanelState => {
  const viewContext = useViewContext();
  const store = useOptionalWorkspacePersistentStateStore();
  return useMemo(
    () =>
      store && componentId
        ? createWorkspacePanelState(store, componentId, title)
        : { ...viewContext, inWorkspacePanel: false },
    [componentId, store, title, viewContext],
  );
};
