import {
  validateWorkspaceSnapshotV1,
  type WorkspaceSnapshotV1,
} from "@vuu-ui/core/workspace";
import { type SavedFilters, toSavedFilters } from "./savedFilters";
import { VUU_TABLE_COMPONENT_TYPE } from "./vuuTableComponentType";

export const WORKSPACE_LINK_VERSION = 1;

/** A workspace, with the saved filters of its tables, to open from a link. */
export interface WorkspaceLink {
  readonly version: typeof WORKSPACE_LINK_VERSION;
  /** The application the workspace's tables belong to. */
  readonly app?: string;
  readonly name: string;
  readonly snapshot: WorkspaceSnapshotV1;
  /** The saved filters of the workspace's tables, by table. */
  readonly filters?: SavedFilters;
}

/** The url fragment's parameter that holds the link. */
const LINK_PARAM = "workspace";
/** Where a link opened before sign-in waits, for the browser tab. */
const PENDING_LINK_KEY = "vuu-explorer:workspace-link";

export class WorkspaceLinkError extends Error {
  override name = "WorkspaceLinkError";
}

const toBase64Url = (bytes: Uint8Array) => {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
};

const fromBase64Url = (text: string) => {
  const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
};

const transform = async (
  bytes: Uint8Array,
  stream: CompressionStream | DecompressionStream,
) =>
  new Uint8Array(
    await new Response(
      new Blob([bytes as BlobPart]).stream().pipeThrough(stream),
    ).arrayBuffer(),
  );

/** The tables of the workspace's table panels, as `<module>:<table>`. */
export const workspaceTables = (snapshot: WorkspaceSnapshotV1) => {
  const tables = new Set<string>();
  for (const { settings, type } of snapshot.layout.components) {
    if (type !== VUU_TABLE_COMPONENT_TYPE) continue;
    const { module, table } = (settings ?? {}) as Record<string, unknown>;
    if (typeof module === "string" && typeof table === "string") {
      tables.add(`${module}:${table}`);
    }
  }
  return tables;
};

/** The saved filters of the workspace's tables. */
export const workspaceFilters = (
  snapshot: WorkspaceSnapshotV1,
  saved: SavedFilters,
): SavedFilters | undefined => {
  const filters: SavedFilters = {};
  for (const table of workspaceTables(snapshot)) {
    if (saved[table]?.length) filters[table] = saved[table];
  }
  return Object.keys(filters).length > 0 ? filters : undefined;
};

/** The link, compressed, for a url. */
export const encodeWorkspaceLink = async (link: WorkspaceLink) =>
  toBase64Url(
    await transform(
      new TextEncoder().encode(JSON.stringify(link)),
      new CompressionStream("deflate-raw"),
    ),
  );

/** The link from encodeWorkspaceLink; throws WorkspaceLinkError. */
export const decodeWorkspaceLink = async (
  data: string,
): Promise<WorkspaceLink> => {
  let json: unknown;
  try {
    json = JSON.parse(
      new TextDecoder().decode(
        await transform(
          fromBase64Url(data),
          new DecompressionStream("deflate-raw"),
        ),
      ),
    );
  } catch {
    throw new WorkspaceLinkError("The link is incomplete or damaged.");
  }
  if (typeof json !== "object" || json === null || Array.isArray(json)) {
    throw new WorkspaceLinkError("The link holds no workspace.");
  }
  const { app, filters, name, snapshot, version } = json as Record<
    string,
    unknown
  >;
  if (version !== WORKSPACE_LINK_VERSION) {
    throw new WorkspaceLinkError(
      "The link is from another version of Explorer.",
    );
  }
  if (typeof name !== "string" || name.trim() === "") {
    throw new WorkspaceLinkError("The link's workspace has no name.");
  }
  let validSnapshot: WorkspaceSnapshotV1;
  try {
    validSnapshot = validateWorkspaceSnapshotV1(snapshot);
  } catch {
    throw new WorkspaceLinkError("The link's workspace is not valid.");
  }
  return {
    version: WORKSPACE_LINK_VERSION,
    app: typeof app === "string" ? app : undefined,
    filters: toSavedFilters(filters),
    name: name.trim(),
    snapshot: validSnapshot,
  };
};

/** A url of this page that opens the link. */
export const workspaceLinkUrl = async (
  link: WorkspaceLink,
  location: Pick<Location, "origin" | "pathname" | "search"> = window.location,
) =>
  `${location.origin}${location.pathname}${location.search}#${LINK_PARAM}=${await encodeWorkspaceLink(link)}`;

/**
 * Moves a link in the page's url to session storage, to open once signed
 * in, and takes it out of the url, which sign-in (Keycloak's redirect back)
 * uses for its own.
 */
export const takeWorkspaceLinkFromUrl = () => {
  const params = new URLSearchParams(location.hash.slice(1));
  const data = params.get(LINK_PARAM);
  if (data === null) return;
  sessionStorage.setItem(PENDING_LINK_KEY, data);
  history.replaceState(
    history.state,
    "",
    `${location.pathname}${location.search}`,
  );
};

/** The link waiting to be opened, which is then no longer waiting. */
export const takePendingWorkspaceLink = () => {
  const data = sessionStorage.getItem(PENDING_LINK_KEY);
  sessionStorage.removeItem(PENDING_LINK_KEY);
  return data ?? undefined;
};
