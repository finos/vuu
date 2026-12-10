import {
  type Accent,
  SaltProviderNext,
  Spinner,
  StackLayout,
  Text,
} from "@salt-ds/core";
import { VuuDataSourceProvider } from "@vuu-ui/vuu-data-react";
import { ConnectionManager, authenticate } from "@vuu-ui/vuu-data-remote";
import { createRoot } from "react-dom/client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { version } from "../package.json";
import {
  type ExplorerConfig,
  type ExplorerServer,
  loadConfig,
  serverName,
} from "./config";
import { ExplorerShell } from "./ExplorerShell";
import type { ColourMode } from "./ExplorerUserMenu";
import { KeycloakSignInPanel } from "./KeycloakSignInPanel";
import { canSignInHere, createKeycloakSignIn } from "./keycloakSignIn";
import { LoginPanel } from "./LoginPanel";
import { clearLogin, loadLogin, saveLogin } from "./loginCookie";
import { ServerField } from "./ServerField";

import "@vuu-ui/vuu-icons/index.css";
import "@vuu-ui/vuu-theme/index.css";
import "./app.css";

// The vuu-theme defines a purple accent, which Salt's Accent type omits.
const vuuPurple = "purple" as Accent;

const COLOUR_MODE_KEY = "vuu-explorer:colour-mode";
const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");

const storedColourMode = (): ColourMode => {
  const value = localStorage.getItem(COLOUR_MODE_KEY);
  return value === "light" || value === "dark" ? value : "system";
};

/** The colour mode chosen, kept in the browser, and the mode it resolves to. */
const useColourMode = () => {
  const [colourMode, setColourMode] = useState(storedColourMode);
  const [systemDark, setSystemDark] = useState(darkQuery.matches);
  useEffect(() => {
    const update = () => setSystemDark(darkQuery.matches);
    darkQuery.addEventListener("change", update);
    return () => darkQuery.removeEventListener("change", update);
  }, []);
  const changeColourMode = useCallback((mode: ColourMode) => {
    localStorage.setItem(COLOUR_MODE_KEY, mode);
    setColourMode(mode);
  }, []);
  const mode =
    colourMode === "system" ? (systemDark ? "dark" : "light") : colourMode;
  return { changeColourMode, colourMode, mode } as const;
};

/** The server this tab signs in to, kept across Keycloak's redirect. */
const SESSION_SERVER_KEY = "vuu-explorer:server";
/** The server last signed in to, chosen first next time. */
const LAST_SERVER_KEY = "vuu-explorer:last-server";

const findServer = (servers: ExplorerServer[], id: string | null) =>
  servers.find((server) => server.id === id);

/**
 * Leaving the server signed in to: for another server, or logging out. The
 * shell unmounts first, so its data sources unsubscribe, then the
 * connection closes.
 */
type Leaving = { to: ExplorerServer } | { logout: true };

/** Identifies the server a kept sign-in is for, as saved state does. */
const loginKey = ({ vuuWebsocketUrl, websocketUrl }: ExplorerServer) =>
  vuuWebsocketUrl ?? websocketUrl;

/** A username/password sign-in to the server is kept, to reconnect with. */
const hasStoredLogin = (server: ExplorerServer) =>
  server.auth !== "keycloak" && loadLogin(loginKey(server)) !== undefined;

/** Connects to the server's websocket with a Vuu token. */
const connect = async ({ websocketUrl }: ExplorerServer, token: string) => {
  const status = await ConnectionManager.connect(
    { token, url: websocketUrl },
    true,
  );
  if (status !== "connected") {
    throw Error(`Unable to connect to ${websocketUrl}: ${status}`);
  }
};

const Explorer = ({ servers }: ExplorerConfig) => {
  const { changeColourMode, colourMode, mode } = useColourMode();
  const [username, setUsername] = useState<string>();
  // Signing in to a server in this tab before: Keycloak's redirect back, or
  // a reload. Sign-in carries on with that server.
  const [resumed] = useState(() =>
    findServer(servers, sessionStorage.getItem(SESSION_SERVER_KEY)),
  );
  const [server, setServer] = useState(
    () =>
      resumed ??
      findServer(servers, localStorage.getItem(LAST_SERVER_KEY)) ??
      servers[0],
  );
  // Signing in to a server switched to, without the user asking again.
  const [autoSignIn, setAutoSignIn] = useState(false);
  // Reconnecting with the sign-in kept for the server, before showing the
  // login form.
  const [reconnecting, setReconnecting] = useState(() =>
    hasStoredLogin(server),
  );
  const [leaving, setLeaving] = useState<Leaving>();
  const keycloak = useMemo(
    () =>
      server.auth === "keycloak" ? createKeycloakSignIn(server) : undefined,
    [server],
  );

  // Runs once the shell has unmounted: closes the connection, then signs
  // in to the server switched to, or shows sign-in again after logging out.
  // keycloak-js signs in to one Keycloak per page, so a server with another
  // Keycloak is signed in to on a fresh page.
  useEffect(() => {
    if (!leaving) return;
    ConnectionManager.disconnect().then(() => {
      if ("to" in leaving) {
        const next = leaving.to;
        if (!canSignInHere(next)) {
          sessionStorage.setItem(SESSION_SERVER_KEY, next.id);
          location.reload();
          return;
        }
        setServer(next);
        setAutoSignIn(next.auth === "keycloak");
        setReconnecting(hasStoredLogin(next));
      } else {
        setAutoSignIn(false);
      }
      setLeaving(undefined);
    });
  }, [leaving]);

  const keepServer = useCallback(() => {
    sessionStorage.setItem(SESSION_SERVER_KEY, server.id);
    localStorage.setItem(LAST_SERVER_KEY, server.id);
  }, [server]);

  const login = useCallback(
    async (user: string, password: string) => {
      const { token } = await authenticate(user, password, server.restfulUrl);
      await connect(server, token);
      saveLogin(loginKey(server), { token, username: user });
      keepServer();
      setUsername(user);
    },
    [keepServer, server],
  );

  // Reconnects with the sign-in kept for the server. When the server no
  // longer accepts its token, the sign-in is dropped and the login form shows.
  useEffect(() => {
    if (!reconnecting) return;
    const stored = loadLogin(loginKey(server));
    if (!stored) {
      setReconnecting(false);
      return;
    }
    connect(server, stored.token).then(
      () => {
        keepServer();
        setUsername(stored.username);
        setReconnecting(false);
      },
      () => {
        clearLogin(loginKey(server));
        setReconnecting(false);
      },
    );
  }, [keepServer, reconnecting, server]);

  const chooseServer = useCallback((next: ExplorerServer) => {
    setServer(next);
    setReconnecting(hasStoredLogin(next));
  }, []);

  const keycloakSignIn = useCallback(() => {
    if (!keycloak) {
      return Promise.reject(Error("Not a Keycloak server"));
    }
    // Before Keycloak's redirect, so the page it sends back to carries on.
    keepServer();
    return keycloak.signIn();
  }, [keepServer, keycloak]);

  const logout = useCallback(() => {
    sessionStorage.removeItem(SESSION_SERVER_KEY);
    clearLogin(loginKey(server));
    if (keycloak) {
      // Keycloak signs out, then sends the browser back to a fresh page.
      keycloak.logout();
    } else {
      setUsername(undefined);
      setLeaving({ logout: true });
    }
  }, [keycloak, server]);

  const switchServer = useCallback(
    (id: string) => {
      const next = findServer(servers, id);
      if (next && next !== server) {
        setUsername(undefined);
        setLeaving({ to: next });
      }
    },
    [server, servers],
  );

  const serverField =
    servers.length > 1 ? (
      <ServerField onChange={chooseServer} server={server} servers={servers} />
    ) : undefined;

  const signedIn = username !== undefined && leaving === undefined;

  const signInScreen = () => {
    if (leaving || reconnecting) {
      return (
        <div className="vuuExplorerLogin">
          <StackLayout align="center" direction="row" gap={1}>
            <Spinner
              aria-label={leaving ? "Disconnecting" : "Connecting"}
              size="small"
            />
            <Text>
              {leaving === undefined
                ? `Connecting to ${serverName(server)}…`
                : "to" in leaving
                  ? `Switching to ${serverName(leaving.to)}…`
                  : "Logging out…"}
            </Text>
          </StackLayout>
        </div>
      );
    }
    if (keycloak) {
      return (
        <KeycloakSignInPanel
          autoStart={servers.length === 1 || server === resumed || autoSignIn}
          key={server.id}
          onSignedIn={setUsername}
          serverField={serverField}
          signIn={keycloakSignIn}
        />
      );
    }
    return (
      <LoginPanel key={server.id} onLogin={login} serverField={serverField} />
    );
  };

  return (
    <SaltProviderNext
      accent={vuuPurple}
      corner="rounded"
      density="high"
      mode={mode}
      theme="vuu-theme"
    >
      {signedIn ? (
        <VuuDataSourceProvider key={server.id}>
          <ExplorerShell
            colourMode={colourMode}
            onColourModeChange={changeColourMode}
            onLogout={logout}
            onSwitchServer={servers.length > 1 ? switchServer : undefined}
            serverId={server.id}
            serverLabel={serverName(server)}
            servers={servers.map((candidate) => ({
              id: candidate.id,
              label: serverName(candidate),
            }))}
            storageScope={server.vuuWebsocketUrl ?? server.websocketUrl}
            username={username}
            version={version}
            websocketUrl={server.vuuWebsocketUrl ?? server.websocketUrl}
          />
        </VuuDataSourceProvider>
      ) : (
        // Sign-in is sized for a form filled in once, not for dense data.
        <SaltProviderNext density="low">
          <main className="vuuExplorerSignIn">{signInScreen()}</main>
        </SaltProviderNext>
      )}
    </SaltProviderNext>
  );
};

const config = await loadConfig();
const container = document.getElementById("root");
if (!container) {
  throw Error("Vuu Explorer: no #root element");
}
createRoot(container).render(<Explorer {...config} />);
