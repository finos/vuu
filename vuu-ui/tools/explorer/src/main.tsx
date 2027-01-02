import {
  type Accent,
  SaltProviderNext,
  type SaltProviderNextProps,
  Spinner,
  StackLayout,
  Text,
} from "@salt-ds/core";
import {
  authenticateWithUsernamePassword,
  VuuDataSourceProvider,
} from "@vuu-ui/core";
import { ConnectionManager } from "@vuu-ui/vuu-data-remote";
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
import type { ColourMode, ExplorerTheme } from "./ExplorerUserMenu";
import { KeycloakSignInPanel } from "./KeycloakSignInPanel";
import { canSignInHere, createKeycloakSignIn } from "./keycloakSignIn";
import { LoginPanel } from "./LoginPanel";
import { clearLogin, loadLogin, saveLogin } from "./loginCookie";
import { LinenLevers, useStoredLevers } from "./linen/LinenLevers";
import { messageLog } from "./message-log";
import { ServerField } from "./ServerField";
import { takeWorkspaceLinkFromUrl } from "./workspaceLink";

// The message log needs the inspector in the worker, which production builds
// leave out unless asked for.
import "@vuu-ui/vuu-data-remote/inspector";

import "@vuu-ui/vuu-icons/index.css";
import "@vuu-ui/vuu-theme/index.css";
import "@fontsource/open-sans/300.css";
import "@fontsource/open-sans/400.css";
import "@fontsource/open-sans/500.css";
import "@fontsource/open-sans/600.css";
import "@fontsource/open-sans/700.css";
import "@fontsource/open-sans/800.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans/700.css";
import "@fontsource/nunito-sans/400.css";
import "@fontsource/nunito-sans/500.css";
import "@fontsource/nunito-sans/600.css";
import "@fontsource/nunito-sans/700.css";
import "@fontsource/source-sans-3/400.css";
import "@fontsource/source-sans-3/500.css";
import "@fontsource/source-sans-3/600.css";
import "@fontsource/source-sans-3/700.css";
import "./theme/index.css";
import "./linen/index.css";
import "./app.css";

// The vuu-theme defines a purple accent, which Salt's Accent type omits.
const vuuPurple = "purple" as Accent;

/** What each theme gives the provider. */
const themeProps: Record<
  ExplorerTheme,
  Pick<SaltProviderNextProps, "accent" | "density" | "theme">
> = {
  "explorer-theme": {
    accent: "blue",
    density: "high",
    theme: "explorer-theme",
  },
  // Linen holds only its differences from the Salt theme, so has both classes.
  "linen-theme": {
    accent: "blue",
    density: "medium",
    theme: "explorer-theme linen-theme",
  },
  "vuu-theme": { accent: vuuPurple, density: "high", theme: "vuu-theme" },
};

const isExplorerTheme = (value: string | null): value is ExplorerTheme =>
  value !== null && value in themeProps;

const THEME_KEY = "vuu-explorer:theme";

/** The theme chosen, kept in the browser. */
const useExplorerTheme = () => {
  const [theme, setTheme] = useState<ExplorerTheme>(() => {
    const value = localStorage.getItem(THEME_KEY);
    return isExplorerTheme(value) ? value : "vuu-theme";
  });
  const changeTheme = useCallback((value: ExplorerTheme) => {
    localStorage.setItem(THEME_KEY, value);
    setTheme(value);
  }, []);
  return { changeTheme, theme } as const;
};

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
  const { changeTheme, theme } = useExplorerTheme();
  const isLinen = theme === "linen-theme";
  const linenLevers = useStoredLevers();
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
  // Reconnecting with the sign-in kept for the server, before showing the
  // login form.
  const [reconnecting, setReconnecting] = useState(() =>
    hasStoredLogin(server),
  );
  // Logging out: the shell unmounts first, so its data sources unsubscribe,
  // then the connection closes, then Keycloak signs out.
  const [loggingOut, setLoggingOut] = useState(false);
  const keycloak = useMemo(
    () =>
      server.auth === "keycloak" ? createKeycloakSignIn(server) : undefined,
    [server],
  );

  // Runs once the shell has unmounted: closes the connection, then signs out
  // of Keycloak, which sends the browser back to a fresh page, or shows
  // sign-in again.
  useEffect(() => {
    if (!loggingOut) return;
    ConnectionManager.disconnect().then(() => {
      if (keycloak) {
        void keycloak.logout();
      } else {
        setLoggingOut(false);
      }
    });
  }, [keycloak, loggingOut]);

  const keepServer = useCallback(() => {
    sessionStorage.setItem(SESSION_SERVER_KEY, server.id);
    localStorage.setItem(LAST_SERVER_KEY, server.id);
  }, [server]);

  const login = useCallback(
    async (user: string, password: string) => {
      const { token } = await authenticateWithUsernamePassword(
        server.restfulUrl,
        user,
        password,
      );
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
    // keycloak-js signs in to one Keycloak per page: after trying one,
    // sign-in to another Keycloak's server goes on in a fresh page.
    if (!canSignInHere(next)) {
      sessionStorage.setItem(SESSION_SERVER_KEY, next.id);
      location.reload();
      return;
    }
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
    setUsername(undefined);
    setLoggingOut(true);
  }, [server]);

  const serverField =
    servers.length > 1 ? (
      <ServerField onChange={chooseServer} server={server} servers={servers} />
    ) : undefined;

  const signedIn = username !== undefined && !loggingOut;
  // The app's environments, among the servers.
  const environmentCount = new Set(
    servers
      .filter(({ app }) => app === server.app)
      .map(({ environment }) => environment),
  ).size;

  const signInScreen = () => {
    if (loggingOut || reconnecting) {
      return (
        <div className="vuuExplorerLogin">
          <StackLayout align="center" direction="row" gap={1}>
            <Spinner
              aria-label={loggingOut ? "Disconnecting" : "Connecting"}
              size="small"
            />
            <Text>
              {loggingOut
                ? "Logging out…"
                : `Connecting to ${serverName(server)}…`}
            </Text>
          </StackLayout>
        </div>
      );
    }
    if (keycloak) {
      return (
        <KeycloakSignInPanel
          autoStart={servers.length === 1 || server === resumed}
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
      {...themeProps[theme]}
      corner="rounded"
      mode={mode}
      theme={
        isLinen
          ? `${themeProps[theme].theme} linen-${linenLevers.levers.separation}`
          : themeProps[theme].theme
      }
    >
      <LinenLevers value={isLinen ? linenLevers : undefined}>
        {signedIn ? (
          <VuuDataSourceProvider key={server.id}>
            <ExplorerShell
              colourMode={colourMode}
              onColourModeChange={changeColourMode}
              onThemeChange={changeTheme}
              theme={theme}
              app={server.app}
              environment={server.environment}
              environmentCount={environmentCount}
              onLogout={logout}
              savedFilters={server.savedFilters}
              serverLabel={serverName(server)}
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
      </LinenLevers>
    </SaltProviderNext>
  );
};

// Before connecting, so the log has every message
messageLog.start();

takeWorkspaceLinkFromUrl();
const config = await loadConfig();
const container = document.getElementById("root");
if (!container) {
  throw Error("Vuu Explorer: no #root element");
}
createRoot(container).render(<Explorer {...config} />);
