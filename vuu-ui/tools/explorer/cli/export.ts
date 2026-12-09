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
  /** The built app to copy. */
  appDir: string;
  /**
   * Where the browser signs in: an http(s) url, or a path on the host
   * serving the app. Default /api/authn.
   */
  authUrl?: string;
  /** Write into an existing directory that isn't empty, replacing files. */
  force?: boolean;
  outDir: string;
  /** The Vuu websocket, a ws(s) url. Default /websocket on the app's host. */
  websocketUrl?: string;
}

const checkExportUrls = ({
  authUrl,
  websocketUrl,
}: Pick<ExportOptions, "authUrl" | "websocketUrl">) => {
  if (authUrl !== undefined && !authUrl.startsWith("/")) {
    let protocol: string | undefined;
    try {
      protocol = new URL(authUrl).protocol;
    } catch {
      // reported below
    }
    if (protocol !== "http:" && protocol !== "https:") {
      throw new ConfigError(
        `authUrl must be an http:// or https:// url, or a path starting with /: "${authUrl}"`,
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
  auth,
  authUrl,
  force = false,
  keycloakClientId,
  keycloakRealm,
  keycloakUrl,
  outDir,
  websocketUrl,
}: ExportOptions) => {
  checkExportUrls({ authUrl, websocketUrl });
  if (auth === "keycloak") {
    if (!keycloakUrl) {
      throw new ConfigError("keycloak auth needs keycloakUrl");
    }
    checkUrl(keycloakUrl, "keycloakUrl", ["http:", "https:"]);
  }
  if (existsSync(outDir) && readdirSync(outDir).length > 0 && !force) {
    throw new ConfigError(
      `${outDir} is not empty; choose another directory, or use --force to write into it`,
    );
  }
  mkdirSync(outDir, { recursive: true });
  cpSync(appDir, outDir, { recursive: true });
  const config = {
    ...(auth === undefined
      ? {}
      : appAuthConfig({ auth, keycloakClientId, keycloakRealm, keycloakUrl })),
    ...(authUrl === undefined ? {} : { authUrl }),
    ...(websocketUrl === undefined ? {} : { websocketUrl }),
  };
  writeFileSync(
    path.join(outDir, "config.json"),
    `${JSON.stringify(config, null, 2)}\n`,
  );
};
