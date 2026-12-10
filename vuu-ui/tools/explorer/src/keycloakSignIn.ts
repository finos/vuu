import { exchangeVuuToken, KeycloakAuthHandler } from "@vuu-ui/core";
import { ConnectionManager } from "@vuu-ui/vuu-data-remote";
import type { ExplorerServer } from "./config";
import { checkKeycloakClient } from "./keycloakClientCheck";

const DEFAULT_CLIENT_ID = "vuu-portal";
const DEFAULT_REALM = "vuu";

/** The Keycloak a server signs in with: its url, realm and client. */
const keycloakOf = ({
  authClientId = DEFAULT_CLIENT_ID,
  authRealm = DEFAULT_REALM,
  authUrl = "",
}: ExplorerServer) =>
  `${authUrl.replace(/\/+$/, "")} ${authRealm} ${authClientId}`;

/**
 * The Keycloak this page has signed in with. keycloak-js signs in to one
 * Keycloak per page, so another needs a fresh page.
 */
let keycloakInUse: string | undefined;

/**
 * Whether this page can sign in to `server` without reloading: it doesn't
 * use Keycloak, or uses the Keycloak this page signed in with, or this page
 * hasn't signed in with Keycloak yet.
 */
export const canSignInHere = (server: ExplorerServer) =>
  server.auth !== "keycloak" ||
  keycloakInUse === undefined ||
  keycloakInUse === keycloakOf(server);

/**
 * Checks that Keycloak accepts the client, realm and this page as the
 * redirect uri; signs in through Keycloak, which redirects the browser to
 * Keycloak and back the first time; exchanges the Keycloak token for a Vuu
 * token at restfulUrl; and connects to the Vuu server with it.
 */
export const createKeycloakSignIn = (server: ExplorerServer) => {
  const {
    restfulMethod = "GET",
    restfulUrl,
    id,
    authClientId,
    authRealm,
    authUrl,
    websocketUrl,
  } = server;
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
    keycloakInUse = keycloakOf(server);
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

  /** Signs out of Keycloak, once the connection to Vuu is closed. */
  const logout = async () => {
    await authHandler?.logout();
  };

  return { logout, signIn };
};
