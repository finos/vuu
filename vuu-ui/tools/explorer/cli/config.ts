import path from "node:path";

/**
 * How users sign in: `vuu-login`, with a username and password the Vuu
 * server checks; or `keycloak`, through Keycloak, whose token the Vuu server
 * exchanges for its own.
 */
export type ExplorerAuth = "vuu-login" | "keycloak";

export const AUTH_MODES: ExplorerAuth[] = ["vuu-login", "keycloak"];

/** The HTTP method of the Keycloak token exchange at restfulUrl. */
export type RestfulMethod = "GET" | "POST";

export const RESTFUL_METHODS: RestfulMethod[] = ["GET", "POST"];

/**
 * A saved filter, as Explorer keeps it: the filter's JSON with its name.
 */
export type SavedFilterConfig = { name: string; op: string } & Record<
  string,
  unknown
>;

/**
 * Saved filters for a Vuu server's tables, by table (`<module>:<table>`), in
 * the form Explorer saves a user's filters.
 */
export type SavedFiltersConfig = Record<string, SavedFilterConfig[]>;

/** A Vuu server Explorer offers, after flags, environment and file are merged. */
export interface VuuServerConfig {
  /**
   * The application the Vuu server serves, e.g. trading. Its servers in
   * every environment have the same tables, so they can share workspaces.
   */
  app?: string;
  auth: ExplorerAuth;
  /** The environment the server is deployed in, e.g. dev, uat, prod. */
  environment?: string;
  /**
   * The Vuu server's login url, the whole url, e.g.
   * https://vuu:8443/api/login. Sign-in requests are sent there unchanged.
   */
  restfulUrl: string;
  /**
   * For keycloak auth: the HTTP method that sends the Keycloak token to
   * restfulUrl. Default GET.
   */
  restfulMethod?: RestfulMethod;
  /** Accept a Vuu server or Keycloak certificate that isn't trusted. */
  insecure: boolean;
  /** The Keycloak client Explorer signs in with. Default vuu-portal. */
  authClientId?: string;
  /** The Keycloak realm. Default vuu. */
  authRealm?: string;
  /** The Keycloak server, e.g. https://keycloak:8443. Needed for keycloak auth. */
  authUrl?: string;
  /** The Vuu server's name in the app. Default "<app> (<environment>)". */
  label?: string;
  /**
   * Saved filters for the server's tables, added to each user's saved
   * filters the first time they sign in after the filter is listed. From
   * the config file only.
   */
  savedFilters?: SavedFiltersConfig;
  /** Where the server's websocket connections are sent. */
  websocketUrl: string;
}

/** The settings of Explorer itself. */
export interface ExplorerSettings {
  /** Certificate file (PEM). With `key`, the server uses HTTPS. */
  cert?: string;
  host: string;
  /** Private key file (PEM) for `cert`. */
  key?: string;
  /**
   * Log each request Explorer serves, and each request its proxy forwards to
   * a Vuu server or Keycloak, with headers and the status returned.
   */
  logHttp?: boolean;
  port: number;
}

/** How the Explorer server runs: its own settings, and the Vuu servers it offers. */
export interface ExplorerServerConfig extends ExplorerSettings {
  servers: VuuServerConfig[];
}

/**
 * Settings from one source. Options and environment variables give one
 * server's settings at the top level; a config file gives `servers`.
 */
export type ExplorerConfigSource = Partial<
  ExplorerSettings & VuuServerConfig
> & {
  servers?: Partial<VuuServerConfig>[];
};

export const DEFAULT_SERVER: VuuServerConfig = {
  auth: "vuu-login",
  restfulUrl: "https://localhost:8443/api/authn",
  insecure: false,
  websocketUrl: "wss://localhost:8090/websocket",
};

export const DEFAULT_CONFIG: ExplorerServerConfig = {
  host: "localhost",
  port: 5190,
  servers: [DEFAULT_SERVER],
};

type Setting =
  keyof ExplorerSettings | Exclude<keyof VuuServerConfig, "savedFilters">;

/** The environment variable for each setting. */
export const ENV_VARS: Record<Setting, string> = {
  auth: "VUU_EXPLORER_AUTH",
  restfulUrl: "VUU_RESTFUL_URL",
  restfulMethod: "VUU_RESTFUL_METHOD",
  cert: "VUU_EXPLORER_CERT",
  host: "VUU_EXPLORER_HOST",
  insecure: "VUU_EXPLORER_INSECURE",
  key: "VUU_EXPLORER_KEY",
  logHttp: "VUU_EXPLORER_LOG_HTTP",
  label: "VUU_SERVER_LABEL",
  app: "VUU_SERVER_APP",
  environment: "VUU_SERVER_ENVIRONMENT",
  authClientId: "VUU_AUTH_CLIENT_ID",
  authRealm: "VUU_AUTH_REALM",
  authUrl: "VUU_AUTH_URL",
  port: "VUU_EXPLORER_PORT",
  websocketUrl: "VUU_WEBSOCKET_URL",
};

const EXPLORER_SETTINGS: (keyof ExplorerSettings)[] = [
  "cert",
  "host",
  "key",
  "logHttp",
  "port",
];

/** The environment variable naming the config file. */
export const CONFIG_FILE_ENV_VAR = "VUU_EXPLORER_CONFIG";
/** The config file read from the working directory when none is named. */
export const DEFAULT_CONFIG_FILE = "vuu-explorer.config.json";

export class ConfigError extends Error {
  override name = "ConfigError";
}

const SETTINGS = Object.keys(ENV_VARS) as Setting[];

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

export const parseRestfulMethod = (
  value: unknown,
  source: string,
): RestfulMethod => {
  const method = typeof value === "string" ? value.toUpperCase() : value;
  if (!RESTFUL_METHODS.includes(method as RestfulMethod)) {
    throw new ConfigError(
      `${source}: restfulMethod must be ${RESTFUL_METHODS.join(" or ")}, not ${JSON.stringify(value)}`,
    );
  }
  return method as RestfulMethod;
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
    else if (setting === "restfulMethod")
      config.restfulMethod = parseRestfulMethod(value, name);
    else if (setting === "insecure" || setting === "logHttp")
      config[setting] = parseBoolean(value, name);
    else config[setting] = value;
  }
  return config;
};

/** The top-level keys of a config file. */
const FILE_KEYS = ["explorer", "vuu-servers", "host", "cert", "key"];
/** The settings of the Explorer server, in the file's `explorer` block. */
const EXPLORER_KEYS = ["port", "logHttp"] as const;
/** The settings of each entry of the file's `vuu-servers`. */
const SERVER_KEYS = [
  "app",
  "environment",
  "label",
  "auth",
  "restfulUrl",
  "restfulMethod",
  "websocketUrl",
  "authUrl",
  "authRealm",
  "authClientId",
  "insecure",
  "savedFilters",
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

const TABLE_KEY = /^[^:]+:[^:]+$/;

/**
 * A server's `savedFilters`: for each table, `<module>:<table>`, a list of
 * filters, each with a name, unique for the table, and an `op`.
 */
export const parseSavedFilters = (
  value: unknown,
  source: string,
): SavedFiltersConfig => {
  const where = `${source}: savedFilters`;
  if (!isObject(value)) {
    throw new ConfigError(
      `${where} must be a JSON object of filters by table, "<module>:<table>"`,
    );
  }
  for (const [table, filters] of Object.entries(value)) {
    if (!TABLE_KEY.test(table)) {
      throw new ConfigError(
        `${where}: "${table}" must name a table as "<module>:<table>"`,
      );
    }
    if (!Array.isArray(filters)) {
      throw new ConfigError(`${where}: ${table} must be an array of filters`);
    }
    const names = new Set<string>();
    for (const [index, filter] of filters.entries()) {
      const at = `${where}: ${table}[${index}]`;
      if (!isObject(filter)) {
        throw new ConfigError(`${at} must be a filter, a JSON object`);
      }
      if (typeof filter.name !== "string" || filter.name === "") {
        throw new ConfigError(`${at} needs a name`);
      }
      if (typeof filter.op !== "string") {
        throw new ConfigError(`${at} (${filter.name}) needs an op`);
      }
      if (names.has(filter.name)) {
        throw new ConfigError(
          `${where}: ${table} has more than one filter named "${filter.name}"`,
        );
      }
      names.add(filter.name);
    }
  }
  return value as SavedFiltersConfig;
};

/** The settings of one entry of `vuu-servers`. */
/** Settings of a Vuu server that were renamed, and their new names. */
const RENAMED_KEYS: Record<string, string> = {
  keycloakClientId: "authClientId",
  keycloakRealm: "authRealm",
  keycloakUrl: "authUrl",
};

const serverFromFile = (
  server: unknown,
  source: string,
): Partial<VuuServerConfig> => {
  if (!isObject(server)) {
    throw new ConfigError(`${source}: expected a JSON object`);
  }
  const renamed = Object.keys(server).filter((key) => key in RENAMED_KEYS);
  if (renamed.length > 0) {
    throw new ConfigError(
      `${source}: ${renamed.map((key) => `${key} is now ${RENAMED_KEYS[key]}`).join(", ")}`,
    );
  }
  checkKeys(server, SERVER_KEYS, source);
  const config: Partial<VuuServerConfig> = {};
  for (const [setting, value] of Object.entries(server)) {
    if (setting === "auth") {
      config.auth = parseAuth(value, source);
    } else if (setting === "restfulMethod") {
      config.restfulMethod = parseRestfulMethod(value, source);
    } else if (setting === "insecure") {
      if (typeof value !== "boolean") {
        throw new ConfigError(`${source}: insecure must be true or false`);
      }
      config.insecure = value;
    } else if (setting === "savedFilters") {
      config.savedFilters = parseSavedFilters(value, source);
    } else {
      config[
        setting as Exclude<
          (typeof SERVER_KEYS)[number],
          "auth" | "insecure" | "restfulMethod" | "savedFilters"
        >
      ] = stringSetting(value, setting, source);
    }
  }
  return config;
};

/** The Vuu servers of `vuu-servers`, in the order the app lists them. */
const serversFromFile = (servers: unknown, filePath: string) => {
  if (!Array.isArray(servers)) {
    throw new ConfigError(`${filePath}: vuu-servers must be an array`);
  }
  if (servers.length === 0) {
    throw new ConfigError(`${filePath}: vuu-servers must list a Vuu server`);
  }
  return servers.map((server, index) =>
    serverFromFile(server, `${filePath}: vuu-servers[${index}]`),
  );
};

/**
 * Settings from the parsed contents of a config file:
 *
 *   {
 *     "explorer": { "port": 5190 },
 *     "vuu-servers": [
 *       { "label": "…", "restfulUrl": "…", "websocketUrl": "…" },
 *       …
 *     ]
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
    if ("logHttp" in explorer) {
      if (typeof explorer.logHttp !== "boolean") {
        throw new ConfigError(
          `${filePath}: explorer: logHttp must be true or false`,
        );
      }
      config.logHttp = explorer.logHttp;
    }
  }
  if ("vuu-servers" in json) {
    config.servers = serversFromFile(json["vuu-servers"], filePath);
  }
  return config;
};

/** The Vuu server's name in the app: its label, or its websocket's host. */
export const serverLabel = ({
  app,
  environment,
  label,
}: Pick<VuuServerConfig, "app" | "environment" | "label">) =>
  label ?? `${app} (${environment})`;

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
  VuuServerConfig,
  "auth" | "authClientId" | "authRealm" | "authUrl" | "restfulMethod"
>;

/** The sign-in settings for config.json; Keycloak's only for keycloak auth. */
export const appAuthConfig = ({
  auth,
  authClientId,
  authRealm,
  authUrl,
  restfulMethod,
}: AppAuthConfig): AppAuthConfig =>
  auth === "keycloak"
    ? JSON.parse(
        JSON.stringify({
          auth,
          authClientId,
          authRealm,
          authUrl,
          restfulMethod,
        }),
      )
    : { auth };

const defined = <T extends object>(object: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(object).filter(([, value]) => value !== undefined),
  ) as Partial<T>;

const checkServer = (server: VuuServerConfig, source: string) => {
  const prefix = source ? `${source}: ` : "";
  const missing = (["app", "environment"] as const).filter(
    (setting) => !server[setting],
  );
  if (missing.length > 0) {
    throw new ConfigError(
      `${prefix}each Vuu server needs ${missing.join(" and ")}${source ? "" : ` (${missing.map((setting) => `--${setting}`).join(", ")})`}`,
    );
  }
  checkUrl(server.restfulUrl, `${prefix}restfulUrl`, ["http:", "https:"]);
  checkUrl(server.websocketUrl, `${prefix}websocketUrl`, ["ws:", "wss:"]);
  if (server.auth === "keycloak") {
    if (!server.authUrl) {
      throw new ConfigError(`${prefix}keycloak auth needs authUrl`);
    }
    checkUrl(server.authUrl, `${prefix}authUrl`, ["http:", "https:"]);
  } else if (server.restfulMethod) {
    throw new ConfigError(
      `${prefix}restfulMethod is for keycloak auth; vuu-login always POSTs the username and password`,
    );
  } else if (server.authUrl) {
    // authUrl named the Vuu server's login url before it was restfulUrl.
    throw new ConfigError(
      `${prefix}authUrl is the Keycloak server, for keycloak auth; the Vuu server's login url is restfulUrl`,
    );
  }
};

/**
 * Merges config sources, the first taking precedence (flags, environment,
 * file), over the defaults, and checks the result. Explorer's settings
 * merge setting by setting. Vuu server settings given as options or
 * environment variables describe one server, which replaces the file's
 * `vuu-servers`; without them, the file's servers are used.
 */
export const resolveConfig = (
  ...sources: ExplorerConfigSource[]
): ExplorerServerConfig => {
  const explorer: ExplorerSettings = {
    host: DEFAULT_CONFIG.host,
    port: DEFAULT_CONFIG.port,
  };
  const server: Partial<VuuServerConfig> = {};
  const servers: VuuServerConfig[] = [];
  for (const source of [...sources].reverse()) {
    for (const [key, value] of Object.entries(source)) {
      if (value === undefined || key === "servers") continue;
      Object.assign(
        EXPLORER_SETTINGS.includes(key as keyof ExplorerSettings)
          ? explorer
          : server,
        { [key]: value },
      );
    }
  }
  const fileServers = sources.find(({ servers }) => servers)?.servers;
  if (Object.keys(server).length > 0 || !fileServers) {
    const resolved = { ...DEFAULT_SERVER, ...server };
    checkServer(resolved, "");
    servers.push(resolved);
  } else {
    for (const [index, fileServer] of fileServers.entries()) {
      const resolved = { ...DEFAULT_SERVER, ...defined(fileServer) };
      checkServer(resolved, `vuu-servers[${index}]`);
      servers.push(resolved);
    }
  }
  if (Boolean(explorer.cert) !== Boolean(explorer.key)) {
    throw new ConfigError("cert and key must be given together");
  }
  return { ...explorer, servers };
};
