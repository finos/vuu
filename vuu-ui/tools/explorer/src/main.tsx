import { type Accent, SaltProviderNext } from "@salt-ds/core";
import { VuuDataSourceProvider } from "@vuu-ui/vuu-data-react";
import { ConnectionManager, authenticate } from "@vuu-ui/vuu-data-remote";
import { createRoot } from "react-dom/client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { type ExplorerConfig, loadConfig } from "./config";
import { ExplorerShell } from "./ExplorerShell";
import type { ColourMode } from "./ExplorerUserMenu";
import { KeycloakSignInPanel } from "./KeycloakSignInPanel";
import { createKeycloakSignIn } from "./keycloakSignIn";
import { LoginPanel } from "./LoginPanel";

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

const Explorer = (config: ExplorerConfig) => {
  const { auth, authUrl, vuuServerLabel, vuuWebsocketUrl, websocketUrl } =
    config;
  const { changeColourMode, colourMode, mode } = useColourMode();
  const [username, setUsername] = useState<string>();
  const keycloak = useMemo(
    () => (auth === "keycloak" ? createKeycloakSignIn(config) : undefined),
    [auth, config],
  );

  const login = useCallback(
    async (user: string, password: string) => {
      const { token } = await authenticate(user, password, authUrl);
      const status = await ConnectionManager.connect(
        { token, url: websocketUrl },
        true,
      );
      if (status !== "connected") {
        throw Error(`Unable to connect to ${websocketUrl}: ${status}`);
      }
      setUsername(user);
    },
    [authUrl, websocketUrl],
  );

  const logout = useCallback(() => {
    if (keycloak) {
      // Keycloak signs out, then sends the browser back to a fresh page.
      keycloak.logout();
    } else {
      ConnectionManager.disconnect();
      // A fresh page: the connection's server API can't be reused.
      location.reload();
    }
  }, [keycloak]);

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
            serverLabel={vuuServerLabel}
            username={username}
            websocketUrl={vuuWebsocketUrl ?? websocketUrl}
          />
        </VuuDataSourceProvider>
      ) : keycloak ? (
        <KeycloakSignInPanel
          onSignedIn={setUsername}
          signIn={keycloak.signIn}
        />
      ) : (
        <LoginPanel onLogin={login} />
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
