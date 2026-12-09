import { type Accent, SaltProviderNext } from "@salt-ds/core";
import { VuuDataSourceProvider } from "@vuu-ui/vuu-data-react";
import { ConnectionManager, authenticate } from "@vuu-ui/vuu-data-remote";
import { createRoot } from "react-dom/client";
import { useCallback, useState } from "react";
import { type ExplorerConfig, loadConfig } from "./config";
import { ExplorerShell } from "./ExplorerShell";
import { LoginPanel } from "./LoginPanel";

import "@vuu-ui/vuu-icons/index.css";
import "@vuu-ui/vuu-theme/index.css";
import "./app.css";

// The vuu-theme defines a purple accent, which Salt's Accent type omits.
const vuuPurple = "purple" as Accent;

const Explorer = ({
  authUrl,
  vuuWebsocketUrl,
  websocketUrl,
}: ExplorerConfig) => {
  const [username, setUsername] = useState<string>();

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
    ConnectionManager.disconnect();
    // A fresh page: the connection's server API can't be reused.
    location.reload();
  }, []);

  return username ? (
    <VuuDataSourceProvider>
      <ExplorerShell
        onLogout={logout}
        username={username}
        websocketUrl={vuuWebsocketUrl ?? websocketUrl}
      />
    </VuuDataSourceProvider>
  ) : (
    <LoginPanel onLogin={login} />
  );
};

const config = await loadConfig();
const container = document.getElementById("root");
if (!container) {
  throw Error("Vuu Explorer: no #root element");
}
createRoot(container).render(
  <SaltProviderNext
    accent={vuuPurple}
    corner="rounded"
    density="high"
    theme="vuu-theme"
  >
    <Explorer {...config} />
  </SaltProviderNext>,
);
