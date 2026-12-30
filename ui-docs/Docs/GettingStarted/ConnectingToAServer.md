# Connecting to a Vuu server

An application connects to a Vuu server in three steps: it signs in to get a
token, opens the websocket with that token, then renders its components inside a
data provider. Components then create their data sources from `useData()`, and
don't need to know about the connection.

```bash
npm install @vuu-ui/core @vuu-ui/vuu-data-remote
```

## Sign in

The Vuu server issues a token in return for a username and password, at its
authentication endpoint. `authenticateWithUsernamePassword`, from
`@vuu-ui/core`, posts them and returns the token, read from the
`vuu-auth-token` response header, and the user:

```tsx
import { authenticateWithUsernamePassword } from "@vuu-ui/core";

const { token, user } = await authenticateWithUsernamePassword(
  "/api/authn",
  username,
  password,
);
```

The example server's endpoint is `https://localhost:8443/api/authn`. It sends
no CORS headers, so serve the application from the same origin, or proxy
`/api/authn` to it from your development server.

For single sign-on with Keycloak, `@vuu-ui/core` has `KeycloakAuthHandler`,
which signs the user in to Keycloak, and `exchangeVuuToken`, which exchanges the
Keycloak identity token for a Vuu token.

## Open the connection

`ConnectionManager`, from `@vuu-ui/vuu-data-remote`, holds the application's one
connection to the server. Give it the websocket URL and the token:

```tsx
import { ConnectionManager } from "@vuu-ui/vuu-data-remote";

const status = await ConnectionManager.connect(
  { url: "wss://localhost:8090/websocket", token },
  true,
);
```

With `true` as the second argument, `connect` throws if the server rejects the
connection. Otherwise it returns `"connection-failed"`. On success it returns
`"connected"`.

`ConnectionManager.disconnect()` closes the connection, for example when the
user signs out. The application can then connect again, to the same server or
another one.

## Provide the data context

Render the application inside `VuuDataSourceProvider`. It puts the server's
`VuuDataSource` and server API in the data context:

```tsx
import { VuuDataSourceProvider } from "@vuu-ui/core";

root.render(
  <VuuDataSourceProvider>
    <App />
  </VuuDataSourceProvider>,
);
```

Any component inside can then create data sources, and ask the server for its
tables and their schemas:

```tsx
import { useData } from "@vuu-ui/core";

const { VuuDataSource, getServerAPI } = useData();

const dataSource = useMemo(
  () => new VuuDataSource({ table: { module: "SIMUL", table: "instruments" } }),
  [VuuDataSource],
);

const serverAPI = await getServerAPI();
const tables = await serverAPI.getTableList();
const schema = await serverAPI.getTableSchema({
  module: "SIMUL",
  table: "instruments",
});
```

A data source can be created, and subscribed, before the connection is open: it
waits for the connection, then subscribes.

`VuuDataSourceProvider` also has `authenticate`, `autoConnect` and
`websocketUrl` props, which sign in and connect for you. They are for demos and
sample apps only: they sign in with fixed test credentials. Sign in and connect
yourself, as above.

## Local data in tests

`LocalDataSourceProvider`, from `@vuu-ui/vuu-data-test`, puts a local
`VuuDataSource` in the same data context. It serves the test modules' tables
(SIMUL, BASKET, TEST) from the browser. Render a component inside it, and the
component runs with no server and no change to its code. This is how the
examples in this showcase run.

```tsx
import { LocalDataSourceProvider } from "@vuu-ui/vuu-data-test";

<LocalDataSourceProvider>
  <InstrumentsTable />
</LocalDataSourceProvider>;
```

## The connection worker

The connection runs in a web worker, so the work of the websocket, and of
applying updates to viewports, stays off the main thread. `ConnectionManager`
starts the worker the first time it is used.

The worker's code is built into `@vuu-ui/vuu-data-remote` and started from a
`blob:` URL, so your bundler needs no worker configuration. If your application
sets a Content Security Policy, it must allow `worker-src blob:`.

## Connection status

`ConnectionManager` emits `connection-status` events as the connection changes,
and `ConnectionManager.connectionStatus` is the current status. Show it in the
UI:

```tsx
const [status, setStatus] = useState(ConnectionManager.connectionStatus);

useEffect(() => {
  ConnectionManager.on("connection-status", setStatus);
  return () => {
    ConnectionManager.removeListener("connection-status", setStatus);
  };
}, []);
```

The statuses are `connecting`, `websocket-open`, `connected`, `disconnected`,
`reconnecting`, `reconnected`, `closed`, `failed` and `inactive`.
`ConnectionManager.connected` is true when the status is `connected` or
`reconnected`.

## Reconnecting

If the connection drops, the status changes to `disconnected`, then `closed`.
Data sources clear their rows. The connection doesn't retry by itself: the
application decides when to connect again, and with which token. Listen for
`disconnected`, and call `ConnectionManager.connect` again, waiting a little
longer after each failure:

```tsx
const retryIntervals = [1, 2, 3, 5, 10, 30, 60, 120]; // seconds

const reconnect = async () => {
  for (const seconds of retryIntervals) {
    await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
    const status = await ConnectionManager.connect({ url, token });
    if (status === "connected") return;
  }
  // show the user that the server can't be reached
};

ConnectionManager.on("connection-status", (status) => {
  if (status === "disconnected") {
    reconnect();
  }
});
```

When the connection is back, the status is `reconnected`, and data sources
subscribe again: the ones in view first, the others a moment later. Components
don't need to do anything.

A token can expire while the connection is down. If the server rejects it, sign
in again for a new token before reconnecting.

## Next

- [Theming in five minutes](https://finos.github.io/vuu/ui-docs/Docs/GettingStarted/Theming.md): make it look like Vuu.
- The [Data sources guide](https://finos.github.io/vuu/ui-docs/Docs/DataSources.md): local and server data
  sources in more depth.
