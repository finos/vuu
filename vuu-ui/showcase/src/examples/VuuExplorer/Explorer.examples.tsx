import { Text } from "@salt-ds/core";
import {
  IdentityProviderUnavailableError,
  VuuTokenExchangeError,
  type VuuTokenExchangeFailure,
} from "@vuu-ui/core";
import {
  type ExplorerServer,
  ExplorerShell,
  KeycloakClientError,
  type KeycloakClientFailure,
  KeycloakSignInPanel,
  LoginPanel,
  ServerField,
} from "@vuu-ui/explorer";
import { LocalDataSourceProvider } from "@vuu-ui/vuu-data-test";
import { useMemo, useState } from "react";

/**
 * Vuu Explorer on the showcase's local test tables: tables and saved layouts
 * in the side panel, tables dragged into workspace tabs. Workspaces and saved
 * layouts are kept in this browser's localStorage.
 *
 * tags=data-consumer
 */
export const VuuExplorer = () => (
  <LocalDataSourceProvider>
    <div style={{ height: "100vh" }}>
      <ExplorerShell username="showcase-user" />
    </div>
  </LocalDataSourceProvider>
);

type SignInFailure =
  | KeycloakClientFailure
  | "identity-provider-unavailable"
  | "not-connected"
  | VuuTokenExchangeFailure;

const signInError = (failure: SignInFailure) => {
  switch (failure) {
    case "identity-provider-unavailable":
      return new IdentityProviderUnavailableError("https://keycloak:8443");
    case "not-connected":
      return Error("Unable to connect to wss://vuu:8090/websocket: rejected");
    case "redirect-uri-rejected":
    case "web-origin-rejected":
    case "client-not-found":
    case "realm-not-found":
    case "rejected":
      return new KeycloakClientError(failure, {
        clientId: "vuu-portal",
        httpStatus: failure === "rejected" ? 400 : undefined,
        keycloakUrl: "https://keycloak:8443",
        realm: "vuu",
        redirectUri: "http://localhost:5190/",
      });
    default:
      return new VuuTokenExchangeError(
        "Token exchange failed",
        undefined,
        failure,
      );
  }
};

/**
 * Vuu Explorer's Keycloak sign-in, without Keycloak: each attempt fails
 * with the next of `failures`, then signs in as keycloak-user.
 *
 * tags=data-consumer
 */
export const KeycloakSignIn = ({
  autoStart,
  failures = [],
}: {
  autoStart?: boolean;
  failures?: SignInFailure[];
}) => {
  const [username, setUsername] = useState<string>();
  const signIn = useMemo(() => {
    const remaining = [...failures];
    return () => {
      const failure = remaining.shift();
      return failure
        ? Promise.reject(signInError(failure))
        : Promise.resolve("keycloak-user");
    };
  }, [failures]);
  return username ? (
    <Text>Signed in as {username}</Text>
  ) : (
    <KeycloakSignInPanel
      autoStart={autoStart}
      onSignedIn={setUsername}
      signIn={signIn}
    />
  );
};

const showcaseServers: ExplorerServer[] = [
  {
    auth: "keycloak",
    authUrl: "/servers/0/api/authn",
    id: "0",
    keycloakUrl: "https://keycloak:8443",
    label: "Trading",
    websocketUrl: "ws://localhost/servers/0/websocket",
  },
  {
    auth: "vuu-login",
    authUrl: "/servers/1/api/authn",
    id: "1",
    label: "Reference data",
    websocketUrl: "ws://localhost/servers/1/websocket",
  },
];

/**
 * Vuu Explorer's sign-in page when it offers more than one Vuu server:
 * choose the server, then sign in the way it asks for. Signing in (any
 * username) names the server and user.
 *
 * tags=data-consumer
 */
export const ServerChoice = () => {
  const [server, setServer] = useState(showcaseServers[0]);
  const [signedIn, setSignedIn] = useState<string>();
  const serverField = (
    <ServerField
      onChange={setServer}
      server={server}
      servers={showcaseServers}
    />
  );
  return signedIn ? (
    <Text>{signedIn}</Text>
  ) : server.auth === "keycloak" ? (
    <KeycloakSignInPanel
      autoStart={false}
      key={server.id}
      onSignedIn={(user) => setSignedIn(`${user} on ${server.label}`)}
      serverField={serverField}
      signIn={() => Promise.resolve("keycloak-user")}
    />
  ) : (
    <LoginPanel
      key={server.id}
      onLogin={async (user) => setSignedIn(`${user} on ${server.label}`)}
      serverField={serverField}
    />
  );
};
