# Module Federation Architecture

```mermaid
flowchart LR
    user([User])

    subgraph browser["Browser"]
        portal["portal-host<br/>Module federation host<br/>Keycloak public client"]
        userAdmin["user-admin<br/>Separate permissions"]
        moduleAdmin["module-admin<br/>Separate permissions"]
        basketTrading["basket-trading<br/>Separate permissions"]

        portal -->|loads and hosts| userAdmin
        portal -->|loads and hosts| moduleAdmin
        portal -->|loads and hosts| basketTrading
    end

    nginx["Nginx<br/>Serves host and remote modules<br/>at separate URLs"]
    keycloak["Keycloak<br/>Authentication and authorization"]

    subgraph servers["VUU servers"]
        portalServer["vuu-portal VUU server<br/>Confidential Keycloak client"]
        discoveryModule["Module discovery<br/>Included in vuu-portal server"]
        registry["Module registry<br/>Returned by LOGIN_SUCCESS"]
        userAdminServer["vuu-user-admin<br/>Dedicated VUU server<br/>Confidential Keycloak client"]
        basketServer["vuu-basket-trading<br/>Dedicated VUU server<br/>Confidential Keycloak client"]

        portalServer --- discoveryModule
        discoveryModule -->|provides| registry
    end

    user -->|opens portal| nginx
    nginx -->|serves host bundle| portal
    nginx -->|serves remote bundle| userAdmin
    nginx -->|serves remote bundle| moduleAdmin
    nginx -->|serves remote bundle| basketTrading

    portal <-->|login, logout and token refresh| keycloak
    portal -->|portal VUU connection| portalServer
    userAdmin -->|VUU tables and RPCs| userAdminServer
    moduleAdmin -->|views module entries| discoveryModule
    basketTrading -->|basket-trading VUU connection| basketServer
    portalServer -->|LOGIN_SUCCESS| portal

    portalServer <-->|server-side authentication<br/>and permission checks| keycloak
    userAdminServer <-->|server-side authentication<br/>and permission checks| keycloak
    basketServer <-->|server-side authentication<br/>and permission checks| keycloak

    classDef infrastructure fill:#e8eef7,stroke:#355070,color:#111;
    classDef frontend fill:#e9f5db,stroke:#588157,color:#111;
    classDef backend fill:#fff3bf,stroke:#b08900,color:#111;
    classDef auth fill:#fce1e4,stroke:#9d0208,color:#111;

    class nginx infrastructure;
    class portal,userAdmin,moduleAdmin,basketTrading frontend;
    class portalServer,discoveryModule,userAdminServer,registry,basketServer backend;
    class keycloak auth;
```

The host authenticates the browser through its **public** Keycloak client. Each
VUU server authenticates server-side through its own **confidential** Keycloak
client. Permissions are assigned independently for the portal and each remote
module. `module-admin` shares the portal VUU server, while
`user-admin` uses its standalone VUU server.

The portal and module-admin logical connections both use
`wss://localhost:8091/websocket-portal`. User-admin uses
`wss://localhost:8092/websocket-user-admin`, and basket-trading uses
`wss://localhost:8093/websocket-basket-trading`.

## Local portal

The local host keeps the same asynchronous Module Federation entry boundary and
the same `App`/`PortalShell` UI as the authenticated host. Its bootstrap calls
the federation runtime `init({ name: "host", remotes: [] })`, installs
`AuthenticationProvider` in local mode, and injects `LocalDataSourceProvider`
into `PortalShell`. It does not initialize Keycloak, exchange tokens, or open
VUU websocket connections.

The checked-in local registry loads the `module-admin`, `user-admin`,
`vuu-table-browser`, `vuu-table-viewer`, `basket-trading`, and
`feature-simple-div` manifests from ports 5002 to 5007. Their production
exposures are unchanged; additional local adapter exposures explicitly ensure
`userAdminModule`, `basketModule`, `simulModule`, or `moduleAdminModule` is
registered and then export the production feature. As in the authenticated
registry, VUU server bindings come from each remote's required `config.json`
(`module-admin`, `user-admin`, `basket`, and `simul`). `local-vuu-servers.ts`
implements each configured `connectionId` in the browser with
`createLocalVuuServer`, serving MODULE_DISCOVERY, USER_ADMIN, BASKET, and SIMUL
respectively, and the host passes them to `AuthenticationProvider` as
`localServers`. The table browser and viewer need no local adapter: the browser
lists the servers derived from remote configs, and each table it opens names
its server, so a `simul` table sees only the SIMUL tables.
The local user-admin descriptor maps its tables to the browser-only
`USER_ADMIN` module; module-admin uses the browser-only `MODULE_DISCOVERY`
module.
`@vuu-ui/vuu-data-test` is a strict Module Federation singleton so the host
provider and all adapters resolve the same module container.

Build the local proof and all producer artifacts from `vuu-ui`:

```sh
npm run build:mf:local
```

The workspace `build:mf` script invokes the reusable `portal-build` CLI with
the project-level `portal-build-all.json`. That manifest declares the
`portal-host` package followed by basket-trading, module-admin,
feature-simple-div, user-admin, feature-instrument-tiles, vuu-table-browser,
and vuu-table-viewer. All configured artifacts are built in that
deterministic order. `npm run build:mf:local` passes `--local`;
the host uses its local entry and manifest while every remote still uses its
remote-module build. Use `npm run build:mf -- --target module-admin` to build
only one configured remote. The workspace prebuilds the tool distribution
before invoking the CLI, so the top-level entry point has no
portal-host-specific orchestration or Rsbuild implementation. The legacy
`simple-login-service` entry is also retained as the first aggregate
`application` target; it is built by the same package but is not a federated
remote.

Remote modules use the same package with `"target": "remote-module"`. For
example, `module-admin/portal-build.json` declares its standalone entry,
output/public URL, exposed modules, shared dependencies, HTML title, and CORS
origins; its `build` script invokes the same `portal-build` CLI. Independent
portal applications can publish and consume this package without importing any
VUU repository-relative build script.

Serve the generated artifacts in separate terminals:

```sh
npm --prefix portal-examples/module-admin run start
npm --prefix portal-examples/user-admin run start
npm --prefix portal-examples/vuu-table-browser run start
npm --prefix portal-examples/vuu-table-viewer run start
npm --prefix portal-examples/basket-trading run start
npm --prefix portal-examples/feature-simple-div run start
npm --prefix portal-examples/portal-host run start:local
```

Open `http://localhost:5001`. The local build deliberately replaces the
`dist_portal/portal-host` artifact so an existing nginx mapping can serve it
without configuration changes. To rebuild only the local host, run
`npm run build:mf -- --target portal-host --local`. The existing
`npm run build:mf` or `portal-host` `build` command restores the authenticated
remote host.

When serving through nginx, map ports 5002 to 5007 to `module-admin`,
`user-admin`, `vuu-table-browser`, `vuu-table-viewer`, `basket-trading`, and
`feature-simple-div` respectively, and allow the host origin in each remote
manifest response.

Build and deploy each remote before opening the host. For user-admin:

```sh
npm run build --workspace user-admin
```

Serve `dist_portal/user-admin` on port 5003 and verify
`curl -i http://localhost:5003/mf-manifest.json` returns `200` with
`Content-Type: application/json`. A `404` means the remote output is not
deployed or port 5003 is not mapped to it. HTML or an SPA fallback response
means the server is applying its history fallback to `mf-manifest.json`;
static federation manifests and assets must be served before the fallback
location, with only unknown application routes returning the remote HTML.

## Workspaces and the table browser

The example host enables named workspaces and the Panels palette:

```tsx
const { renderers, settingsCodecs } = createPortalComponentRegistries({
  TableView: VuuFilterTableView,
});

<PortalShell
  contextPanel={{ placement: "inline" }}
  workspaces={{
    componentRenderers: renderers,
    headerActions: <AddPanelButton />,
    settingsCodecs,
  }}
>
  <PortalNav
    renderItemChildren={(item) =>
      item.mfScope === "vuuTableBrowser" ? (
        <PortalNavVuuServers basePath={item.href} />
      ) : null
    }
    sections="collapsible"
  />
  <PortalHeader />
</PortalShell>
```

- `workspaces` adds the Workspaces nav section, `+ New workspace` and the
  `/workspaces/:id` route. Workspaces are saved with the portal's persistence
  service. The registries render `portal-module` and `vuu-table` items, the
  tables with `VuuFilterTableView` from `@vuu-ui/vuu-datatable`.
- `contextPanel.placement: "inline"` shows the Panels palette beside the
  content rather than over it.
- `workspaces.palette: { tabs: ["tables"] }` makes the Panels palette offer
  only Vuu tables. The palette's Tables tab is opt-in: by default it offers
  Modules and Recent.
- `renderItemChildren` recognises the table browser's nav item by its
  `mfScope`, which the module's build fixes. Don't match `moduleId`: a
  server-supplied module registry assigns its own, often numeric, ids.
- `PortalNavVuuServers` lists, under Tables › Browse, the Vuu servers the
  portal knows (its own, those of registered modules, or the local servers),
  each with its status, and an **Add server** entry. Servers the user adds are
  kept in the user's saved portal state (`servers/manual`).
- With `workspaces`, `PortalShell` also handles **Change server** from a
  `vuu-table` item that cannot reach its server.

The table browser (`/tables/browse/<server>`) is an unsaved workspace: a grid
of `vuu-table` items with the Panels palette pinned, offering only its Tables
tab, that server selected. It uses the host's registries when the host enables
workspaces, and **Save as workspace** then saves the layout as a named
workspace. The table viewer shows one table, given as props
(`serverId`, `module`, `table`) or by its own route,
`/tables/view/<server>/<module>/<table>`.

What the portal host must provide for these modules:

- `PortalShell` with `workspaces` (for Save as workspace and Change server),
  and `PortalNavVuuServers` for the server list in the nav.
- Strict singletons, shared with the remotes: `react`, `react-dom`,
  `react-router-dom`, `@vuu-ui/core`, `@vuu-ui/core/portal`,
  `@vuu-ui/grid-layout` and `@vuu-ui/vuu-notifications`, as configured in
  `portal-build.json`. The Browse page renders the host's workspace and
  palette contexts, so a second copy of any of these would not see them.
