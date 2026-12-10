import { exchangeVuuToken, KeycloakAuthHandler } from "@vuu-ui/core";
import { ConnectionManager } from "@vuu-ui/vuu-data-remote";
import type { ExplorerServer } from "./config";
import { checkKeycloakClient } from "./keycloakClientCheck";

const DEFAULT_CLIENT_ID = "vuu-portal";
const DEFAULT_REALM = "vuu";

/**
 * Checks that Keycloak accepts the client, realm and this page as the
 * redirect uri; signs in through Keycloak, which redirects the browser to
 * Keycloak and back the first time; exchanges the Keycloak token for a Vuu
 * token at authUrl; and connects to the Vuu server with it.
 */
export const createKeycloakSignIn = ({
  authUrl,
  id,
  keycloakClientId,
  keycloakRealm,
  keycloakUrl,
  websocketUrl,
}: ExplorerServer) => {
  const authHandler = keycloakUrl
    ? new KeycloakAuthHandler({
        authUrl: keycloakUrl,
        clientId: keycloakClientId,
        realm: keycloakRealm,
        restUrl: authUrl,
        websocketUrl,
      })
    : undefined;

  /** Resolves to the Vuu user name once connected. */
  const signIn = async () => {
    if (!authHandler || !keycloakUrl) {
      throw Error("config.json: keycloak auth needs keycloakUrl");
    }
    await checkKeycloakClient(id, {
      clientId: keycloakClientId ?? DEFAULT_CLIENT_ID,
      keycloakUrl,
      realm: keycloakRealm ?? DEFAULT_REALM,
      // Where KeycloakAuthHandler asks Keycloak to send the browser back to.
      redirectUri: location.origin + location.pathname,
    });
    await authHandler.authenticate();
    const { token, user } = await exchangeVuuToken(
      await authHandler.getIdentityToken(),
      { connectionId: "vuu", restUrl: authUrl, websocketUrl },
    );
    const status = await ConnectionManager.connect(
      { token, url: websocketUrl },
      true,
    );
    if (status !== "connected") {
      throw Error(`Unable to connect to ${websocketUrl}: ${status}`);
    }
    return user.userName;
  };

  const logout = async () => {
    ConnectionManager.disconnect();
    await authHandler?.logout();
  };

  return { logout, signIn };
};
