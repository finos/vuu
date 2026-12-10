export interface ExplorerConfig {
  /**
   * How users sign in: `vuu-login`, with a username and password; or
   * `keycloak`, through Keycloak.
   */
  auth: "vuu-login" | "keycloak";
  /**
   * Where a username and password, or a Keycloak token, are exchanged for a
   * Vuu auth token.
   */
  authUrl: string;
  /** For keycloak auth: the Keycloak client. Default vuu-portal. */
  keycloakClientId?: string;
  /** For keycloak auth: the Keycloak realm. Default vuu. */
  keycloakRealm?: string;
  /** For keycloak auth: the Keycloak server. */
  keycloakUrl?: string;
  /** The Vuu server's websocket. */
  websocketUrl: string;
  /**
   * The Vuu websocket to show in the header, when the app connects to it
   * through a proxy (websocketUrl is then the proxy's). vuu-explorer adds it
   * to the config.json it serves.
   */
  vuuWebsocketUrl?: string;
  /** The Vuu server's name, to show. vuu-explorer adds it to config.json. */
  vuuServerLabel?: string;
}

const sameOriginWebsocketUrl = () =>
  `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/websocket`;

/**
 * Reads config.json, served alongside the app. auth defaults to vuu-login.
 * Both Vuu urls are optional and default to the same-origin paths the
 * Explorer server proxies to the Vuu server.
 */
export const loadConfig = async (): Promise<ExplorerConfig> => {
  const response = await fetch("config.json");
  const config: Partial<ExplorerConfig> = response.ok
    ? await response.json()
    : {};
  return {
    auth: config.auth === "keycloak" ? "keycloak" : "vuu-login",
    authUrl: config.authUrl ?? "/api/authn",
    keycloakClientId: config.keycloakClientId,
    keycloakRealm: config.keycloakRealm,
    keycloakUrl: config.keycloakUrl,
    websocketUrl: config.websocketUrl ?? sameOriginWebsocketUrl(),
    vuuServerLabel: config.vuuServerLabel,
    vuuWebsocketUrl: config.vuuWebsocketUrl,
  };
};
