import { defineConfig, type Plugin } from "vite";
import {
  appAuthConfig,
  configFromEnv,
  resolveConfig,
  serverLabel,
} from "./cli/config.ts";

/**
 * Where the dev server sends authentication and websocket traffic: the
 * vuu-explorer defaults, or VUU_RESTFUL_URL and VUU_WEBSOCKET_URL. The app
 * itself uses same-origin /restful and /websocket, so the browser never
 * needs to trust the Vuu server's certificate or allow cross-origin calls.
 */
const [serverConfig] = resolveConfig(configFromEnv(process.env), {
  app: "vuu",
  environment: "dev",
}).servers;
const restfulUrl = new URL(serverConfig.restfulUrl);
const websocketUrl = new URL(serverConfig.websocketUrl);

/**
 * Vuu component packages, and Explorer's own components (not main.tsx),
 * import their CSS as a string and inject it at runtime; ?inline makes Vite
 * hand them the string.
 */
const cssInlinePackages =
  /[\\/]packages[\\/](core|grid-layout|vuu-chart|vuu-context-menu|vuu-datatable|vuu-data-react|vuu-filters|vuu-layout|vuu-notifications|vuu-shell|vuu-table|vuu-table-extras|vuu-ui-controls|workspace)[\\/].*\.tsx$|[\\/]tools[\\/]explorer[\\/]src[\\/](?!main\.tsx).*\.tsx$/;

const cssInline = (): Plugin => ({
  enforce: "pre",
  name: "vuu-css-inline",
  transform(code, id) {
    if (cssInlinePackages.test(id)) {
      return code.replaceAll('.css";', '.css?inline";');
    }
  },
});

/**
 * config.json says how users sign in, and names the Vuu server, and the
 * websocket the dev server connects to, for the side panel.
 */
const configJson = (): Plugin => ({
  configureServer(server) {
    server.middlewares.use("/config.json", (_req, res) => {
      res.setHeader("content-type", "application/json; charset=utf-8");
      res.end(
        JSON.stringify({
          vuuServers: [
            {
              id: "0",
              app: serverConfig.app,
              environment: serverConfig.environment,
              label: serverLabel(serverConfig),
              ...appAuthConfig(serverConfig),
              restfulUrl: "/restful",
              websocketUrl: "/websocket",
              vuuWebsocketUrl: serverConfig.websocketUrl,
            },
          ],
        }),
      );
    });
  },
  name: "vuu-explorer-config-json",
});

export default defineConfig({
  // Relative asset urls, so an exported app can be hosted under any path.
  base: "./",
  build: { outDir: "dist/app" },
  plugins: [cssInline(), configJson()],
  server: {
    proxy: {
      "/restful": {
        changeOrigin: true,
        rewrite: () => restfulUrl.pathname,
        secure: false,
        target: restfulUrl.origin,
      },
      "/websocket": {
        changeOrigin: true,
        rewrite: () => websocketUrl.pathname,
        secure: false,
        target: websocketUrl.origin.replace(/^ws/, "http"),
        ws: true,
      },
    },
  },
});
