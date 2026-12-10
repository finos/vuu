import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import http, { type IncomingMessage, type ServerResponse } from "node:http";
import https from "node:https";
import path from "node:path";
import {
  type AppAuthConfig,
  appAuthConfig,
  type ExplorerServerConfig,
  serverLabel,
} from "./config.ts";
import {
  checkKeycloakClient,
  describeKeycloakCheck,
} from "./keycloak-check.ts";
import { type ProxyErrorHandler, proxyRequest, proxyUpgrade } from "./proxy.ts";

const AUTH_PATH = "/api/authn";
const CONFIG_PATH = "/config.json";
const KEYCLOAK_CHECK_PATH = "/api/keycloak-check";
const WEBSOCKET_PATH = "/websocket";

const CONTENT_TYPES: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".webmanifest": "application/manifest+json",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

export interface ExplorerServerOptions {
  /** The built app: index.html, config.json and assets. */
  appDir: string;
  /** Certificate and key contents, for HTTPS. */
  certificate?: { cert: Buffer; key: Buffer };
  config: AppAuthConfig &
    Pick<
      ExplorerServerConfig,
      "authUrl" | "insecure" | "label" | "websocketUrl"
    >;
  onError: ProxyErrorHandler;
}

const isFile = async (filePath: string) =>
  (await stat(filePath).catch(() => undefined))?.isFile() === true;

const sendFile = (
  req: IncomingMessage,
  res: ServerResponse,
  filePath: string,
  cacheControl: string,
) => {
  res.writeHead(200, {
    "cache-control": cacheControl,
    "content-type":
      CONTENT_TYPES[path.extname(filePath)] ?? "application/octet-stream",
  });
  if (req.method === "HEAD") {
    res.end();
  } else {
    createReadStream(filePath).pipe(res);
  }
};

const serveApp = async (
  req: IncomingMessage,
  res: ServerResponse,
  appDir: string,
  pathname: string,
) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { allow: "GET, HEAD" }).end();
    return;
  }
  const filePath = path.join(
    appDir,
    path.normalize(decodeURIComponent(pathname)),
  );
  if (filePath.startsWith(appDir + path.sep) && (await isFile(filePath))) {
    // Built assets have content hashes in their names; the rest can change.
    const cacheControl = pathname.startsWith("/assets/")
      ? "public, max-age=31536000, immutable"
      : "no-cache";
    sendFile(req, res, filePath, cacheControl);
  } else if (path.extname(pathname) === "") {
    sendFile(req, res, path.join(appDir, "index.html"), "no-cache");
  } else {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
};

/**
 * The app's config.json, with how users sign in, and the Vuu server's label
 * and the websocket the proxy connects to, for the app to show: the app
 * itself connects to this server's /websocket.
 */
const serveConfig = async (
  req: IncomingMessage,
  res: ServerResponse,
  appDir: string,
  config: ExplorerServerOptions["config"],
) => {
  const appConfig = JSON.parse(
    await readFile(path.join(appDir, "config.json"), "utf8").catch(() => "{}"),
  );
  res.writeHead(200, {
    "cache-control": "no-cache",
    "content-type": CONTENT_TYPES[".json"],
  });
  res.end(
    req.method === "HEAD"
      ? undefined
      : JSON.stringify({
          ...appConfig,
          ...appAuthConfig(config),
          vuuServerLabel: serverLabel(config),
          vuuWebsocketUrl: config.websocketUrl,
        }),
  );
};

/**
 * Answers whether Keycloak accepts the app's sign-in request, for the
 * redirect uri the app names, so the app can explain a refusal before the
 * browser goes to Keycloak. 404 unless users sign in with Keycloak.
 */
const serveKeycloakCheck = async (
  res: ServerResponse,
  searchParams: URLSearchParams,
  config: ExplorerServerOptions["config"],
  onError: ProxyErrorHandler,
) => {
  const redirectUri = searchParams.get("redirect_uri");
  if (config.auth !== "keycloak" || !config.keycloakUrl) {
    res.writeHead(404).end();
    return;
  }
  if (!redirectUri) {
    res.writeHead(400, { "content-type": "text/plain; charset=utf-8" });
    res.end("redirect_uri is required");
    return;
  }
  const options = {
    clientId: config.keycloakClientId,
    insecure: config.insecure,
    keycloakUrl: config.keycloakUrl,
    realm: config.keycloakRealm,
    redirectUri,
  };
  const result = await checkKeycloakClient(options);
  const problem = describeKeycloakCheck(result, options);
  if (problem) {
    onError(problem);
  }
  res.writeHead(200, {
    "cache-control": "no-store",
    "content-type": CONTENT_TYPES[".json"],
  });
  res.end(JSON.stringify(result));
};

/**
 * Serves the built Explorer, and proxies /api/authn and /websocket to the
 * Vuu server, so the browser only talks to this server. For Keycloak
 * sign-in, /api/keycloak-check asks Keycloak whether it accepts the app's
 * sign-in request. Not yet listening.
 */
export const createExplorerServer = ({
  appDir,
  certificate,
  config,
  onError,
}: ExplorerServerOptions) => {
  const root = path.resolve(appDir);
  const authUrl = new URL(config.authUrl);
  const websocketUrl = new URL(config.websocketUrl);
  const proxyOptions = { insecure: config.insecure, onError };

  const handleRequest = (req: IncomingMessage, res: ServerResponse) => {
    const { pathname, searchParams } = new URL(
      req.url ?? "/",
      "http://localhost",
    );
    if (pathname === AUTH_PATH) {
      proxyRequest(req, res, authUrl, proxyOptions);
    } else {
      const isGet = req.method === "GET" || req.method === "HEAD";
      const serve =
        pathname === CONFIG_PATH && isGet
          ? serveConfig(req, res, root, config)
          : pathname === KEYCLOAK_CHECK_PATH && req.method === "GET"
            ? serveKeycloakCheck(res, searchParams, config, onError)
            : serveApp(req, res, root, pathname);
      serve.catch((error: Error) => {
        onError(error.message);
        if (!res.headersSent) res.writeHead(500);
        res.end();
      });
    }
  };

  const server = certificate
    ? https.createServer(certificate, handleRequest)
    : http.createServer(handleRequest);

  server.on("upgrade", (req, socket, head) => {
    const { pathname } = new URL(req.url ?? "/", "http://localhost");
    if (pathname === WEBSOCKET_PATH) {
      proxyUpgrade(req, socket, head, websocketUrl, proxyOptions);
    } else {
      socket.end("HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n");
    }
  });

  return server;
};
