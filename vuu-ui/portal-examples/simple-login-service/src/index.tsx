import { VuuLoginHandler } from "@vuu-ui/core";
import { SaltProviderNext } from "@salt-ds/core";
import { createRoot } from "react-dom/client";
import type { Accent } from "@salt-ds/core";

import "@vuu-ui/vuu-icons/index.css";
import "@vuu-ui/vuu-theme/index.css";
import "./index.css";
import { LoginPanel } from "./LoginPanel";

const vuuPurple = "purple" as Accent;

const config = {
  ssl: true,
  authUrl: "http://localhost:5001",
  moduleRegistryUrl: "/module-registry.json",
  redirectUrl: "https://localhost:8443/index.html",
  restUrl: "api/authn",
  websocketUrl: "wss://localhost:8090/websocket",
};

const authHandler = new VuuLoginHandler(config);

const container = document.getElementById("root");
if (container) {
  const root = createRoot(container);
  root.render(
    <SaltProviderNext
      accent={vuuPurple}
      corner="rounded"
      theme="vuu-theme"
      density="high"
    >
      <LoginPanel onLogin={authHandler.login} />
    </SaltProviderNext>,
  );
}
