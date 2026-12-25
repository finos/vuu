import { createRoot } from "react-dom/client";
import { App } from "./src/App";
import { VuuDataSourceProvider } from "@vuu-ui/vuu-data-remote";

const container = document.getElementById("root");
if (container) {
  const root = createRoot(container);
  root.render(
    <VuuDataSourceProvider
      autoConnect
      authenticate={false}
      websocketUrl="ws://localhost:8090/websocket"
    >
      <App />
    </VuuDataSourceProvider>,
  );
}
