import path from "node:path";

/**
 * How users sign in: `vuu-login`, with a username and password the Vuu
 * server checks; or `keycloak`, through Keycloak, whose token the Vuu server
 * exchanges for its own.
 */
export type ExplorerAuth = "vuu-login" | "keycloak";

export const AUTH_MODES: ExplorerAuth[] = ["vuu-login", "keycloak"];

/** How the Explorer server runs, after flags, environment and file are merged. */
export interface ExplorerServerConfig {
  auth: ExplorerAuth;
  /** Where the server sends POST /api/authn. */
  authUrl: string;
  /** Certificate file (PEM). With `key`, the server uses HTTPS. */
  cert?: string;
  host: string;
  /** Accept a Vuu server certificate that isn't trusted, e.g. self-signed. */
  insecure: boolean;
  /** Private key file (PEM) for `cert`. */
  key?: string;
  /** The Vuu server's name in the app. Default the websocket's host. */
  label?: string;
  /** The Keycloak client Explorer signs in with. Default vuu-portal. */
  keycloakClientId?: string;
  /** The Keycloak realm. Default vuu. */
  keycloakRealm?: string;
  /** The Keycloak server, e.g. https://keycloak:8443. Needed for keycloak auth. */
  keycloakUrl?: string;
  port: number;
  /** Where the server sends the /websocket connection. */
  websocketUrl: string;
}

export type ExplorerConfigSource = Partial<ExplorerServerConfig>;

export const DEFAULT_CONFIG: ExplorerServerConfig = {
  auth: "vuu-login",
  authUrl: "https://localhost:8443/api/authn",
  host: "localhost",
  insecure: false,
  port: 5190,
  websocketUrl: "wss://localhost:8090/websocket",
};

/** The environment variable for each setting. */
export const ENV_VARS: Record<keyof ExplorerServerConfig, string> = {
  auth: "VUU_EXPLORER_AUTH",
  authUrl: "VUU_AUTH_URL",
  cert: "VUU_EXPLORER_CERT",
  host: "VUU_EXPLORER_HOST",
  insecure: "VUU_EXPLORER_INSECURE",
  key: "VUU_EXPLORER_KEY",
  label: "VUU_SERVER_LABEL",
  keycloakClientId: "VUU_KEYCLOAK_CLIENT_ID",
  keycloakRealm: "VUU_KEYCLOAK_REALM",
  keycloakUrl: "VUU_KEYCLOAK_URL",
  port: "VUU_EXPLORER_PORT",
  websocketUrl: "VUU_WEBSOCKET_URL",
};

/** The environment variable naming the config file. */
export const CONFIG_FILE_ENV_VAR = "VUU_EXPLORER_CONFIG";
/** The config file read from the working directory when none is named. */
export const DEFAULT_CONFIG_FILE = "vuu-explorer.config.json";

export class ConfigError extends Error {
  override name = "ConfigError";
}

const SETTINGS = Object.keys(ENV_VARS) as (keyof ExplorerServerConfig)[];

const parsePort = (value: unknown, source: string) => {
  const port = typeof value === "string" ? Number(value) : value;
  if (
    typeof port !== "number" ||
    !Number.isInteger(port) ||
    port < 0 ||
    port > 65535
  ) {
    throw new ConfigError(
      `${source}: port must be a whole number from 0 to 65535, not ${JSON.stringify(value)}`,
    );
  }
  return port;
};

export const parseAuth = (value: unknown, source: string): ExplorerAuth => {
  if (!AUTH_MODES.includes(value as ExplorerAuth)) {
    throw new ConfigError(
      `${source}: auth must be ${AUTH_MODES.join(" or ")}, not ${JSON.stringify(value)}`,
    );
  }
  return value as ExplorerAuth;
};

const parseBoolean = (value: string, source: string) => {
  if (/^(1|true|yes)$/i.test(value)) return true;
  if (/^(0|false|no|)$/i.test(value)) return false;
  throw new ConfigError(`${source} must be true or false, not "${value}"`);
};

/** Settings from environment variables. Unset and empty variables are left out. */
export const configFromEnv = (
  env: Record<string, string | undefined>,
): ExplorerConfigSource => {
  const config: ExplorerConfigSource = {};
  for (const setting of SETTINGS) {
    const name = ENV_VARS[setting];
    const value = env[name];
    if (value === undefined || value === "") continue;
    if (setting === "port") config.port = parsePort(value, name);
    else if (setting === "auth") config.auth = parseAuth(value, name);
    else if (setting === "insecure")
      config.insecure = parseBoolean(value, name);
    else config[setting] = value;
  }
  return config;
};

/** The top-level keys of a config file. */
const FILE_KEYS = ["explorer", "vuu-servers", "host", "cert", "key"];
/** The settings of the Explorer server, in the file's `explorer` block. */
const EXPLORER_KEYS = ["port"] as const;
/** The settings of each entry of the file's `vuu-servers`. */
const SERVER_KEYS = [
  "label",
  "auth",
  "authUrl",
  "websocketUrl",
  "keycloakUrl",
  "keycloakRealm",
  "keycloakClientId",
  "insecure",
] as const;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const checkKeys = (
  object: Record<string, unknown>,
  allowed: readonly string[],
  source: string,
) => {
  const unknown = Object.keys(object).filter((key) => !allowed.includes(key));
  if (unknown.length > 0) {
    throw new ConfigError(
      `${source}: unknown setting ${unknown.join(", ")}; settings are ${allowed.join(", ")}`,
    );
  }
};

const stringSetting = (value: unknown, setting: string, source: string) => {
  if (typeof value !== "string") {
    throw new ConfigError(`${source}: ${setting} must be a string`);
  }
  return value;
};

/** The settings of the one Vuu server in `vuu-servers`. */
const serverFromFile = (
  servers: unknown,
  filePath: string,
): ExplorerConfigSource => {
  if (!Array.isArray(servers)) {
    throw new ConfigError(`${filePath}: vuu-servers must be an array`);
  }
  if (servers.length !== 1) {
    throw new ConfigError(
      `${filePath}: vuu-servers must list one Vuu server; more than one isn't supported yet`,
    );
  }
  const [server] = servers;
  const source = `${filePath}: vuu-servers[0]`;
  if (!isObject(server)) {
    throw new ConfigError(`${source}: expected a JSON object`);
  }
  checkKeys(server, SERVER_KEYS, source);
  const config: ExplorerConfigSource = {};
  for (const [setting, value] of Object.entries(server)) {
    if (setting === "auth") {
      config.auth = parseAuth(value, source);
    } else if (setting === "insecure") {
      if (typeof value !== "boolean") {
        throw new ConfigError(`${source}: insecure must be true or false`);
      }
      config.insecure = value;
    } else {
      config[
        setting as Exclude<(typeof SERVER_KEYS)[number], "auth" | "insecure">
      ] = stringSetting(value, setting, source);
    }
  }
  return config;
};

/**
 * Settings from the parsed contents of a config file:
 *
 *   {
 *     "explorer": { "port": 5190 },
 *     "vuu-servers": [{ "label": "…", "authUrl": "…", "websocketUrl": "…" }]
 *   }
 *
 * plus `host`, and `cert` and `key`, whose paths are relative to the file's
 * directory.
 */
export const configFromFile = (
  json: unknown,
  filePath: string,
): ExplorerConfigSource => {
  if (!isObject(json)) {
    throw new ConfigError(`${filePath}: expected a JSON object`);
  }
  const moved = Object.keys(json).filter(
    (key) =>
      (EXPLORER_KEYS as readonly string[]).includes(key) ||
      (SERVER_KEYS as readonly string[]).includes(key),
  );
  if (moved.length > 0) {
    throw new ConfigError(
      `${filePath}: ${moved.join(", ")} belong in "explorer" (${EXPLORER_KEYS.join(", ")}) or in the Vuu server's entry of "vuu-servers" (${SERVER_KEYS.join(", ")})`,
    );
  }
  checkKeys(json, FILE_KEYS, filePath);
  const config: ExplorerConfigSource = {};
  for (const setting of ["host", "cert", "key"] as const) {
    if (setting in json) {
      const value = stringSetting(json[setting], setting, filePath);
      config[setting] =
        setting === "host"
          ? value
          : path.resolve(path.dirname(filePath), value);
    }
  }
  if ("explorer" in json) {
    const { explorer } = json;
    if (!isObject(explorer)) {
      throw new ConfigError(`${filePath}: explorer must be a JSON object`);
    }
    checkKeys(explorer, EXPLORER_KEYS, `${filePath}: explorer`);
    if ("port" in explorer) {
      config.port = parsePort(explorer.port, `${filePath}: explorer`);
    }
  }
  if ("vuu-servers" in json) {
    Object.assign(config, serverFromFile(json["vuu-servers"], filePath));
  }
  return config;
};

/** The Vuu server's name in the app: its label, or its websocket's host. */
export const serverLabel = ({
  label,
  websocketUrl,
}: Pick<ExplorerServerConfig, "label" | "websocketUrl">) =>
  label ?? new URL(websocketUrl).host;

export const checkUrl = (
  value: string,
  setting: string,
  protocols: string[],
) => {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ConfigError(`${setting} is not a url: "${value}"`);
  }
  if (!protocols.includes(url.protocol)) {
    throw new ConfigError(
      `${setting} must use the ${protocols.map((p) => p.slice(0, -1)).join(" or ")} protocol: "${value}"`,
    );
  }
};

/** The sign-in settings the app reads from config.json. */
export type AppAuthConfig = Pick<
  ExplorerServerConfig,
  "auth" | "keycloakClientId" | "keycloakRealm" | "keycloakUrl"
>;

/** The sign-in settings for config.json; Keycloak's only for keycloak auth. */
export const appAuthConfig = ({
  auth,
  keycloakClientId,
  keycloakRealm,
  keycloakUrl,
}: AppAuthConfig): AppAuthConfig =>
  auth === "keycloak"
    ? JSON.parse(
        JSON.stringify({ auth, keycloakClientId, keycloakRealm, keycloakUrl }),
      )
    : { auth };

/**
 * Merges config sources, the first taking precedence (flags, environment,
 * file), over the defaults, and checks the result.
 */
export const resolveConfig = (
  ...sources: ExplorerConfigSource[]
): ExplorerServerConfig => {
  const config: ExplorerServerConfig = { ...DEFAULT_CONFIG };
  for (const source of [...sources].reverse()) {
    for (const [key, value] of Object.entries(source)) {
      if (value !== undefined) {
        Object.assign(config, { [key]: value });
      }
    }
  }
  checkUrl(config.authUrl, "authUrl", ["http:", "https:"]);
  checkUrl(config.websocketUrl, "websocketUrl", ["ws:", "wss:"]);
  if (config.auth === "keycloak") {
    if (!config.keycloakUrl) {
      throw new ConfigError("keycloak auth needs keycloakUrl");
    }
    checkUrl(config.keycloakUrl, "keycloakUrl", ["http:", "https:"]);
  }
  if (Boolean(config.cert) !== Boolean(config.key)) {
    throw new ConfigError("cert and key must be given together");
  }
  return config;
};
