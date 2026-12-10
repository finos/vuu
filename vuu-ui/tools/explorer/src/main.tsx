import { type Accent, SaltProviderNext } from "@salt-ds/core";
import { VuuDataSourceProvider } from "@vuu-ui/vuu-data-react";
import { ConnectionManager, authenticate } from "@vuu-ui/vuu-data-remote";
import { createRoot } from "react-dom/client";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  type ExplorerConfig,
  type ExplorerServer,
  loadConfig,
  serverName,
} from "./config";
import { ExplorerShell } from "./ExplorerShell";
import type { ColourMode } from "./ExplorerUserMenu";
import { KeycloakSignInPanel } from "./KeycloakSignInPanel";
import { createKeycloakSignIn } from "./keycloakSignIn";
import { LoginPanel } from "./LoginPanel";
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
  const keycloak = useMemo(
    () =>
      server.auth === "keycloak" ? createKeycloakSignIn(server) : undefined,
    [server],
  );

  const keepServer = useCallback(() => {
    sessionStorage.setItem(SESSION_SERVER_KEY, server.id);
    localStorage.setItem(LAST_SERVER_KEY, server.id);
  }, [server]);

  const login = useCallback(
    async (user: string, password: string) => {
      const { restfulUrl, websocketUrl } = server;
      const { token } = await authenticate(user, password, restfulUrl);
      const status = await ConnectionManager.connect(
        { token, url: websocketUrl },
        true,
      );
      if (status !== "connected") {
        throw Error(`Unable to connect to ${websocketUrl}: ${status}`);
      }
      keepServer();
      setUsername(user);
    },
    [keepServer, server],
  );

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
    if (keycloak) {
      // Keycloak signs out, then sends the browser back to a fresh page.
      keycloak.logout();
    } else {
      ConnectionManager.disconnect();
      // A fresh page: the connection's server API can't be reused.
      location.reload();
    }
  }, [keycloak]);

  const serverField =
    servers.length > 1 ? (
      <ServerField onChange={setServer} server={server} servers={servers} />
    ) : undefined;

  return (
    <SaltProviderNext
      accent={vuuPurple}
      corner="rounded"
      density="high"
      mode={mode}
      theme="vuu-theme"
    >
      {username ? (
        <VuuDataSourceProvider>
          <ExplorerShell
            colourMode={colourMode}
            onColourModeChange={changeColourMode}
            onLogout={logout}
            serverLabel={serverName(server)}
            storageScope={server.vuuWebsocketUrl ?? server.websocketUrl}
            username={username}
            websocketUrl={server.vuuWebsocketUrl ?? server.websocketUrl}
          />
        </VuuDataSourceProvider>
      ) : keycloak ? (
        <KeycloakSignInPanel
          autoStart={servers.length === 1 || server === resumed}
          key={server.id}
          onSignedIn={setUsername}
          serverField={serverField}
          signIn={keycloakSignIn}
        />
      ) : (
        <LoginPanel key={server.id} onLogin={login} serverField={serverField} />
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
