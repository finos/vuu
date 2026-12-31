// @vitest-environment node
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import http, { type Server } from "node:http";
import net, { type AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeAll, afterAll, describe, expect, it } from "vitest";
import type { AppAuthConfig, VuuServerConfig } from "../cli/config.ts";
import { createExplorerServer } from "../cli/server.ts";

let appDir: string;
const servers: Server[] = [];

const listen = async (server: Server) => {
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return `127.0.0.1:${(server.address() as AddressInfo).port}`;
};

const startExplorer = (
  restfulUrl = "http://127.0.0.1:1/api/authn",
  websocketUrl = "ws://127.0.0.1:1/websocket",
  errors: string[] = [],
  authConfig: AppAuthConfig & Pick<VuuServerConfig, "savedFilters"> = {
    auth: "vuu-login",
  },
  log?: string[],
) =>
  listen(
    createExplorerServer({
      appDir,
      logHttp: log ? (message) => log.push(message) : undefined,
      servers: [
        {
          ...authConfig,
          app: "trading",
          environment: "uat",
          restfulUrl,
          insecure: false,
          websocketUrl,
        },
      ],
      onError: (message) => errors.push(message),
    }),
  );

beforeAll(() => {
  appDir = mkdtempSync(path.join(os.tmpdir(), "vuu-explorer-app-"));
  mkdirSync(path.join(appDir, "assets"));
  writeFileSync(path.join(appDir, "index.html"), "<!doctype html><p>app</p>");
  writeFileSync(path.join(appDir, "config.json"), "{}");
  writeFileSync(path.join(appDir, "assets", "app-abc123.js"), "export {};");
});

afterAll(() => rmSync(appDir, { force: true, recursive: true }));

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map(
      (server) =>
        new Promise((resolve) => {
          server.closeAllConnections();
          server.close(resolve);
        }),
    ),
  );
});

describe("serving the app", () => {
  it("serves files, with long caching only for hashed assets", async () => {
    const host = await startExplorer();
    const index = await fetch(`http://${host}/`);
    expect(index.status).toBe(200);
    expect(index.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(index.headers.get("cache-control")).toBe("no-cache");
    expect(await index.text()).toContain("<p>app</p>");

    const asset = await fetch(`http://${host}/assets/app-abc123.js`);
    expect(asset.headers.get("content-type")).toBe(
      "text/javascript; charset=utf-8",
    );
    expect(asset.headers.get("cache-control")).toContain("immutable");

    const config = await fetch(`http://${host}/config.json`);
    expect(config.headers.get("cache-control")).toBe("no-cache");
    expect(await config.json()).toEqual({
      vuuServers: [
        {
          auth: "vuu-login",
          restfulUrl: "/servers/0/restful",
          id: "0",
          app: "trading",
          environment: "uat",
          label: "trading (uat)",
          vuuWebsocketUrl: "ws://127.0.0.1:1/websocket",
          websocketUrl: "/servers/0/websocket",
        },
      ],
    });
  });

  it("serves the Keycloak settings in config.json for keycloak auth", async () => {
    const host = await startExplorer(undefined, undefined, [], {
      auth: "keycloak",
      authRealm: "vuu",
      authUrl: "https://keycloak:8443",
      restfulMethod: "POST",
    });
    expect(await (await fetch(`http://${host}/config.json`)).json()).toEqual({
      vuuServers: [
        {
          auth: "keycloak",
          restfulUrl: "/servers/0/restful",
          id: "0",
          authRealm: "vuu",
          authUrl: "https://keycloak:8443",
          restfulMethod: "POST",
          app: "trading",
          environment: "uat",
          label: "trading (uat)",
          vuuWebsocketUrl: "ws://127.0.0.1:1/websocket",
          websocketUrl: "/servers/0/websocket",
        },
      ],
    });
  });

  it("serves the Vuu server's saved filters in config.json", async () => {
    const savedFilters = {
      "SIMUL:instruments": [
        { name: "EUR", op: "=", column: "currency", value: "EUR" },
      ],
    };
    const host = await startExplorer(undefined, undefined, [], {
      auth: "vuu-login",
      savedFilters,
    });
    const config = await (await fetch(`http://${host}/config.json`)).json();
    expect(config.vuuServers[0].savedFilters).toEqual(savedFilters);
  });

  it("lists every Vuu server in config.json, each under its own paths", async () => {
    const server = (label: string, port: number): VuuServerConfig => ({
      auth: "vuu-login",
      restfulUrl: `http://127.0.0.1:${port}/api/authn`,
      insecure: false,
      label,
      websocketUrl: `ws://127.0.0.1:${port}/websocket`,
    });
    const host = await listen(
      createExplorerServer({
        appDir,
        onError: () => undefined,
        servers: [server("One", 1), server("Two", 2)],
      }),
    );
    const { vuuServers } = await (
      await fetch(`http://${host}/config.json`)
    ).json();
    expect(
      vuuServers.map(
        ({ restfulUrl, id, label, websocketUrl }: Record<string, string>) => ({
          restfulUrl,
          id,
          label,
          websocketUrl,
        }),
      ),
    ).toEqual([
      {
        restfulUrl: "/servers/0/restful",
        id: "0",
        label: "One",
        websocketUrl: "/servers/0/websocket",
      },
      {
        restfulUrl: "/servers/1/restful",
        id: "1",
        label: "Two",
        websocketUrl: "/servers/1/websocket",
      },
    ]);
  });

  it("serves index.html where Keycloak redirects back to", async () => {
    const host = await startExplorer();
    const res = await fetch(
      `http://${host}/?state=abc&session_state=def&code=ghi`,
    );
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("<p>app</p>");
  });

  it("serves index.html for app routes, and 404 for missing files", async () => {
    const host = await startExplorer();
    expect(
      await (await fetch(`http://${host}/layouts/prices`)).text(),
    ).toContain("<p>app</p>");
    expect((await fetch(`http://${host}/assets/missing.js`)).status).toBe(404);
  });

  it("serves nothing outside the app directory", async () => {
    const host = await startExplorer();
    const res = await fetch(`http://${host}/..%2f..%2fetc%2fpasswd.txt`);
    expect(res.status).toBe(404);
  });
});

describe("the sign-in proxy", () => {
  it("forwards /servers/0/restful to the auth url and returns its response", async () => {
    let received: {
      authorization?: string;
      body: string;
      cookie?: string;
      host?: string;
      method?: string;
      origin?: string;
      referer?: string;
      url?: string;
    } = { body: "" };
    const auth = http.createServer((req, res) => {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => {
        received = {
          authorization: req.headers.authorization,
          body,
          cookie: req.headers.cookie,
          host: req.headers.host,
          method: req.method,
          origin: req.headers.origin,
          referer: req.headers.referer,
          url: req.url,
        };
        res.writeHead(200, { "vuu-auth-token": "token-1" }).end();
      });
    });
    const authHost = await listen(auth);
    const host = await startExplorer(`http://${authHost}/auth/login`);

    const res = await fetch(`http://${host}/servers/0/restful`, {
      body: JSON.stringify({ password: "pw", username: "user" }),
      headers: {
        Cookie: "session=abc; vuu-explorer-login-wss%3A%2F%2Fa=x; theme=dark",
        Origin: "http://localhost:5190",
        Referer: "http://localhost:5190/layouts/prices",
      },
      method: "POST",
    });

    expect(res.status).toBe(200);
    expect(res.headers.get("vuu-auth-token")).toBe("token-1");
    expect(received).toEqual({
      authorization: undefined,
      body: '{"password":"pw","username":"user"}',
      cookie: "session=abc; theme=dark",
      host: authHost,
      method: "POST",
      origin: `http://${authHost}`,
      referer: `http://${authHost}/`,
      url: "/auth/login",
    });
  });

  it("forwards a Keycloak token for exchange", async () => {
    let authorization: string | undefined;
    const auth = http.createServer((req, res) => {
      authorization = req.headers.authorization;
      res.writeHead(200, { "content-type": "application/json" });
      res.end('{"token":"vuu-token"}');
    });
    const host = await startExplorer(`http://${await listen(auth)}/api/authn`);

    const res = await fetch(`http://${host}/servers/0/restful`, {
      headers: { Authorization: "Bearer keycloak-token" },
      method: "POST",
    });

    expect(await res.json()).toEqual({ token: "vuu-token" });
    expect(authorization).toBe("Bearer keycloak-token");
  });

  it("answers 502 when the auth server can't be reached", async () => {
    const errors: string[] = [];
    const host = await startExplorer(undefined, undefined, errors);
    const res = await fetch(`http://${host}/servers/0/restful`, {
      method: "POST",
    });
    expect(res.status).toBe(502);
    expect(errors).toHaveLength(1);
  });

  it("says why, when every address of the auth server refuses", async () => {
    const errors: string[] = [];
    const host = await startExplorer(
      "http://localhost:1/api/authn",
      undefined,
      errors,
    );
    await fetch(`http://${host}/servers/0/restful`, { method: "POST" });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(
      /^http:\/\/localhost:1\/api\/authn: .*ECONNREFUSED/,
    );
  });
});

const upgrade = (host: string, pathname: string, extraHeaders = "") =>
  new Promise<{ response: string; socket: net.Socket }>((resolve, reject) => {
    const [hostname, port] = host.split(":");
    const socket = net.connect({ host: hostname, port: Number(port) }, () => {
      socket.write(
        `GET ${pathname} HTTP/1.1\r\nHost: ${host}\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n${extraHeaders}\r\n`,
      );
    });
    socket.once("data", (data) =>
      resolve({ response: data.toString(), socket }),
    );
    socket.once("error", reject);
  });

describe("the websocket proxy", () => {
  it("forwards the upgrade to the websocket url, then relays both ways", async () => {
    let upgradeRequest: {
      cookie?: string;
      host?: string;
      origin?: string;
      url?: string;
    } = {};
    const vuu = http.createServer();
    vuu.on("upgrade", (req, socket) => {
      upgradeRequest = {
        cookie: req.headers.cookie,
        host: req.headers.host,
        origin: req.headers.origin,
        url: req.url,
      };
      socket.write(
        "HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n",
      );
      socket.on("data", (data) => socket.write(`echo:${data}`));
      socket.on("end", () => socket.destroy());
    });
    const vuuHost = await listen(vuu);
    // The fake Vuu server is plain HTTP, so the proxy's target is plain ws.
    // nosemgrep: javascript.lang.security.detect-insecure-websocket.detect-insecure-websocket
    const host = await startExplorer(undefined, `ws://${vuuHost}/websocket`);

    const { response, socket } = await upgrade(
      host,
      "/servers/0/websocket",
      "Origin: http://localhost:5190\r\nCookie: vuu-explorer-login-wss%3A%2F%2Fa=x\r\n",
    );
    expect(response).toMatch(/^HTTP\/1.1 101 /);
    expect(upgradeRequest).toEqual({
      cookie: undefined,
      host: vuuHost,
      origin: `http://${vuuHost}`,
      url: "/websocket",
    });

    const echoed = new Promise((resolve) =>
      socket.once("data", (d) => resolve(String(d))),
    );
    socket.write("ping");
    expect(await echoed).toBe("echo:ping");
    socket.destroy();
  });

  it("refuses upgrades on other paths, and answers 502 when Vuu can't be reached", async () => {
    const errors: string[] = [];
    const host = await startExplorer(undefined, undefined, errors);
    const other = await upgrade(host, "/other");
    expect(other.response).toMatch(/^HTTP\/1.1 404 /);
    other.socket.destroy();

    const unreachable = await upgrade(host, "/servers/0/websocket");
    expect(unreachable.response).toMatch(/^HTTP\/1.1 502 /);
    unreachable.socket.destroy();
    expect(errors).toHaveLength(1);
  });
});

/**
 * A stand-in for Keycloak, answering as Keycloak does. Its client vuu-portal
 * allows redirects to localhost:5190 and :5192, and only :5190 as a web
 * origin. The authorization endpoint answers 404 for an unknown realm, 400
 * for an unknown client or a redirect uri the client doesn't allow,
 * otherwise a redirect. The token endpoint refuses any code, with the CORS
 * header only for an allowed origin.
 */
const startKeycloak = () =>
  listen(
    http.createServer((req, res) => {
      const url = new URL(req.url ?? "/", "http://keycloak");
      if (!url.pathname.startsWith("/realms/vuu/")) {
        res.writeHead(404).end();
      } else if (url.pathname.endsWith("/token")) {
        const allowed = req.headers.origin === "http://localhost:5190";
        res
          .writeHead(400, {
            ...(allowed
              ? { "access-control-allow-origin": req.headers.origin }
              : {}),
            "content-type": "application/json",
          })
          .end('{"error":"invalid_grant"}');
      } else if (url.searchParams.get("client_id") !== "vuu-portal") {
        res.writeHead(400).end("<p>Client not found.</p>");
      } else if (
        !["http://localhost:5190/", "http://localhost:5192/"].includes(
          url.searchParams.get("redirect_uri") ?? "",
        )
      ) {
        res.writeHead(400).end("<p>Invalid parameter: redirect_uri</p>");
      } else {
        res.writeHead(302, { location: "http://localhost:5190/" }).end();
      }
    }),
  );

describe("the Keycloak sign-in check", () => {
  const check = async (
    host: string,
    redirectUri: string,
  ): Promise<{ status: string }> =>
    (
      await fetch(
        `http://${host}/api/keycloak-check?redirect_uri=${encodeURIComponent(redirectUri)}`,
      )
    ).json();

  it("reports whether Keycloak accepts the client, realm, redirect uri and web origin", async () => {
    const keycloak = await startKeycloak();
    const errors: string[] = [];
    const explorer = (authRealm?: string, authClientId?: string) =>
      startExplorer(undefined, undefined, errors, {
        auth: "keycloak",
        authClientId,
        authRealm,
        authUrl: `http://${keycloak}/`,
      });

    const host = await explorer();
    expect(await check(host, "http://localhost:5190/")).toEqual({
      status: "ok",
    });
    expect(await check(host, "http://localhost:5191/")).toEqual({
      status: "redirect-uri-rejected",
    });
    expect(await check(host, "http://localhost:5192/")).toEqual({
      status: "web-origin-rejected",
    });
    expect(errors).toEqual([
      "Keycloak client vuu-portal (realm vuu) doesn't allow http://localhost:5191/ as a redirect uri",
      "Keycloak client vuu-portal (realm vuu) doesn't allow http://localhost:5192 as a web origin",
    ]);

    expect(
      await check(await explorer("vuu", "other"), "http://localhost:5190/"),
    ).toEqual({ status: "client-not-found" });
    expect(
      await check(await explorer("other"), "http://localhost:5190/"),
    ).toEqual({ status: "realm-not-found" });
  });

  it("answers unknown when Keycloak can't be reached", async () => {
    const host = await startExplorer(undefined, undefined, [], {
      auth: "keycloak",
      authUrl: "http://127.0.0.1:1",
    });
    const result = await check(host, "http://localhost:5190/");
    expect(result.status).toBe("unknown");
  });

  it("is not served for username and password sign-in", async () => {
    const host = await startExplorer();
    const res = await fetch(
      `http://${host}/api/keycloak-check?redirect_uri=http://localhost:5190/`,
    );
    expect(res.status).toBe(404);
  });
});

describe("HTTP logging", () => {
  it("logs requests served, and proxied requests with their headers, secrets redacted", async () => {
    const auth = http.createServer((_req, res) => {
      res.writeHead(403, { "set-cookie": "session=abc" }).end();
    });
    const authHost = await listen(auth);
    const log: string[] = [];
    const host = await startExplorer(
      `http://${authHost}/api/login`,
      undefined,
      [],
      { auth: "vuu-login" },
      log,
    );

    await (await fetch(`http://${host}/config.json`)).text();
    await (
      await fetch(`http://${host}/servers/0/restful`, {
        headers: {
          Authorization: "Bearer secret-token",
          Origin: "http://localhost:5190",
        },
        method: "POST",
      })
    ).text();

    expect(log[0]).toMatch(/^GET \/config.json 200 \d+ms$/);
    const [forwarded, returned, served] = log.slice(1);
    expect(forwarded).toMatch(
      new RegExp(`^proxy → POST http://${authHost}/api/login\n`),
    );
    expect(forwarded).toMatch(new RegExp(`^ {4}host: ${authHost}$`, "im"));
    expect(forwarded).toMatch(
      new RegExp(`^ {4}origin: http://${authHost}$`, "im"),
    );
    expect(forwarded).toMatch(/^ {4}authorization: Bearer <redacted>$/im);
    expect(forwarded).not.toContain("secret-token");
    expect(returned).toMatch(
      new RegExp(`^proxy ← 403 Forbidden http://${authHost}/api/login\n`),
    );
    expect(returned).toMatch(/^ {4}set-cookie: <redacted>$/im);
    expect(served).toMatch(/^POST \/servers\/0\/restful 403 \d+ms$/);
  });

  it("logs the websocket upgrade and the status Vuu answers it with", async () => {
    const vuu = http.createServer();
    vuu.on("upgrade", (_req, socket) => {
      socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
    });
    const vuuHost = await listen(vuu);
    // The fake Vuu server is plain HTTP, so the proxy's target is plain ws.
    // nosemgrep: javascript.lang.security.detect-insecure-websocket.detect-insecure-websocket
    const vuuWebsocketUrl = `ws://${vuuHost}/websocket`;
    const log: string[] = [];
    const host = await startExplorer(
      undefined,
      vuuWebsocketUrl,
      [],
      { auth: "vuu-login" },
      log,
    );

    const { response, socket } = await upgrade(host, "/servers/0/websocket");
    socket.destroy();
    expect(response).toMatch(/^HTTP\/1.1 403 /);
    expect(log[0]).toBe("GET /servers/0/websocket (upgrade)");
    expect(log[1]).toMatch(
      new RegExp(`^proxy → GET ${vuuWebsocketUrl} \\(upgrade\\)\n`),
    );
    expect(log[2]).toBe(
      `proxy ← HTTP/1.1 403 Forbidden ${vuuWebsocketUrl} (upgrade)`,
    );
  });

  it("logs nothing unless asked", async () => {
    const log: string[] = [];
    const host = await startExplorer();
    await (await fetch(`http://${host}/config.json`)).text();
    expect(log).toEqual([]);
  });
});
