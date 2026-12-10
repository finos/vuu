import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import {
  CONFIG_FILE_ENV_VAR,
  ConfigError,
  DEFAULT_CONFIG,
  DEFAULT_CONFIG_FILE,
  ENV_VARS,
  type ExplorerConfigSource,
  type ExplorerServerConfig,
  configFromEnv,
  configFromFile,
  parseAuth,
  resolveConfig,
  serverLabel,
} from "./config.ts";
import { exportApp } from "./export.ts";
import {
  checkKeycloakClient,
  describeKeycloakCheck,
} from "./keycloak-check.ts";
import { createExplorerServer } from "./server.ts";

// This file (cli/main.ts) and its build (bin/vuu-explorer.js in the
// published package) both sit one level below their package.json. The
// published package holds the app in app/; in the source tree, the build
// writes it to dist/app.
const packageRoot = fileURLToPath(new URL("..", import.meta.url));
const appDir = path.join(
  packageRoot,
  import.meta.url.endsWith(".ts") ? "dist/app" : "app",
);

const HELP = `Usage: vuu-explorer [options]
       vuu-explorer export <directory> [export options]

Serves Vuu Explorer, and proxies its sign-in and websocket to a Vuu server.

Options:
  --label <text>         The Vuu server's name in the app (default its host)
  --auth <mode>          How users sign in: vuu-login (username and password)
                         or keycloak              (default ${DEFAULT_CONFIG.auth})
  --auth-url <url>       Vuu authentication url   (default ${DEFAULT_CONFIG.authUrl})
  --keycloak-url <url>   Keycloak server, for --auth keycloak
  --keycloak-realm <name>      Keycloak realm     (default vuu)
  --keycloak-client-id <id>    Keycloak client    (default vuu-portal)
  --websocket-url <url>  Vuu websocket url        (default ${DEFAULT_CONFIG.websocketUrl})
  --port <number>        Port to listen on        (default ${DEFAULT_CONFIG.port})
  --host <name>          Host to listen on        (default ${DEFAULT_CONFIG.host})
  --cert <file>          Certificate (PEM), to serve HTTPS; needs --key
  --key <file>           Private key (PEM) for --cert
  --insecure             Accept an untrusted (e.g. self-signed) Vuu server
                         or Keycloak certificate
  --config <file>        Config file              (default ./${DEFAULT_CONFIG_FILE}, if present)
  -h, --help             Show this help
  -v, --version          Show the version

Each option can also be set in the environment (${Object.values(ENV_VARS).join(", ")})
or the config file (named by ${CONFIG_FILE_ENV_VAR}, or the default):

  {
    "explorer": { "port": 5190 },
    "vuu-servers": [
      {
        "label": "Vuu",
        "auth": "vuu-login",
        "authUrl": "https://localhost:8443/api/authn",
        "websocketUrl": "wss://localhost:8090/websocket",
        "insecure": false
      }
    ]
  }

A vuu-servers entry also takes keycloakUrl, keycloakRealm and
keycloakClientId; the file also takes host, cert and key at the top level.
vuu-servers lists one server for now. Options take precedence over the
environment, and the environment over the config file.

export writes the app to <directory>, for hosting on another web server.
Without urls, the app signs in at /api/authn and connects to /websocket on
its own host: the web server must proxy them to Vuu.

Export options:
  --auth <mode>          vuu-login or keycloak
  --auth-url <url>       Where the browser signs in (url, or path such as /vuu/api/authn)
  --keycloak-url <url>   Keycloak server, for --auth keycloak
  --keycloak-realm <name>, --keycloak-client-id <id>
  --websocket-url <url>  Vuu websocket url the browser connects to
  --force                Write into a directory that isn't empty
`;

const readConfigFile = (named: string | undefined): ExplorerConfigSource => {
  const filePath = path.resolve(named ?? DEFAULT_CONFIG_FILE);
  if (!named && !existsSync(filePath)) {
    return {};
  }
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(filePath, "utf8"));
  } catch (error) {
    throw new ConfigError(`${filePath}: ${(error as Error).message}`);
  }
  return configFromFile(json, filePath);
};

const readPem = (filePath: string, setting: string) => {
  try {
    return readFileSync(filePath);
  } catch (error) {
    throw new ConfigError(`${setting}: ${(error as Error).message}`);
  }
};

const checkAppBuilt = () => {
  if (!existsSync(path.join(appDir, "index.html"))) {
    throw new ConfigError(
      `the app isn't built: ${appDir} has no index.html (npm run build)`,
    );
  }
};

const runExport = (args: string[]) => {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    args,
    options: {
      auth: { type: "string" },
      "auth-url": { type: "string" },
      force: { type: "boolean" },
      "keycloak-client-id": { type: "string" },
      "keycloak-realm": { type: "string" },
      "keycloak-url": { type: "string" },
      "websocket-url": { type: "string" },
    },
    strict: true,
  });
  if (positionals.length !== 1) {
    throw new ConfigError(
      "export needs one directory: vuu-explorer export <directory>",
    );
  }
  checkAppBuilt();
  const outDir = path.resolve(positionals[0]);
  exportApp({
    appDir,
    auth:
      values.auth === undefined ? undefined : parseAuth(values.auth, "--auth"),
    authUrl: values["auth-url"],
    force: values.force,
    keycloakClientId: values["keycloak-client-id"],
    keycloakRealm: values["keycloak-realm"],
    keycloakUrl: values["keycloak-url"],
    outDir,
    websocketUrl: values["websocket-url"],
  });
  console.log(`Vuu Explorer exported to ${outDir}`);
};

const main = () => {
  const args = process.argv.slice(2);
  if (args[0] === "export") {
    runExport(args.slice(1));
    return;
  }
  const { values: flags } = parseArgs({
    args,
    options: {
      auth: { type: "string" },
      "auth-url": { type: "string" },
      cert: { type: "string" },
      config: { type: "string" },
      help: { short: "h", type: "boolean" },
      host: { type: "string" },
      insecure: { type: "boolean" },
      key: { type: "string" },
      "keycloak-client-id": { type: "string" },
      "keycloak-realm": { type: "string" },
      "keycloak-url": { type: "string" },
      label: { type: "string" },
      port: { type: "string" },
      version: { short: "v", type: "boolean" },
      "websocket-url": { type: "string" },
    },
    strict: true,
  });
  if (flags.help) {
    process.stdout.write(HELP);
    return;
  }
  if (flags.version) {
    const { version } = JSON.parse(
      readFileSync(path.join(packageRoot, "package.json"), "utf8"),
    );
    process.stdout.write(`${version}\n`);
    return;
  }

  const fromFlags = configFromEnv({
    [ENV_VARS.auth]: flags.auth,
    [ENV_VARS.authUrl]: flags["auth-url"],
    [ENV_VARS.cert]: flags.cert,
    [ENV_VARS.host]: flags.host,
    [ENV_VARS.insecure]: flags.insecure ? "true" : undefined,
    [ENV_VARS.key]: flags.key,
    [ENV_VARS.keycloakClientId]: flags["keycloak-client-id"],
    [ENV_VARS.keycloakRealm]: flags["keycloak-realm"],
    [ENV_VARS.keycloakUrl]: flags["keycloak-url"],
    [ENV_VARS.label]: flags.label,
    [ENV_VARS.port]: flags.port,
    [ENV_VARS.websocketUrl]: flags["websocket-url"],
  });
  const config = resolveConfig(
    fromFlags,
    configFromEnv(process.env),
    readConfigFile(flags.config ?? process.env[CONFIG_FILE_ENV_VAR]),
  );

  checkAppBuilt();
  const certificate =
    config.cert && config.key
      ? { cert: readPem(config.cert, "cert"), key: readPem(config.key, "key") }
      : undefined;

  const server = createExplorerServer({
    appDir,
    certificate,
    config,
    onError: (message) => console.error(`vuu-explorer: ${message}`),
  });
  server.on("error", (error: Error & { code?: string }) => {
    console.error(
      error.code === "EADDRINUSE"
        ? `vuu-explorer: port ${config.port} is in use, choose another with --port`
        : `vuu-explorer: ${error.message}`,
    );
    process.exit(1);
  });
  server.listen(config.port, config.host, () => {
    const address = server.address();
    const port =
      typeof address === "object" && address ? address.port : config.port;
    const protocol = certificate ? "https" : "http";
    console.log(`Vuu Explorer: ${protocol}://${config.host}:${port}/`);
    console.log(`  Vuu server: ${serverLabel(config)}`);
    if (config.auth === "keycloak") {
      console.log(`  sign-in   → Keycloak at ${config.keycloakUrl}`);
      console.log(`  token     → ${config.authUrl}`);
    } else {
      console.log(`  sign-in   → ${config.authUrl}`);
    }
    console.log(`  websocket → ${config.websocketUrl}`);
    if (config.auth === "keycloak" && config.keycloakUrl) {
      warnOfKeycloakRefusal(
        config,
        config.keycloakUrl,
        `${protocol}://${config.host}:${port}/`,
      );
    }
  });
};

const WILDCARD_HOSTS = new Set(["0.0.0.0", "::", "[::]"]);

/**
 * Says at startup when Keycloak won't accept sign-in from the address
 * printed above. Listening on every interface, there is no one address to
 * check; the app checks its own when it starts sign-in.
 */
const warnOfKeycloakRefusal = (
  config: ExplorerServerConfig,
  keycloakUrl: string,
  redirectUri: string,
) => {
  if (WILDCARD_HOSTS.has(config.host)) {
    return;
  }
  const options = {
    clientId: config.keycloakClientId,
    insecure: config.insecure,
    keycloakUrl,
    realm: config.keycloakRealm,
    redirectUri,
  };
  checkKeycloakClient(options).then((result) => {
    const problem = describeKeycloakCheck(result, options);
    if (problem) {
      console.error(`vuu-explorer: ${problem}.`);
    }
    if (result.status === "redirect-uri-rejected") {
      const { origin } = new URL(redirectUri);
      console.error(
        `  Sign-in will fail. Ask the Keycloak administrator to add ${origin}/* as a valid redirect URI and ${origin} as a web origin on that client, or start Explorer on a port the client already allows (--port).`,
      );
    } else if (result.status === "web-origin-rejected") {
      const { origin } = new URL(redirectUri);
      console.error(
        `  Sign-in will fail when Keycloak sends the browser back: the browser blocks the token. Ask the Keycloak administrator to add ${origin} as a web origin on that client (or + for the origins of its redirect URIs).`,
      );
    }
  });
};

try {
  main();
} catch (error) {
  const { code } = error as { code?: string };
  if (error instanceof ConfigError || code?.startsWith("ERR_PARSE_ARGS")) {
    console.error(`vuu-explorer: ${(error as Error).message}`);
    process.exit(1);
  }
  throw error;
}
