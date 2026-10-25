import { createContext, useContext, useMemo } from "react";
import type { CarryForwardReport } from "../persistence/ApplicationStateStore";
import type {
  SavedStateApplicationInfo,
  SavedStateWorkspaceInfo,
  SavedStateWorkspaceRef,
} from "./saved-state-model";
import type { SavedStateToastProps } from "./SavedStateToasts";

/**
 * An application whose saved state the dialog lists. Only the fields the
 * dialog needs, so a portal can pass its module descriptors as they are.
 */
export interface SavedStateApplicationDescriptor {
  id: number | string;
  /** Saved state is stored under this key unless `persistenceKey` is set. */
  clientIdentifier?: string;
  /** Overrides `clientIdentifier` as the saved-state key. */
  persistenceKey?: string;
  /** A disabled application is listed as unavailable. */
  enabled?: boolean;
  /**
   * Applications are grouped by the first segment of their location, e.g.
   * `/Trading/Baskets`, in the order the groups first appear.
   */
  navLocation?: string;
  title: string;
  /** Shown when `title` is empty. */
  name?: string;
  /** The version that runs now; saved state from earlier ones is "previous". */
  version?: number;
}

export interface SavedStateWorkspacesClearResult {
  cleared: readonly string[];
  failed: ReadonlyArray<{ id: string; error: Error }>;
}

/**
 * The portal's saved workspaces, registered by the workspace provider so
 * the Saved state dialog can list and clear them (§9.16). Workspaces are
 * saved by their own persistence service, not the portal's.
 */
export interface SavedStateWorkspaces {
  items: readonly SavedStateWorkspaceInfo[];
  /**
   * Resets personal copies of system workspaces to their default and
   * deletes named workspaces.
   */
  clear: (
    workspaces: readonly SavedStateWorkspaceRef[],
  ) => Promise<SavedStateWorkspacesClearResult>;
}

export interface SavedStateContextValue {
  /**
   * Lists saved workspaces in the dialog. Pass `undefined` to remove them,
   * e.g. when the workspace provider unmounts.
   */
  registerWorkspaces?: (workspaces: SavedStateWorkspaces | undefined) => void;
  /** Opens the Saved state dialog, scoped to one application if given (§9.4). */
  open: (applicationKey?: string) => void;
  /** The saved-state key of a registered module, if it has one. */
  applicationKeyForModule: (
    moduleId: SavedStateApplicationDescriptor["id"],
  ) => string | undefined;
  /** Shows a toast and announces it (§9.7). */
  notify: (toast: SavedStateToastProps) => void;
  /** Tells the user what wasn't carried forward to a new version (§5.4.7). */
  reportCarryForward: (report: CarryForwardReport) => void;
}

export const SavedStateContext = createContext<SavedStateContextValue | null>(
  null,
);

/** The key an application's saved state is stored under (§5.2). */
export const getApplicationKey = ({
  clientIdentifier,
  persistenceKey,
}: Pick<
  SavedStateApplicationDescriptor,
  "clientIdentifier" | "persistenceKey"
>) => persistenceKey || clientIdentifier || undefined;

/**
 * Applications as the dialog lists them, in navigation order: grouped by
 * their top-level navigation location.
 */
export const toSavedStateApplications = (
  applications: readonly SavedStateApplicationDescriptor[],
): SavedStateApplicationInfo[] => {
  const groups: string[] = [];
  const available = applications.filter(
    (module) => module.enabled !== false && getApplicationKey(module),
  );
  for (const { navLocation } of available) {
    const group = navLocation?.split("/").filter(Boolean)[0] ?? "";
    if (!groups.includes(group)) groups.push(group);
  }
  const groupOf = ({ navLocation }: SavedStateApplicationDescriptor) =>
    groups.indexOf(navLocation?.split("/").filter(Boolean)[0] ?? "");
  return available
    .map((module, index) => ({ module, index }))
    .sort((a, b) => groupOf(a.module) - groupOf(b.module) || a.index - b.index)
    .map(({ module }) => ({
      applicationKey: getApplicationKey(module) as string,
      title:
        module.title || module.name || (getApplicationKey(module) as string),
      version: module.version,
    }));
};

export const useOptionalSavedState = () => useContext(SavedStateContext);

const unavailable = {
  available: false,
  open: () => {
    console.warn(
      "[useSavedStateDialog] the Saved state dialog needs a SavedStateProvider",
    );
  },
};

/**
 * Opens the Saved state dialog from anywhere in the shell, e.g. from an
 * application's own "Reset view" action (§9.2). Outside a SavedStateProvider,
 * `available` is false and `open` does nothing.
 */
export const useSavedStateDialog = (): {
  available: boolean;
  open: (applicationKey?: string) => void;
} => {
  const context = useContext(SavedStateContext);
  return useMemo(
    () => (context ? { available: true, open: context.open } : unavailable),
    [context],
  );
};
