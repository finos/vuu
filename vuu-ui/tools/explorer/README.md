# Vuu Explorer

Browse and filter the tables of any [Vuu](https://github.com/finos/vuu) server
in the browser. Sign in, pick tables from the server's table list, arrange
them in workspaces, and filter and sort them. Workspaces save themselves as
you work.

## Run it

You need Node.js 22.12 or later, and a running Vuu server.

```sh
npx @vuu-ui/explorer --app trading --environment uat \
  --restful-url https://vuu.example.com:8443/api/authn \
  --websocket-url wss://vuu.example.com:8090/websocket
```

Then open http://localhost:5190/ and sign in with your Vuu username and
password. Explorer keeps the sign-in for a day, or until the Vuu server's
token expires, so a reload reconnects without asking again. Log out, in the
user menu, ends it.

`vuu-explorer` serves the app, and passes its sign-in requests and websocket
on to the Vuu server, so the browser only talks to `vuu-explorer`. The Vuu
server doesn't need to allow cross-origin requests, and the browser doesn't
need to trust its certificate. [How it works](./HOW-IT-WORKS.md) describes
exactly what it does with each request.

To install it instead:

```sh
npm install --global @vuu-ui/explorer
vuu-explorer --help
```

## Settings

| Option | Config file | Environment | Default |
| --- | --- | --- | --- |
| `--port` | `explorer.port` | `VUU_EXPLORER_PORT` | `5190` |
| `--host` | `host` | `VUU_EXPLORER_HOST` | `localhost` |
| `--cert` | `cert` | `VUU_EXPLORER_CERT` | |
| `--key` | `key` | `VUU_EXPLORER_KEY` | |
| `--app` | `vuu-servers[].app` | `VUU_SERVER_APP` | required |
| `--environment` | `vuu-servers[].environment` | `VUU_SERVER_ENVIRONMENT` | required |
| `--label` | `vuu-servers[].label` | `VUU_SERVER_LABEL` | `<app> (<environment>)` |
| `--auth` | `vuu-servers[].auth` | `VUU_EXPLORER_AUTH` | `vuu-login` |
| `--restful-url` | `vuu-servers[].restfulUrl` | `VUU_RESTFUL_URL` | `https://localhost:8443/api/authn` |
| `--restful-method` | `vuu-servers[].restfulMethod` | `VUU_RESTFUL_METHOD` | `GET` |
| `--websocket-url` | `vuu-servers[].websocketUrl` | `VUU_WEBSOCKET_URL` | `wss://localhost:8090/websocket` |
| `--auth-url` | `vuu-servers[].authUrl` | `VUU_AUTH_URL` | |
| `--auth-realm` | `vuu-servers[].authRealm` | `VUU_AUTH_REALM` | `vuu` |
| `--auth-client-id` | `vuu-servers[].authClientId` | `VUU_AUTH_CLIENT_ID` | `vuu-portal` |
| `--insecure` | `vuu-servers[].insecure` | `VUU_EXPLORER_INSECURE` | `false` |
| `--log-http` | `explorer.logHttp` | `VUU_EXPLORER_LOG_HTTP` | `false` |

`restfulUrl` is the Vuu server's login url, used exactly as given: give the
whole url, path included, such as `https://vuu.example.com:8443/api/login`.
`authUrl`, `authRealm` and `authClientId` are the Keycloak server, realm and
client, for `keycloak` auth. `restfulMethod`, also for `keycloak` auth, is how
the app sends the Keycloak token to `restfulUrl`: `GET` (the default) or
`POST`, whichever the Vuu server's token exchange accepts. With `vuu-login`,
the username and password are always POSTed.

Options take precedence over environment variables, and environment variables
over the config file. The Vuu server options and environment variables
describe one server: given any of them, Explorer offers that server instead of
the config file's `vuu-servers`.

The config file is `vuu-explorer.config.json` in the current directory, if
there is one, or the file named by `--config` or `VUU_EXPLORER_CONFIG`:

```json
{
  "explorer": { "port": 443 },
  "host": "0.0.0.0",
  "cert": "tls/explorer.crt",
  "key": "tls/explorer.key",
  "vuu-servers": [
    {
      "app": "trading",
      "environment": "uat",
      "auth": "keycloak",
      "authUrl": "https://keycloak-uat.example.com",
      "authClientId": "trading-ui",
      "restfulUrl": "https://trading-uat.example.com:8443/api/login",
      "websocketUrl": "wss://trading-uat.example.com:8090/websocket"
    },
    {
      "app": "trading",
      "environment": "prod",
      "auth": "keycloak",
      "authUrl": "https://keycloak.example.com",
      "authClientId": "trading-ui",
      "restfulUrl": "https://trading.example.com:8443/api/login",
      "websocketUrl": "wss://trading.example.com:8090/websocket"
    },
    {
      "app": "refdata",
      "environment": "prod",
      "label": "Reference data",
      "restfulUrl": "https://refdata.example.com:8443/api/authn",
      "websocketUrl": "wss://refdata.example.com:8090/websocket"
    }
  ]
}
```

- **`explorer`** holds the settings of Explorer itself: `port`, and
  `logHttp`.
- **`vuu-servers`** lists the Vuu servers Explorer offers. Each names the
  `app` it serves and the `environment` it is deployed in, and says how to
  sign in to it and reach it. The servers of one app, in each of its
  environments, have the same tables. With more than one server, the
  sign-in page asks which to use, choosing the last one used first. Its
  `label`, by default `<app> (<environment>)`, is shown there and beside
  the connection state. To use another server, log out and choose it.
- **Workspaces** belong to an app: a workspace made in one environment is
  seen in all of that app's environments. Its menu in the side panel can
  keep it to the environment signed in to (**Only in uat**), and share it
  again (**Share with all trading environments**). Workspaces of one app
  are never seen in another.
- **`savedFilters`**, in a Vuu server's entry, are saved filters for its
  tables (see [Saved filters from the config](#saved-filters-from-the-config)).
  They can be given in the config file only.
- Paths to `cert` and `key` in the file are relative to the file.

- **HTTPS**: give `cert` and `key` (PEM files) to serve over HTTPS.
- **`host`**: `localhost` accepts connections from this machine only. Use
  `0.0.0.0` to accept them from other machines.
- **`logHttp`**: log each request Explorer serves, with its status and
  time, and each request its proxy forwards to a Vuu server: the url, the
  headers sent, and the status and headers returned. Authorization and
  cookie values are redacted. Use it to see why a Vuu server refuses
  sign-in or the websocket.
- **`insecure`**: accept a Vuu server or Keycloak certificate that isn't
  trusted, such as the self-signed certificate of a development server.
  Leave it off for servers with a trusted certificate.
- **`auth`**: `vuu-login` shows a login form, whose username and password
  the Vuu server checks at `restfulUrl`. `keycloak` signs users in through
  Keycloak instead: see below.

## Sign in with Keycloak

```sh
npx @vuu-ui/explorer --auth keycloak --auth-url https://keycloak.example.com
```

Explorer sends the browser to Keycloak to sign in, and Keycloak sends it back
to Explorer. Explorer then posts the Keycloak token to the Vuu server's
`restfulUrl`, as `Authorization: Bearer <token>`, for a Vuu token, and connects
with that.

- **Keycloak client**: on the client (`vuu-portal` in realm `vuu`, unless
  you set `authClientId` and `authRealm`), add Explorer's address as
  a valid redirect URI, for example `https://explorer.example.com:5190/*`,
  and its origin, `https://explorer.example.com:5190`, as a web origin. The
  client must be public, with the standard (authorization code) flow.
  `vuu-explorer` checks this when it starts, and the app checks it again
  before sending the browser to Keycloak: if Keycloak would refuse the
  address or the web origin, or doesn't know the client or realm, Explorer
  says what to change instead of leaving the browser on Keycloak's error
  page, or failing with "Failed to fetch" when Keycloak sends it back. Keycloak's
  certificate must be trusted for the check, or `insecure` set.
- **HTTPS**: Keycloak's sign-in needs a secure page. Serve Explorer over
  HTTPS (`cert` and `key`) unless the browser opens it at `localhost`.
- **The Vuu server** must check the Keycloak token at its auth endpoint and
  answer with a Vuu token, as JSON `{ "token": "…" }`. None of Vuu's example
  servers does this yet.

If Keycloak or the Vuu server turns the sign-in down, Explorer says why, with
a button to try again. Log out signs out of Keycloak too.

## Host it on your own web server

`vuu-explorer export` writes the app as static files, to serve from your own
web server:

```sh
npx @vuu-ui/explorer export ./explorer
```

By default the app signs in at `/api/authn` and connects to `/websocket` on
the host that serves it, so your web server must pass those on to the Vuu
server. To point the app somewhere else, give the urls when you export:

```sh
npx @vuu-ui/explorer export ./explorer \
  --restful-url /vuu/api/authn \
  --websocket-url wss://vuu.example.com/websocket
```

For Keycloak sign-in, add `--auth keycloak --auth-url <url>` (and
`--auth-realm`, `--auth-client-id` if they aren't the defaults).

They are written to `config.json` in the exported directory, which you can
also edit, for instance to add `savedFilters`. The browser calls these urls itself, so a Vuu server on another
origin must allow cross-origin requests from the app's origin.

The app uses relative paths for its files, so it can be served from any path.
`export` refuses a directory that isn't empty, unless you add `--force`.

## Workspaces

Every workspace is saved as it changes, with the tables in it and their
settings. The Workspaces side panel lists them: New workspace starts one, and
each has Rename, Duplicate, Copy link and Delete. Closing a workspace's tab keeps the
workspace; select it in the side panel to open it again.

### Workspace links

**Copy link** copies a link to the workspace: its layout, the tables in it
and their settings (columns, sort, filters, column sets), and your saved
filters for those tables. Send it to anyone who uses Explorer at the same
address. Opening it, once signed in, adds the workspace to their own, named
as yours was (with a number after it if they have one of that name), and
adds the saved filters to theirs; a saved filter they have of the same name
is kept. Nothing is shared after that: each has their own copy.

The workspace is in the link itself, compressed, after the `#`, so it is
never sent to a server. A link from another app opens too, with a warning
that its tables may not be on the server signed in to.

## Saved filters

A filter in a table panel's filter bar is saved by giving it a name: adding
a filter starts renaming it, and **Rename** on its menu names it later.
Saved filters belong to the table, not the panel: every panel of that table,
in any workspace, offers them. **Saved filters** (the folder icon beside Add
filter) lists them; choosing one adds it to the bar and applies it. Deleting
a named filter from the bar deletes it from your saved filters. The quick
filters are separate, and aren't saved this way.

## Saved filters from the config

A Vuu server's entry in the config file can list saved filters for its
tables, by table (`<module>:<table>`), in the form Explorer saves a user's
filters:

```json
{
  "vuu-servers": [
    {
      "app": "trading",
      "environment": "uat",
      "savedFilters": {
        "SIMUL:instruments": [
          { "name": "Euro", "op": "=", "column": "currency", "value": "EUR" },
          {
            "name": "Big Euro",
            "op": "and",
            "filters": [
              { "op": "=", "column": "currency", "value": "EUR" },
              { "op": ">", "column": "lotSize", "value": 1000 }
            ]
          }
        ]
      }
    }
  ]
}
```

Each filter is added to a user's saved filters the first time they sign in
after it is listed, and is theirs from then on: they can rename or delete
it, and it isn't added again. A filter they already have of the same name
is kept. A filter added to the config later is added at their next sign-in.
To copy a filter of your own into the config, find it under `filters` in the
app's saved state in the browser's local storage.

## Column sets

A column set is a named choice of columns, in order, for a table panel, with
the fields shown as quick filters in the filter bar. The **Columns** icon, at
the foot of a table panel, opens the Columns panel, the one place to choose
columns and quick filter fields. Its **Columns** tab picks the columns
in view; its **Quick filters** tab picks the quick filter fields, which need
not be columns (they are marked *filter only*). By default only the columns in
view are offered as quick filters; clear **Only columns in view** to offer every
field.

Until a set is saved the panel is just these two tabs, with **Save as column
set…** at the foot. Once there is a set, the top of the panel names the set in
view, as a dropdown when there are several. **New** begins a set from every
column, with no quick filters; it is saved once it has a name, or **Cancel**
goes back. The set's menu renames, duplicates or deletes it, and **Save as
new…** saves what is in view as another set.

The tabs at the foot of the table panel also switch between the table's sets,
and a tab's menu (right-click, or Shift+F10) renames, duplicates or deletes its
set. Changing the columns or quick filter fields of a panel changes the set
it shows, which enables **Save** to keep the change and **Revert** to go back
to the last save. A quick filter value on a field the set in view does not
show still applies, and is listed under the filter bar as **Also applied**,
with a button to clear it. Each panel has its own sets, even of the same
table, and they are saved with the panel, in its workspace.

Workspaces and column sets are saved in the browser's local storage, per Vuu
user. They stay on that browser, and are separate for each
host and port the app is served from.

## License

Apache-2.0
