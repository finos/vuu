import http, { type IncomingMessage, type ServerResponse } from "node:http";
import https from "node:https";
import net, { isIP } from "node:net";
import type { Duplex } from "node:stream";
import tls from "node:tls";

export type ProxyErrorHandler = (message: string) => void;
/** Where HTTP logging goes, when it is on. */
export type HttpLogger = (message: string) => void;

export interface ProxyOptions {
  insecure: boolean;
  onError: ProxyErrorHandler;
  logHttp?: HttpLogger;
}

/** Headers whose values are secrets: logged by their scheme at most. */
const SECRET_HEADERS = new Set([
  "authorization",
  "cookie",
  "proxy-authorization",
  "set-cookie",
]);

const loggedValue = (name: string, value: string) => {
  if (!SECRET_HEADERS.has(name.toLowerCase())) return value;
  const scheme = /^(Basic|Bearer|Negotiate)\s/i.exec(value)?.[1];
  return scheme ? `${scheme} <redacted>` : "<redacted>";
};

/** Raw headers ([name, value, name, value, …]) as log lines, secrets redacted. */
export const formatHeaders = (rawHeaders: string[]) => {
  const lines: string[] = [];
  for (let i = 0; i < rawHeaders.length; i += 2) {
    lines.push(
      `    ${rawHeaders[i]}: ${loggedValue(rawHeaders[i], rawHeaders[i + 1])}`,
    );
  }
  return lines.join("\n");
};

/**
 * What went wrong. Connecting to a host with several addresses (localhost:
 * ::1 and 127.0.0.1) fails with an AggregateError whose own message is
 * empty, so its errors' messages are used.
 */
const reason = (error: Error & { code?: string }): string => {
  if (error.message) return error.message;
  if (error instanceof AggregateError && error.errors.length > 0) {
    return [...new Set(error.errors.map(reason))].join("; ");
  }
  return error.code ?? error.name;
};

const describe = (error: Error & { code?: string }, target: URL) => {
  const hint = /CERT|SELF_SIGNED|UNABLE_TO_VERIFY/.test(error.code ?? "")
    ? " (for a self-signed certificate, use --insecure)"
    : "";
  return `${target.href}: ${reason(error)}${hint}`;
};

/**
 * The http(s) origin of `target`: a websocket url's origin is its http
 * equivalent (wss://host → https://host).
 */
const httpOrigin = (target: URL) =>
  `${target.protocol.replace(/^ws/, "http")}//${target.host}`;

/**
 * The app keeps each Vuu server's sign-in in a cookie named with this prefix
 * (src/loginCookie.ts). They are for the app alone, never sent to a server.
 */
const LOGIN_COOKIE_PREFIX = "vuu-explorer-login-";

/** A Cookie header without the app's login cookies, if any are left. */
const withoutLoginCookies = (cookie: string) => {
  const kept = cookie
    .split(/;\s*/)
    .filter((pair) => pair !== "" && !pair.startsWith(LOGIN_COOKIE_PREFIX));
  return kept.length > 0 ? kept.join("; ") : undefined;
};

/**
 * The value a header forwarded to `target` carries, or undefined for one not
 * forwarded. Host, Origin and Referer name the target, not this server: a
 * server that checks where a request comes from (CORS, CSRF) refuses one
 * from another origin. Cookie loses the app's login cookies. Other headers
 * pass as sent.
 */
const forwardedValue = <T>(
  name: string,
  value: T,
  target: URL,
): T | string | undefined => {
  switch (name.toLowerCase()) {
    case "host":
      return target.host;
    case "origin":
      return httpOrigin(target);
    case "referer":
      return `${httpOrigin(target)}/`;
    case "cookie":
      return typeof value === "string" ? withoutLoginCookies(value) : value;
    default:
      return value;
  }
};

/** Raw headers ([name, value, name, value, …]) as forwarded to `target`. */
const forwardedRawHeaders = (rawHeaders: string[], target: URL) => {
  const forwarded: string[] = [];
  for (let i = 0; i < rawHeaders.length; i += 2) {
    const name = rawHeaders[i];
    const value = forwardedValue(name, rawHeaders[i + 1], target);
    if (value !== undefined) {
      forwarded.push(name, value);
    }
  }
  return forwarded;
};

/** Forwards an HTTP request to `target`, and its response back. */
export const proxyRequest = (
  req: IncomingMessage,
  res: ServerResponse,
  target: URL,
  { insecure, logHttp, onError }: ProxyOptions,
) => {
  const client = target.protocol === "https:" ? https : http;
  const rawHeaders = forwardedRawHeaders(req.rawHeaders, target);
  logHttp?.(
    `proxy → ${req.method} ${target.href}\n${formatHeaders(rawHeaders)}`,
  );
  const upstream = client.request(
    target,
    {
      headers: Object.fromEntries(
        Object.entries(req.headers)
          .map(([name, value]) => [name, forwardedValue(name, value, target)])
          .filter(([, value]) => value !== undefined),
      ),
      method: req.method,
      rejectUnauthorized: !insecure,
    },
    (upstreamRes) => {
      logHttp?.(
        `proxy ← ${upstreamRes.statusCode} ${upstreamRes.statusMessage} ${target.href}\n${formatHeaders(upstreamRes.rawHeaders)}`,
      );
      res.writeHead(upstreamRes.statusCode ?? 502, upstreamRes.headers);
      upstreamRes.pipe(res);
    },
  );
  upstream.on("error", (error) => {
    const message = describe(error, target);
    onError(message);
    if (!res.headersSent) {
      res.writeHead(502, { "content-type": "text/plain; charset=utf-8" });
    }
    res.end(`Vuu Explorer could not reach ${message}`);
  });
  req.pipe(upstream);
};

/**
 * Forwards a websocket upgrade request to `target`, then relays bytes both
 * ways until either side closes.
 */
export const proxyUpgrade = (
  req: IncomingMessage,
  socket: Duplex,
  head: Buffer,
  target: URL,
  { insecure, logHttp, onError }: ProxyOptions,
) => {
  const secure = target.protocol === "wss:";
  const host = target.hostname.replace(/^\[|\]$/g, "");
  const port = Number(target.port || (secure ? 443 : 80));
  let connected = false;

  const forward = () => {
    connected = true;
    const rawHeaders = forwardedRawHeaders(req.rawHeaders, target);
    const lines = [`${req.method} ${target.pathname}${target.search} HTTP/1.1`];
    for (let i = 0; i < rawHeaders.length; i += 2) {
      lines.push(`${rawHeaders[i]}: ${rawHeaders[i + 1]}`);
    }
    logHttp?.(
      `proxy → ${req.method} ${target.href} (upgrade)\n${formatHeaders(rawHeaders)}`,
    );
    if (logHttp) {
      upstream.once("data", (data: Buffer) => {
        const statusLine = data.toString("latin1").split("\r\n", 1)[0];
        logHttp(`proxy ← ${statusLine} ${target.href} (upgrade)`);
      });
    }
    upstream.write(`${lines.join("\r\n")}\r\n\r\n`);
    if (head.length > 0) {
      upstream.write(head);
    }
    upstream.pipe(socket);
    socket.pipe(upstream);
  };

  const upstream = secure
    ? tls.connect(
        {
          host,
          port,
          rejectUnauthorized: !insecure,
          servername: isIP(host) ? undefined : host,
        },
        forward,
      )
    : net.connect({ host, port }, forward);

  upstream.on("error", (error) => {
    onError(describe(error, target));
    if (connected) {
      socket.destroy();
    } else {
      socket.end("HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n");
    }
  });
  upstream.on("close", () => socket.destroy());
  socket.on("error", () => upstream.destroy());
  socket.on("close", () => upstream.destroy());
};
