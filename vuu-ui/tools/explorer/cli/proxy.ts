import http, { type IncomingMessage, type ServerResponse } from "node:http";
import https from "node:https";
import net, { isIP } from "node:net";
import type { Duplex } from "node:stream";
import tls from "node:tls";

export type ProxyErrorHandler = (message: string) => void;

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

/** Forwards an HTTP request to `target`, and its response back. */
export const proxyRequest = (
  req: IncomingMessage,
  res: ServerResponse,
  target: URL,
  { insecure, onError }: { insecure: boolean; onError: ProxyErrorHandler },
) => {
  const client = target.protocol === "https:" ? https : http;
  const upstream = client.request(
    target,
    {
      headers: { ...req.headers, host: target.host },
      method: req.method,
      rejectUnauthorized: !insecure,
    },
    (upstreamRes) => {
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
  { insecure, onError }: { insecure: boolean; onError: ProxyErrorHandler },
) => {
  const secure = target.protocol === "wss:";
  const host = target.hostname.replace(/^\[|\]$/g, "");
  const port = Number(target.port || (secure ? 443 : 80));
  let connected = false;

  const forward = () => {
    connected = true;
    const lines = [`${req.method} ${target.pathname}${target.search} HTTP/1.1`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      const name = req.rawHeaders[i];
      const value =
        name.toLowerCase() === "host" ? target.host : req.rawHeaders[i + 1];
      lines.push(`${name}: ${value}`);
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
