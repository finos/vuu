# Vuu Explorer

Browse and filter the tables of any [Vuu](https://github.com/finos/vuu) server
in the browser. Sign in, pick tables from the server's table list, arrange
them in workspaces, filter and sort them, and save the layouts you build.

## Run it

You need Node.js 22.12 or later, and a running Vuu server.

```sh
npx @vuu-ui/explorer --auth-url https://vuu.example.com:8443/api/authn \
  --websocket-url wss://vuu.example.com:8090/websocket
```

Then open http://localhost:8080/ and sign in with your Vuu username and
password.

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
| `--auth-url` | `authUrl` | `VUU_AUTH_URL` | `https://localhost:8443/api/authn` |
| `--websocket-url` | `websocketUrl` | `VUU_WEBSOCKET_URL` | `wss://localhost:8090/websocket` |
| `--port` | `port` | `VUU_EXPLORER_PORT` | `8080` |
| `--host` | `host` | `VUU_EXPLORER_HOST` | `localhost` |
| `--cert` | `cert` | `VUU_EXPLORER_CERT` | |
| `--key` | `key` | `VUU_EXPLORER_KEY` | |
| `--insecure` | `insecure` | `VUU_EXPLORER_INSECURE` | `false` |

Options take precedence over environment variables, and environment variables
over the config file.

The config file is `vuu-explorer.config.json` in the current directory, if
there is one, or the file named by `--config` or `VUU_EXPLORER_CONFIG`:

```json
{
  "authUrl": "https://vuu.example.com:8443/api/authn",
  "websocketUrl": "wss://vuu.example.com:8090/websocket",
  "port": 443,
  "host": "0.0.0.0",
  "cert": "tls/explorer.crt",
  "key": "tls/explorer.key"
}
```

Paths to `cert` and `key` in the file are relative to the file.

- **HTTPS**: give `cert` and `key` (PEM files) to serve over HTTPS.
- **`host`**: `localhost` accepts connections from this machine only. Use
  `0.0.0.0` to accept them from other machines.
- **`insecure`**: accept a Vuu server certificate that isn't trusted, such as
  the self-signed certificate of a development server. Leave it off for
  servers with a trusted certificate.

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
  --auth-url /vuu/api/authn \
  --websocket-url wss://vuu.example.com/websocket
```

They are written to `config.json` in the exported directory, which you can
also edit. The browser calls these urls itself, so a Vuu server on another
origin must allow cross-origin requests from the app's origin.

The app uses relative paths for its files, so it can be served from any path.
`export` refuses a directory that isn't empty, unless you add `--force`.

## Saved layouts

Workspaces, layouts and table settings are saved in the browser's local
storage, per Vuu user. They stay on that browser, and are separate for each
host and port the app is served from.

## License

Apache-2.0
