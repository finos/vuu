export interface ExplorerConfig {
  /** Where username and password are exchanged for a Vuu auth token. */
  authUrl: string;
  /** The Vuu server's websocket. */
  websocketUrl: string;
  /**
   * The Vuu websocket to show in the header, when the app connects to it
   * through a proxy (websocketUrl is then the proxy's). vuu-explorer adds it
   * to the config.json it serves.
   */
  vuuWebsocketUrl?: string;
}

const sameOriginWebsocketUrl = () =>
  `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/websocket`;

/**
 * Reads config.json, served alongside the app. Both urls are optional and
 * default to the same-origin paths the Explorer server proxies to the Vuu
 * server.
 */
export const loadConfig = async (): Promise<ExplorerConfig> => {
  const response = await fetch("config.json");
  const config: Partial<ExplorerConfig> = response.ok
    ? await response.json()
    : {};
  return {
    authUrl: config.authUrl ?? "/api/authn",
    websocketUrl: config.websocketUrl ?? sameOriginWebsocketUrl(),
    vuuWebsocketUrl: config.vuuWebsocketUrl,
  };
};
