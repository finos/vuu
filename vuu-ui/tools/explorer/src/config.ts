import { type SavedFilters, toSavedFilters } from "./savedFilters";

/** A Vuu server the app can sign in to. */
export interface ExplorerServer {
  /**
   * The application the Vuu server serves. Its servers in every environment
   * have the same tables, so workspaces can be shared between them. Default
   * the websocket's host.
   */
  app: string;
  /** The environment the Vuu server is deployed in, e.g. uat. */
  environment?: string;
  /**
   * How users sign in: `vuu-login`, with a username and password; or
   * `keycloak`, through Keycloak.
   */
  auth: "vuu-login" | "keycloak";
  /**
   * Where a username and password, or a Keycloak token, are exchanged for a
   * Vuu auth token.
   */
  restfulUrl: string;
  /**
   * For keycloak auth: the HTTP method that sends the Keycloak token to
   * restfulUrl. Default GET.
   */
  restfulMethod?: "GET" | "POST";
  /** Identifies the server among those listed; vuu-explorer uses its index. */
  id: string;
  /** For keycloak auth: the Keycloak client. Default vuu-portal. */
  authClientId?: string;
  /** For keycloak auth: the Keycloak realm. Default vuu. */
  authRealm?: string;
  /** For keycloak auth: the Keycloak server. */
  authUrl?: string;
  /** The Vuu server's name, to show. */
  label?: string;
  /**
   * Saved filters for the server's tables, by table (`<module>:<table>`),
   * added to the user's saved filters the first time each is listed.
   */
  savedFilters?: SavedFilters;
  /** The Vuu server's websocket. */
  websocketUrl: string;
  /**
   * The Vuu websocket to show, when the app connects to it through a proxy
   * (websocketUrl is then the proxy's).
   */
  vuuWebsocketUrl?: string;
}

export interface ExplorerConfig {
  /** The Vuu servers users choose from, in the order to list them. */
  servers: ExplorerServer[];
}

/** A websocket url, or a path of this page's server, as a websocket url. */
const toWebsocketUrl = (urlOrPath: string) =>
  urlOrPath.startsWith("/")
    ? `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}${urlOrPath}`
    : urlOrPath;

const asString = (value: unknown) =>
  typeof value === "string" ? value : undefined;

/** A url's host, or the url itself when it has none. */
const hostOf = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};

const toServer = (
  value: Record<string, unknown>,
  id: string,
): ExplorerServer => {
  const websocketUrl = toWebsocketUrl(
    asString(value.websocketUrl) ?? "/websocket",
  );
  const vuuWebsocketUrl = asString(value.vuuWebsocketUrl);
  return {
    app: asString(value.app) ?? hostOf(vuuWebsocketUrl ?? websocketUrl),
    environment: asString(value.environment),
    auth: value.auth === "keycloak" ? "keycloak" : "vuu-login",
    restfulUrl: asString(value.restfulUrl) ?? "/api/authn",
    restfulMethod:
      value.restfulMethod === "POST" || value.restfulMethod === "GET"
        ? value.restfulMethod
        : undefined,
    id,
    authClientId: asString(value.authClientId),
    authRealm: asString(value.authRealm),
    authUrl: asString(value.authUrl),
    label: asString(value.label),
    savedFilters: toSavedFilters(value.savedFilters),
    websocketUrl,
    vuuWebsocketUrl,
  };
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Reads config.json, served alongside the app. vuu-explorer lists its Vuu
 * servers in `vuuServers`; an exported app's config.json describes one
 * server at the top level. auth defaults to vuu-login, and the Vuu urls to
 * the same-origin paths /api/authn and /websocket.
 */
export const loadConfig = async (): Promise<ExplorerConfig> => {
  const response = await fetch("config.json");
  const config: unknown = response.ok ? await response.json() : {};
  const json = isObject(config) ? config : {};
  const listed = Array.isArray(json.vuuServers)
    ? json.vuuServers.filter(isObject)
    : [];
  return {
    servers:
      listed.length > 0
        ? listed.map((server, index) =>
            toServer(server, asString(server.id) ?? String(index)),
          )
        : [toServer(json, "0")],
  };
};

/** The server's name, to show: its label, or "<app> (<environment>)". */
export const serverName = ({ app, environment, label }: ExplorerServer) =>
  label ?? (environment ? `${app} (${environment})` : app);
