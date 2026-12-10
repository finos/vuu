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
 * token at restfulUrl; and connects to the Vuu server with it.
 */
export const createKeycloakSignIn = ({
  restfulMethod = "GET",
  restfulUrl,
  id,
  authClientId,
  authRealm,
  authUrl,
  websocketUrl,
}: ExplorerServer) => {
  const authHandler = authUrl
    ? new KeycloakAuthHandler({
        authUrl,
        clientId: authClientId,
        realm: authRealm,
        restUrl: restfulUrl,
        websocketUrl,
      })
    : undefined;

  /** Resolves to the Vuu user name once connected. */
  const signIn = async () => {
    if (!authHandler || !authUrl) {
      throw Error("config.json: keycloak auth needs authUrl");
    }
    await checkKeycloakClient(id, {
      clientId: authClientId ?? DEFAULT_CLIENT_ID,
      authUrl,
      realm: authRealm ?? DEFAULT_REALM,
      // Where KeycloakAuthHandler asks Keycloak to send the browser back to.
      redirectUri: location.origin + location.pathname,
    });
    await authHandler.authenticate();
    const { token, user } = await exchangeVuuToken(
      await authHandler.getIdentityToken(),
      {
        connectionId: "vuu",
        restMethod: restfulMethod,
        restUrl: restfulUrl,
        websocketUrl,
      },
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
