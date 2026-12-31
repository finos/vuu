import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import http, { type IncomingMessage, type ServerResponse } from "node:http";
import https from "node:https";
import path from "node:path";
import { appAuthConfig, serverLabel, type VuuServerConfig } from "./config.ts";
import {
  checkKeycloakClient,
  describeKeycloakCheck,
} from "./keycloak-check.ts";
import {
  type HttpLogger,
  type ProxyErrorHandler,
  proxyRequest,
  proxyUpgrade,
} from "./proxy.ts";

const CONFIG_PATH = "/config.json";
const KEYCLOAK_CHECK_PATH = "/api/keycloak-check";
/** Each Vuu server's sign-in and websocket: /servers/<index>/restful, …/websocket. */
const SERVER_PATH = /^\/servers\/(\d+)(\/restful|\/websocket)$/;

/** The path the app signs in to the Vuu server at `index` through. */
export const serverRestfulPath = (index: number) => `/servers/${index}/restful`;
/** The path the app opens the websocket to the Vuu server at `index` on. */
export const serverWebsocketPath = (index: number) =>
  `/servers/${index}/websocket`;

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
  /** The Vuu servers offered, in the order the app lists them. */
  servers: VuuServerConfig[];
  onError: ProxyErrorHandler;
  /**
   * Logs each request served, and each request the proxy forwards with its
   * headers and the status returned. No logging without it.
   */
  logHttp?: HttpLogger;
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
 * The app's config.json, listing the Vuu servers: for each, its label, how
 * users sign in, the paths of this server that lead to it, and its own
 * websocket url, for the app to show.
 */
const serveConfig = async (
  req: IncomingMessage,
  res: ServerResponse,
  appDir: string,
  servers: VuuServerConfig[],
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
          vuuServers: servers.map((server, index) => ({
            id: String(index),
            app: server.app,
            environment: server.environment,
            label: serverLabel(server),
            ...appAuthConfig(server),
            restfulUrl: serverRestfulPath(index),
            websocketUrl: serverWebsocketPath(index),
            vuuWebsocketUrl: server.websocketUrl,
            savedFilters: server.savedFilters,
          })),
        }),
  );
};

/**
 * Answers whether Keycloak accepts the app's sign-in request to a Vuu
 * server (`server`, its index), for the redirect uri the app names, so the
 * app can explain a refusal before the browser goes to Keycloak. 404 unless
 * users sign in to that server with Keycloak.
 */
const serveKeycloakCheck = async (
  res: ServerResponse,
  searchParams: URLSearchParams,
  servers: VuuServerConfig[],
  onError: ProxyErrorHandler,
) => {
  const redirectUri = searchParams.get("redirect_uri");
  const config = servers[Number(searchParams.get("server") ?? "0")];
  if (config?.auth !== "keycloak" || !config.authUrl) {
    res.writeHead(404).end();
    return;
  }
  if (!redirectUri) {
    res.writeHead(400, { "content-type": "text/plain; charset=utf-8" });
    res.end("redirect_uri is required");
    return;
  }
  const options = {
    clientId: config.authClientId,
    insecure: config.insecure,
    authUrl: config.authUrl,
    realm: config.authRealm,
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
 * Serves the built Explorer, and proxies each Vuu server's sign-in and
 * websocket (/servers/<index>/restful and /servers/<index>/websocket), so
 * the browser only talks to this server. For Keycloak sign-in,
 * /api/keycloak-check asks Keycloak whether it accepts the app's sign-in
 * request. Not yet listening.
 */
export const createExplorerServer = ({
  appDir,
  certificate,
  logHttp,
  onError,
  servers,
}: ExplorerServerOptions) => {
  const root = path.resolve(appDir);
  const targets = servers.map((server) => ({
    restfulUrl: new URL(server.restfulUrl),
    proxyOptions: { insecure: server.insecure, logHttp, onError },
    websocketUrl: new URL(server.websocketUrl),
  }));

  /** The Vuu server a /servers/<index>/… path leads to, and which of its paths. */
  const route = (pathname: string) => {
    const match = SERVER_PATH.exec(pathname);
    const target = match ? targets[Number(match[1])] : undefined;
    return target && match
      ? { target, websocket: match[2] === "/websocket" }
      : undefined;
  };

  const handleRequest = (req: IncomingMessage, res: ServerResponse) => {
    if (logHttp) {
      const start = performance.now();
      res.on("finish", () =>
        logHttp(
          `${req.method} ${req.url} ${res.statusCode} ${Math.round(performance.now() - start)}ms`,
        ),
      );
    }
    const { pathname, searchParams } = new URL(
      req.url ?? "/",
      "http://localhost",
    );
    const serverRoute = route(pathname);
    if (serverRoute && !serverRoute.websocket) {
      const { restfulUrl, proxyOptions } = serverRoute.target;
      proxyRequest(req, res, restfulUrl, proxyOptions);
    } else {
      const isGet = req.method === "GET" || req.method === "HEAD";
      const serve =
        pathname === CONFIG_PATH && isGet
          ? serveConfig(req, res, root, servers)
          : pathname === KEYCLOAK_CHECK_PATH && req.method === "GET"
            ? serveKeycloakCheck(res, searchParams, servers, onError)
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
    logHttp?.(`${req.method} ${req.url} (upgrade)`);
    const { pathname } = new URL(req.url ?? "/", "http://localhost");
    const serverRoute = route(pathname);
    if (serverRoute?.websocket) {
      const { proxyOptions, websocketUrl } = serverRoute.target;
      proxyUpgrade(req, socket, head, websocketUrl, proxyOptions);
    } else {
      socket.end("HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n");
    }
  });

  return server;
};
