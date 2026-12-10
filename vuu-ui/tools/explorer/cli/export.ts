import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import {
  type AppAuthConfig,
  appAuthConfig,
  checkUrl,
  ConfigError,
} from "./config.ts";

export interface ExportOptions extends Partial<AppAuthConfig> {
  /** The application the Vuu server serves; workspaces are kept per app. */
  app?: string;
  /** The built app to copy. */
  appDir: string;
  /** The environment the Vuu server is deployed in. */
  environment?: string;
  /**
   * Where the browser signs in: an http(s) url, or a path on the host
   * serving the app. Default /api/authn.
   */
  restfulUrl?: string;
  /** Write into an existing directory that isn't empty, replacing files. */
  force?: boolean;
  outDir: string;
  /** The Vuu websocket, a ws(s) url. Default /websocket on the app's host. */
  websocketUrl?: string;
}

const checkExportUrls = ({
  restfulUrl,
  websocketUrl,
}: Pick<ExportOptions, "restfulUrl" | "websocketUrl">) => {
  if (restfulUrl !== undefined && !restfulUrl.startsWith("/")) {
    let protocol: string | undefined;
    try {
      protocol = new URL(restfulUrl).protocol;
    } catch {
      // reported below
    }
    if (protocol !== "http:" && protocol !== "https:") {
      throw new ConfigError(
        `restfulUrl must be an http:// or https:// url, or a path starting with /: "${restfulUrl}"`,
      );
    }
  }
  if (websocketUrl !== undefined) {
    let protocol: string | undefined;
    try {
      protocol = new URL(websocketUrl).protocol;
    } catch {
      // reported below
    }
    if (protocol !== "ws:" && protocol !== "wss:") {
      throw new ConfigError(
        `websocketUrl must use the ws or wss protocol: "${websocketUrl}"`,
      );
    }
  }
};

/**
 * Writes the built app, with a config.json naming the Vuu server, for
 * hosting on another web server. Without urls, the app uses /api/authn and
 * /websocket on its own host, for a server that proxies them to Vuu.
 */
export const exportApp = ({
  appDir,
  app,
  auth,
  environment,
  restfulUrl,
  restfulMethod,
  force = false,
  authClientId,
  authRealm,
  authUrl,
  outDir,
  websocketUrl,
}: ExportOptions) => {
  checkExportUrls({ restfulUrl, websocketUrl });
  if (auth === "keycloak") {
    if (!authUrl) {
      throw new ConfigError("keycloak auth needs authUrl");
    }
    checkUrl(authUrl, "authUrl", ["http:", "https:"]);
  } else if (restfulMethod !== undefined) {
    throw new ConfigError("restfulMethod is for keycloak auth");
  }
  if (existsSync(outDir) && readdirSync(outDir).length > 0 && !force) {
    throw new ConfigError(
      `${outDir} is not empty; choose another directory, or use --force to write into it`,
    );
  }
  mkdirSync(outDir, { recursive: true });
  cpSync(appDir, outDir, { recursive: true });
  const config = {
    ...(app === undefined ? {} : { app }),
    ...(environment === undefined ? {} : { environment }),
    ...(auth === undefined
      ? {}
      : appAuthConfig({
          auth,
          authClientId,
          authRealm,
          authUrl,
          restfulMethod,
        })),
    ...(restfulUrl === undefined ? {} : { restfulUrl }),
    ...(websocketUrl === undefined ? {} : { websocketUrl }),
  };
  writeFileSync(
    path.join(outDir, "config.json"),
    `${JSON.stringify(config, null, 2)}\n`,
  );
};
