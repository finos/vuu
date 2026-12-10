import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import {
  CONFIG_FILE_ENV_VAR,
  ConfigError,
  DEFAULT_CONFIG,
  DEFAULT_CONFIG_FILE,
  DEFAULT_SERVER,
  ENV_VARS,
  type ExplorerConfigSource,
  type VuuServerConfig,
  configFromEnv,
  configFromFile,
  parseAuth,
  parseRestfulMethod,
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

Serves Vuu Explorer, and proxies its sign-in and websocket to the Vuu servers
it offers. Options and environment variables describe one Vuu server; list
several in the config file's vuu-servers, and users choose one in the app.

Options:
  --app <name>           The application the Vuu server serves (required)
  --environment <name>   The environment it's deployed in (required)
  --label <text>         The Vuu server's name in the app
                                                  (default "<app> (<environment>)")
  --auth <mode>          How users sign in: vuu-login (username and password)
                         or keycloak              (default ${DEFAULT_SERVER.auth})
  --restful-url <url>    The Vuu server's login url, used as given
                                                  (default ${DEFAULT_SERVER.restfulUrl})
  --restful-method <m>   GET or POST: how the Keycloak token is sent to
                         --restful-url, for --auth keycloak (default GET)
  --auth-url <url>       Keycloak server, for --auth keycloak
  --auth-realm <name>    Keycloak realm           (default vuu)
  --auth-client-id <id>  Keycloak client          (default vuu-portal)
  --websocket-url <url>  Vuu websocket url        (default ${DEFAULT_SERVER.websocketUrl})
  --port <number>        Port to listen on        (default ${DEFAULT_CONFIG.port})
  --host <name>          Host to listen on        (default ${DEFAULT_CONFIG.host})
  --cert <file>          Certificate (PEM), to serve HTTPS; needs --key
  --key <file>           Private key (PEM) for --cert
  --insecure             Accept an untrusted (e.g. self-signed) Vuu server
                         or Keycloak certificate
  --log-http             Log each request served, and each request proxied
                         to a Vuu server with its headers and response
                         (Authorization and cookie values redacted)
  --config <file>        Config file              (default ./${DEFAULT_CONFIG_FILE}, if present)
  -h, --help             Show this help
  -v, --version          Show the version

Each option can also be set in the environment (${Object.values(ENV_VARS).join(", ")})
or the config file (named by ${CONFIG_FILE_ENV_VAR}, or the default):

  {
    "explorer": { "port": 5190, "logHttp": false },
    "vuu-servers": [
      {
        "app": "trading",
        "environment": "uat",
        "auth": "vuu-login",
        "restfulUrl": "https://localhost:8443/api/authn",
        "websocketUrl": "wss://localhost:8090/websocket",
        "insecure": false
      }
    ]
  }

A vuu-servers entry also takes label, restfulMethod, authUrl, authRealm and
authClientId; the file also takes host, cert and key at the top level.
Options take precedence over the environment, and the environment over the
config file.

export writes the app to <directory>, for hosting on another web server.
Without urls, the app signs in at /api/authn and connects to /websocket on
its own host: the web server must proxy them to Vuu.

Export options:
  --app <name>, --environment <name>
                         The application and environment, to keep
                         workspaces per app
  --auth <mode>          vuu-login or keycloak
  --restful-url <url>    Where the browser signs in (url, or path such as /vuu/api/login)
  --restful-method <m>   GET or POST, for --auth keycloak (default GET)
  --auth-url <url>       Keycloak server, for --auth keycloak
  --auth-realm <name>, --auth-client-id <id>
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
      app: { type: "string" },
      auth: { type: "string" },
      environment: { type: "string" },
      "restful-url": { type: "string" },
      "restful-method": { type: "string" },
      force: { type: "boolean" },
      "auth-client-id": { type: "string" },
      "auth-realm": { type: "string" },
      "auth-url": { type: "string" },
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
    app: values.app,
    appDir,
    environment: values.environment,
    auth:
      values.auth === undefined ? undefined : parseAuth(values.auth, "--auth"),
    restfulUrl: values["restful-url"],
    restfulMethod:
      values["restful-method"] === undefined
        ? undefined
        : parseRestfulMethod(values["restful-method"], "--restful-method"),
    force: values.force,
    authClientId: values["auth-client-id"],
    authRealm: values["auth-realm"],
    authUrl: values["auth-url"],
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
      "restful-url": { type: "string" },
      "restful-method": { type: "string" },
      cert: { type: "string" },
      config: { type: "string" },
      help: { short: "h", type: "boolean" },
      host: { type: "string" },
      insecure: { type: "boolean" },
      key: { type: "string" },
      "auth-client-id": { type: "string" },
      "auth-realm": { type: "string" },
      "auth-url": { type: "string" },
      app: { type: "string" },
      environment: { type: "string" },
      label: { type: "string" },
      "log-http": { type: "boolean" },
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
    [ENV_VARS.restfulUrl]: flags["restful-url"],
    [ENV_VARS.restfulMethod]: flags["restful-method"],
    [ENV_VARS.cert]: flags.cert,
    [ENV_VARS.host]: flags.host,
    [ENV_VARS.insecure]: flags.insecure ? "true" : undefined,
    [ENV_VARS.key]: flags.key,
    [ENV_VARS.authClientId]: flags["auth-client-id"],
    [ENV_VARS.authRealm]: flags["auth-realm"],
    [ENV_VARS.authUrl]: flags["auth-url"],
    [ENV_VARS.app]: flags.app,
    [ENV_VARS.environment]: flags.environment,
    [ENV_VARS.label]: flags.label,
    [ENV_VARS.logHttp]: flags["log-http"] ? "true" : undefined,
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
    logHttp: config.logHttp
      ? (message) => console.log(`${new Date().toISOString()} ${message}`)
      : undefined,
    onError: (message) => console.error(`vuu-explorer: ${message}`),
    servers: config.servers,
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
    const appUrl = `${protocol}://${config.host}:${port}/`;
    console.log(`Vuu Explorer: ${appUrl}`);
    for (const vuuServer of config.servers) {
      console.log(`  Vuu server: ${serverLabel(vuuServer)}`);
      if (vuuServer.auth === "keycloak") {
        console.log(`    sign-in   → Keycloak at ${vuuServer.authUrl}`);
        console.log(`    token     → ${vuuServer.restfulUrl}`);
      } else {
        console.log(`    sign-in   → ${vuuServer.restfulUrl}`);
      }
      console.log(`    websocket → ${vuuServer.websocketUrl}`);
    }
    if (!WILDCARD_HOSTS.has(config.host)) {
      for (const vuuServer of config.servers) {
        warnOfKeycloakRefusal(vuuServer, appUrl);
      }
    }
  });
};

const WILDCARD_HOSTS = new Set(["0.0.0.0", "::", "[::]"]);

/**
 * Says at startup when Keycloak won't accept sign-in to a Vuu server from
 * the address printed above. Listening on every interface, there is no one
 * address to check; the app checks its own when it starts sign-in.
 */
const warnOfKeycloakRefusal = (
  vuuServer: VuuServerConfig,
  redirectUri: string,
) => {
  if (vuuServer.auth !== "keycloak" || !vuuServer.authUrl) {
    return;
  }
  const options = {
    clientId: vuuServer.authClientId,
    insecure: vuuServer.insecure,
    authUrl: vuuServer.authUrl,
    realm: vuuServer.authRealm,
    redirectUri,
  };
  checkKeycloakClient(options).then((result) => {
    const problem = describeKeycloakCheck(result, options);
    if (problem) {
      console.error(`vuu-explorer: ${serverLabel(vuuServer)}: ${problem}.`);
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
