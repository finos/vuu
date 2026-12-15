import { type Accent, SaltProviderNext } from "@salt-ds/core";
import { VuuAuthProvider } from "@vuu-ui/vuu-data-remote";
import { createRoot } from "react-dom/client";
import { LoginPanel } from "./src/LoginPanel";

import "@vuu-ui/vuu-icons/index.css";
import "@vuu-ui/vuu-theme/index.css";
import "./login.css";

const vuuPurple = "purple" as Accent;

const authProvider = new VuuAuthProvider("/api/authn");

const container = document.getElementById("root");
if (container) {
  const root = createRoot(container);
  root.render(
    <SaltProviderNext
      accent={vuuPurple}
      corner="rounded"
      theme="vuu-theme"
      density="low"
    >
      <LoginPanel onLogin={authProvider.login} />
    </SaltProviderNext>,
  );
}
