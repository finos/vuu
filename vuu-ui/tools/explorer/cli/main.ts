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
  configFromEnv,
  configFromFile,
  resolveConfig,
} from "./config.ts";
import { createExplorerServer } from "./server.ts";

// Both this file (cli/main.ts) and its build (dist/vuu-explorer.js) sit one
// level below the package root.
const packageRoot = fileURLToPath(new URL("..", import.meta.url));
const appDir = path.join(packageRoot, "dist", "app");

const HELP = `Usage: vuu-explorer [options]

Serves Vuu Explorer, and proxies its sign-in and websocket to a Vuu server.

Options:
  --auth-url <url>       Vuu authentication url   (default ${DEFAULT_CONFIG.authUrl})
  --websocket-url <url>  Vuu websocket url        (default ${DEFAULT_CONFIG.websocketUrl})
  --port <number>        Port to listen on        (default ${DEFAULT_CONFIG.port})
  --host <name>          Host to listen on        (default ${DEFAULT_CONFIG.host})
  --cert <file>          Certificate (PEM), to serve HTTPS; needs --key
  --key <file>           Private key (PEM) for --cert
  --insecure             Accept an untrusted (e.g. self-signed) Vuu server certificate
  --config <file>        Config file              (default ./${DEFAULT_CONFIG_FILE}, if present)
  -h, --help             Show this help
  -v, --version          Show the version

Each option can also be set in the config file (authUrl, websocketUrl, port,
host, cert, key, insecure) or the environment (${Object.values(ENV_VARS).join(", ")};
config file: ${CONFIG_FILE_ENV_VAR}). Options take precedence over the
environment, and the environment over the config file.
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

const main = () => {
  const { values: flags } = parseArgs({
    options: {
      "auth-url": { type: "string" },
      cert: { type: "string" },
      config: { type: "string" },
      help: { short: "h", type: "boolean" },
      host: { type: "string" },
      insecure: { type: "boolean" },
      key: { type: "string" },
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
    [ENV_VARS.authUrl]: flags["auth-url"],
    [ENV_VARS.cert]: flags.cert,
    [ENV_VARS.host]: flags.host,
    [ENV_VARS.insecure]: flags.insecure ? "true" : undefined,
    [ENV_VARS.key]: flags.key,
    [ENV_VARS.port]: flags.port,
    [ENV_VARS.websocketUrl]: flags["websocket-url"],
  });
  const config = resolveConfig(
    fromFlags,
    configFromEnv(process.env),
    readConfigFile(flags.config ?? process.env[CONFIG_FILE_ENV_VAR]),
  );

  if (!existsSync(path.join(appDir, "index.html"))) {
    throw new ConfigError(
      `the app isn't built: ${appDir} has no index.html (npm run build)`,
    );
  }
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
    console.log(`  sign-in   → ${config.authUrl}`);
    console.log(`  websocket → ${config.websocketUrl}`);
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
