# How Vuu Explorer works

This describes what `vuu-explorer` does with each request, how the app finds
the Vuu servers, and where state is kept. For installing and running it, see
the [README](./README.md).

## The pieces

- **The app**: a single-page React app, built to static files (`app/` in the
  published package). It has no server-side code.
- **`vuu-explorer`**: a small Node.js server (`bin/vuu-explorer.js`, built
  from `cli/`) that serves the app and forwards two kinds of request to
  each Vuu server. It uses only Node's built-in modules.
- **The Vuu servers**: one or more, listed in the config file's
  `vuu-servers`. Each has an authentication endpoint (`restfulUrl`, by default
  `https://localhost:8443/api/authn`) and a websocket (`websocketUrl`, by
  default `wss://localhost:8090/websocket`). The user chooses one on the
  sign-in page.

```mermaid
flowchart LR
  browser["Browser<br/>(the app)"]
  explorer["vuu-explorer<br/>localhost:5190"]
  auth["Vuu auth<br/>restfulUrl"]
  ws["Vuu websocket<br/>websocketUrl"]
  browser -- "GET / , /assets/* , /config.json" --> explorer
  browser -- "POST /servers/n/restful" --> explorer
  browser -- "/servers/n/websocket (upgrade)" --> explorer
  explorer -- "POST" --> auth
  explorer -- "websocket" --> ws
```

The browser only ever talks to `vuu-explorer`. That is why the Vuu server
doesn't need to allow cross-origin requests (the core Vuu server sends no CORS
headers), and why the browser doesn't need to trust the Vuu server's
certificate.

## What vuu-explorer does with each request

| Request | What happens |
| --- | --- |
| `/servers/<n>/restful`, any method | Forwarded to the `restfulUrl` of server `n`, its index in `vuu-servers` (see below) |
| `/servers/<n>/websocket` with `Upgrade` | Forwarded to the `websocketUrl` of server `n` (see below) |
| `GET /config.json` | The app's `config.json`, plus `vuuServers` (see below) |
| `GET /api/keycloak-check?server=<n>&redirect_uri=…` | When server `n` (default 0) uses `keycloak` auth, whether Keycloak accepts the sign-in request (see below); otherwise `404` |
| `GET` / `HEAD` of a file in the app | The file. Files under `/assets/` have a content hash in their name and are cached for a year; everything else is `no-cache` |
| `GET` / `HEAD` of a path with no extension | `index.html` |
| Any other path with an extension | `404` |
| Any other method | `405` |
| An upgrade on any other path | `404`, connection closed |

Paths are resolved inside the app directory only; a path that leads outside
it (`..`) is a `404`.

### Sign-in: `/servers/<n>/restful`

For a username and password, or a Keycloak token to exchange (in the
`Authorization` header), the request is sent on to `restfulUrl` with the same
method, headers and body,
except that `Host` is set to the auth server's host. The request goes to
`restfulUrl` exactly as configured, whatever its path (`/api/authn`,
`/api/login`, …). The response comes back unchanged: status, headers
(including `vuu-auth-token` and any cookies) and body.

If the auth server can't be reached, or its certificate is refused, the
browser gets a `502` and `vuu-explorer` logs the reason. An untrusted
certificate is refused unless `insecure` is set; the log suggests
`--insecure` when that is the cause.

### The websocket: `/servers/<n>/websocket`

`vuu-explorer` opens a TCP connection (TLS for `wss:`) to the websocket's
host and port, and replays the browser's upgrade request on it: the same
headers, with `Host` set to the Vuu server's host, and `websocketUrl`'s path
and query in place of the browser's. After that it copies bytes both ways
without reading them, until either side closes. The Vuu server answers the
upgrade itself; `vuu-explorer` takes no part in the websocket protocol.

If the Vuu server can't be reached before the upgrade, the browser gets a
`502`. A failure after it closes the browser's connection, which the app
shows as Disconnected.

## How the app finds the Vuu servers

On start the app fetches `config.json` from its own location. `vuu-explorer`
serves it with `vuuServers`, a list with an entry for each Vuu server:

| Field | Used for | When it is missing |
| --- | --- | --- |
| `id` | Which server: its index in `vuu-servers` | Its position in the list |
| `app` | The application the server serves: workspaces and settings are kept per app | The host of `vuuWebsocketUrl` or `websocketUrl` |
| `environment` | The environment the server is deployed in: a workspace can be kept to one | None: every workspace is kept for the app |
| `label` | The server's name, on the sign-in page and with the connection state | `<app> (<environment>)`, or `app` |
| `auth` | `vuu-login` or `keycloak`: how users sign in | `vuu-login` |
| `restfulUrl` | Where the login form posts the username and password, or the Keycloak token is exchanged: `/servers/<n>/restful` | `/api/authn` on the app's host |
| `authUrl`, `authRealm`, `authClientId` | The Keycloak server, realm and client, for `keycloak` | Realm `vuu`, client `vuu-portal`; no url is an error the app shows |
| `websocketUrl` | The websocket the app connects to: `/servers/<n>/websocket` on the app's host | `ws(s)://<app host>/websocket` |
| `savedFilters` | Saved filters for the server's tables, by table, added to each user's saved filters (see [Where state is kept](#where-state-is-kept)) | None |
| `vuuWebsocketUrl` | The server's own websocket: shown with the connection state at the foot of the side panel (its host, and the full url in a tooltip), and the key a kept sign-in is stored under | `websocketUrl` |

With more than one server, the sign-in page asks which to use. It starts with
the server last signed in to in this browser. Signing in remembers the
server for the browser tab, so that Keycloak's redirect back, or a reload,
carries on with it. Log out forgets it and shows the choice again: there is
no switching server while signed in, since leaving a Keycloak server means
signing out of Keycloak, and so signing in again anyway.

Without `vuuServers`, the app reads one server from the top level of
`config.json`, with the same fields. The `config.json` built into the app is
empty, so a served app uses its own host for both urls. `vuu-explorer export`
copies the app and writes `config.json` with the urls given to it, and `auth`
and the Keycloak settings if given. An exported app with an empty
`config.json` needs a web server that forwards `/api/authn` and `/websocket`
the way `vuu-explorer` does. If its urls point straight at the Vuu server,
the browser calls them itself, so the Vuu server must allow the app's origin
and the browser must trust its certificate.

## Signing in

With `vuu-login`:

1. The login form posts `{ "username", "password" }` as JSON to `restfulUrl`.
2. The Vuu auth endpoint answers with the token in the `vuu-auth-token`
   response header.
3. The app opens the websocket (from a web worker) and sends a `LOGIN`
   message with the token. Once the server accepts it, the app shows the
   tables.

With `keycloak`, there is no login form. With one Vuu server, sign-in starts
as soon as the page opens; with several, when **Sign in with Keycloak** is
pressed, or straight away when Keycloak sends the browser back:

1. The app asks `vuu-explorer` (`/api/keycloak-check`) whether Keycloak
   accepts the client, realm and the page's address as the redirect uri.
   `vuu-explorer` requests the client's authorization endpoint with that
   redirect uri, as the browser would, and reads Keycloak's answer: a
   redirect means yes; a `400` naming `redirect_uri` or "Client not found",
   or a `404` for the realm, means no. When the redirect is allowed, it
   then posts a made-up code to the token endpoint with the page's origin:
   Keycloak refuses the code, but answers with
   `Access-Control-Allow-Origin` only if that origin is a web origin of the
   client. Without it the browser would block the real token request after
   sign-in. On any of these the app says what to change instead of sending
   the browser to Keycloak.
   `vuu-explorer` makes the same check at startup, for each Keycloak
   server and the address it prints. When Keycloak can't be asked, sign-in carries on.
2. The app sends the browser to Keycloak (authorization code flow with
   PKCE). Keycloak sends it back to the page's own address, with the result
   in the url's fragment, which the browser keeps to itself: `vuu-explorer`
   only serves `index.html` for it. The page must be secure (HTTPS, or
   `localhost`) for the browser's crypto API that PKCE needs.
3. The app posts the Keycloak token to `restfulUrl` as
   `Authorization: Bearer <token>`. The Vuu server answers with JSON
   `{ "token": "…" }`.
4. The app connects with that token, as above.

A failure at any step shows its reason, with a button to try again: Keycloak
refusing the client, realm, redirect uri or web origin, Keycloak unreachable, the token refused (`401`), the user not allowed (`403`), the
auth service unavailable (`503`), or the connection refused. Log out writes
any saved state still pending, closes the tables, so their subscriptions
end, then disconnects from the Vuu server and signs out of Keycloak, which
sends the browser back to the app, and so to the sign-in page.

The token is kept in memory only. Reloading the page, or Log out, means
signing in again. `vuu-explorer` neither checks nor stores credentials or
tokens: authentication is the Vuu server's.

## TLS

There are two separate connections, each with its own setting:

- **Browser to `vuu-explorer`**: plain HTTP, unless `cert` and `key` are
  given; then HTTPS (and `wss:` for the websocket).
- **`vuu-explorer` to Vuu**: whatever `restfulUrl` and `websocketUrl` say.
  Certificates are checked against Node's trusted roots, unless `insecure`
  is set.

## Settings

Each setting comes from, in order of precedence: a command-line option, an
environment variable, the config file (`vuu-explorer.config.json` in the
current directory, or the one named by `--config` / `VUU_EXPLORER_CONFIG`),
or the default. The [README](./README.md#settings) lists them. Bad values stop
`vuu-explorer` with a message naming where the value came from.

## Where state is kept

Everything but the sign-in is in the browser's local storage, so it is per
browser and per origin (the host and port the app is served from):

- Workspaces and each panel's settings (columns, sort, filters, quick
  filter values, filter bar and footer shown, column sets and the set
  shown), for each app: keys starting
  `vuu-workspace:vuu-explorer%3A<app>:vuu-explorer:<user>`. A workspace kept
  to one environment is under
  `vuu-workspace:vuu-explorer%3A<app>%3A<environment>:vuu-explorer:<user>`
  instead, and so is which workspaces are open in each environment (when
  the app has more than one).
- Application settings, for each app: keys starting
  `vuu-portal:vuu-explorer%3A<app>:state:<user>`. Saved filters are its
  `filters`, by table. The server's `savedFilters` are added to them after
  sign-in, each once: `seeded-filters` records the names added, by table,
  so a filter the user deletes or renames isn't added again.
- The Vuu server last signed in to, chosen first on the sign-in page:
  `vuu-explorer:last-server`. The server signed in to in a tab is in session
  storage, `vuu-explorer:server`.
- The colour mode chosen in the user menu (Light, Dark or System), for
  every user of the browser: `vuu-explorer:colour-mode`. With none, the
  app follows the system.
- The theme chosen, `vuu-explorer:theme`, and how Linen has been adjusted,
  `vuu-explorer:linen-levers`, also for every user of the browser.

A username and password sign-in is kept in a cookie for each Vuu server,
`vuu-explorer-login-<server>`: the user name and the Vuu token the server
issued, never the password. It expires with the token, and after a day at
most. On load, Explorer connects with the token; if the server refuses it,
the cookie is dropped and the login form shows. Log out deletes it. The
cookie is `SameSite=Strict`, and `Secure` when the app is served over HTTPS.
Keycloak keeps its own sign-in.

`vuu-explorer` stores nothing.

A workspace link (**Copy link** on a workspace's menu) holds the workspace
itself: `#workspace=<data>`, where the data is the JSON of the workspace's
name, its snapshot (layout and each panel's settings), the app, and the
user's saved filters for its tables, compressed (deflate) and base64url
encoded. Being in the fragment, it is never sent to `vuu-explorer`. On
load, before sign-in, the app moves the data to session storage
(`vuu-explorer:workspace-link`) and takes it out of the url, whose fragment
Keycloak's redirect back uses. A link pasted into the address bar of a page
already open changes only the fragment, so the app takes it from there when
the fragment changes too. Once workspaces have loaded after sign-in, it
creates a workspace from it, and adds the filters to the user's, keeping any
of the same name.

**Saved state…** in the user menu opens the Saved state dialog from
`@vuu-ui/core`. It lists the application settings and, under Workspaces, the
user's workspaces, and the user can clear any of them. Clearing a workspace
deletes it.

## Development

`npm run dev` runs the app from source with Vite. Vite's dev server does the
forwarding of `/restful` and `/websocket` to one Vuu server, at
`VUU_RESTFUL_URL` and `VUU_WEBSOCKET_URL` (or the same defaults), and serves
`config.json` listing that server, with its `app` and `environment`
(`VUU_SERVER_APP` and `VUU_SERVER_ENVIRONMENT`, default `vuu` and `dev`),
`label` (`VUU_SERVER_LABEL`) and `vuuWebsocketUrl`. Unlike
`vuu-explorer`, it accepts any Vuu certificate.

## The published package

`npm run build` writes the package to `dist/`:

- `app/`: the app, with React, Salt, the Vuu libraries and the filter-table
  feature bundled into it. Asset paths are relative, so it can be served
  from any path.
- `bin/vuu-explorer.js`: the command, bundled.
- `package.json`: the `vuu-explorer` command and no dependencies.
- `README.md`.

Explorer is published on its own (`npm run publish:npm` in `tools/explorer`),
not with the other `@vuu-ui` packages, and has its own version.

## What it doesn't do

- It has no access control of its own. Anyone who can reach it can load the
  app and try to sign in, and every forwarded request is the Vuu server's to
  authenticate. Use `host` to limit which network interfaces it listens on.
- It doesn't log requests: only startup, and failures to reach Vuu.
- It doesn't limit request sizes or rates.
