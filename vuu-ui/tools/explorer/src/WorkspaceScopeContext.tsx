import { createContext, useContext, useSyncExternalStore } from "react";
import type {
  ScopedWorkspacePersistenceService,
  WorkspaceScope,
} from "./scopedWorkspacePersistence";

export interface WorkspaceScopeContextValue {
  /** The application whose workspaces are shown. */
  app: string;
  /** The environment signed in to. */
  environment: string;
  service: ScopedWorkspacePersistenceService;
}

export const WorkspaceScopeContext = createContext<
  WorkspaceScopeContextValue | undefined
>(undefined);

const noSubscription = () => () => undefined;

/**
 * Where each workspace is kept, and a way to move it: for the app in every
 * environment, or for this environment only. Undefined when workspaces
 * can't be kept per environment.
 */
export const useWorkspaceScope = () => {
  const context = useContext(WorkspaceScopeContext);
  useSyncExternalStore(
    context?.service.subscribe ?? noSubscription,
    () => context?.service.version ?? 0,
  );
  if (!context?.service.hasEnvironment) {
    return undefined;
  }
  const { app, environment, service } = context;
  return {
    app,
    environment,
    scopeOf: (id: string) => service.scopeOf(id),
    setScope: (id: string, scope: WorkspaceScope) =>
      service.setScope(id, scope),
  };
};
