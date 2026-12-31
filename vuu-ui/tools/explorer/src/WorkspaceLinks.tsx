import { useApplicationState } from "@vuu-ui/core";
import {
  useOptionalWorkspacePersistenceService,
  useWorkspace,
} from "@vuu-ui/core/workspace";
import { useNotifications } from "@vuu-ui/vuu-notifications";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { loadSavedFilters, saveSavedFilters } from "./savedFilters";
import {
  decodeWorkspaceLink,
  takePendingWorkspaceLink,
  takeWorkspaceLinkFromUrl,
  WORKSPACE_LINK_VERSION,
  WorkspaceLinkError,
  workspaceFilters,
  workspaceLinkUrl,
} from "./workspaceLink";
import { availableName } from "./workspaceNames";

interface WorkspaceLinksContextValue {
  /**
   * Copies a link to the workspace, with the saved filters of its tables,
   * to the clipboard.
   */
  copyLink: (definitionId: string, name: string) => Promise<void>;
}

const WorkspaceLinksContext = createContext<
  WorkspaceLinksContextValue | undefined
>(undefined);

/** Copy link for a workspace, inside WorkspaceLinks; otherwise undefined. */
export const useWorkspaceLinks = () => useContext(WorkspaceLinksContext);

export interface WorkspaceLinksProps {
  /** The application of the Vuu server signed in to. */
  app?: string;
  children: ReactNode;
}

/**
 * Workspace links: copies a link to a workspace and, once workspaces have
 * loaded, opens the link the page was opened with, as a new workspace,
 * renamed if the name is taken, with the link's saved filters added to the
 * user's (keeping any of the same name).
 */
export const WorkspaceLinks = ({ app, children }: WorkspaceLinksProps) => {
  const { controllers, createWorkspace, namedWorkspaces, status } =
    useWorkspace();
  const service = useOptionalWorkspacePersistenceService();
  const store = useApplicationState();
  const { showNotification } = useNotifications();
  const ready = status !== "loading";
  // The workspace names when a link opens, not when the listener was added.
  const namedWorkspacesRef = useRef(namedWorkspaces);
  namedWorkspacesRef.current = namedWorkspaces;

  const openPendingLink = useCallback(() => {
    const data = takePendingWorkspaceLink();
    if (!data) return;
    const open = async () => {
      const link = await decodeWorkspaceLink(data);
      if (link.filters) {
        await store.ready;
        saveSavedFilters(store, link.filters);
      }
      const name = availableName(
        link.name,
        namedWorkspacesRef.current.map((workspace) => workspace.name),
      );
      await createWorkspace(name, link.snapshot);
      const otherApp = link.app && app && link.app !== app;
      showNotification({
        content: otherApp
          ? `${name} was shared from ${link.app}: tables it shows may not be on this server.`
          : `${name} is now one of your workspaces.`,
        header: "Workspace opened from link",
        status: otherApp ? "warning" : "success",
        type: "toast",
      });
    };
    // A workspace that can't be created is reported by the WorkspaceProvider.
    open().catch((error: unknown) => {
      if (error instanceof WorkspaceLinkError) {
        showNotification({
          content: error.message,
          header: "Couldn't open the workspace link",
          status: "error",
          type: "toast",
        });
      }
    });
  }, [app, createWorkspace, showNotification, store]);

  // A link the page was opened with, then any pasted into the address bar
  // of the open page, which changes only its fragment.
  useEffect(() => {
    if (!ready) return;
    openPendingLink();
    const handleHashChange = () => {
      takeWorkspaceLinkFromUrl();
      openPendingLink();
    };
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, [openPendingLink, ready]);

  const copyLink = useCallback(
    async (definitionId: string, name: string) => {
      try {
        // An open workspace, as it is now; otherwise as saved.
        const snapshot =
          controllers.find(
            (controller) => controller.definitionId === definitionId,
          )?.snapshot ??
          (await service?.loadNamedWorkspaceDefinition(definitionId))?.snapshot;
        if (!snapshot) {
          throw new Error(`Workspace "${name}" was not found`);
        }
        await store.ready;
        const url = await workspaceLinkUrl({
          app,
          filters: workspaceFilters(snapshot, loadSavedFilters(store)),
          name,
          snapshot,
          version: WORKSPACE_LINK_VERSION,
        });
        await navigator.clipboard.writeText(url);
        showNotification({
          content: `Anyone who opens it gets their own copy of ${name}, with the saved filters of its tables.`,
          header: "Link copied",
          status: "success",
          type: "toast",
        });
      } catch (error: unknown) {
        showNotification({
          content: error instanceof Error ? error.message : String(error),
          header: "Couldn't copy the workspace link",
          status: "error",
          type: "toast",
        });
      }
    },
    [app, controllers, service, showNotification, store],
  );

  const value = useMemo(() => ({ copyLink }), [copyLink]);

  return (
    <WorkspaceLinksContext.Provider value={value}>
      {children}
    </WorkspaceLinksContext.Provider>
  );
};
