# Package map

The Vuu UI is published as a set of `@vuu-ui/*` packages on npm. Most
applications need a handful of them. The components are built on
[Salt](https://www.saltdesignsystem.com/), so an application also depends on
`@salt-ds/core`.

To find where each package's API is documented, see the
[API index](https://finos.github.io/vuu/ui-docs/Docs/Reference/ApiIndex.md).

## The packages most applications use

| Package                   | What it gives you                                                                                       |
| ------------------------- | ------------------------------------------------------------------------------------------------------- |
| `@vuu-ui/core`            | The data context (`DataProvider`, `useData`), authentication, saved state (`usePersistedState`), and the [context panel](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/ContextPanel.md) (`ShellContextPanel`, `ModuleContextPanel`, `useContextPanel`). |
| `@vuu-ui/vuu-data-remote` | `ConnectionManager`, the connection to a Vuu server, and `VuuDataSource`.                               |
| `@vuu-ui/vuu-table`       | `Table` and its built-in cell renderers.                                                                |
| `@vuu-ui/vuu-theme`       | The Vuu theme for Salt: tokens, fonts and component styles, in `index.css`.                             |
| `@vuu-ui/vuu-icons`       | The icons Vuu components use, in `index.css`.                                                           |

## Data

| Package                        | What it gives you                                                                  |
| ------------------------------ | ---------------------------------------------------------------------------------- |
| `@vuu-ui/vuu-data-local`       | Data sources for data held in the browser: `ArrayDataSource`, `JsonDataSource`, `TreeDataSource`. |
| `@vuu-ui/vuu-data-test`        | Test modules (SIMUL, BASKET, TEST, NOTIFICATIONS), `LocalDataSourceProvider` and `createLocalVuuServer`, to develop and test without a server. |
| `@vuu-ui/vuu-data-editing`     | Edit sessions, edit forms and lookups, for editing server data. See [Data editing](https://finos.github.io/vuu/ui-docs/Docs/DataEditing.md). |
| `@vuu-ui/vuu-data-types`       | Types: `DataSource`, `TableSchema`, data source messages.                          |
| `@vuu-ui/vuu-protocol-types`   | Types for the messages exchanged with the Vuu server.                              |
| `@vuu-ui/vuu-data-schema-types`| Types for table schemas.                                                           |

## Components

| Package                     | What it gives you                                                                                    |
| --------------------------- | ---------------------------------------------------------------------------------------------------- |
| `@vuu-ui/vuu-table-extras`  | More cell renderers, column and table settings, the column and table pickers, CSV export and editable table patterns. |
| `@vuu-ui/vuu-datatable`     | Ready-made tables: `FilterTable`, `JsonTable` and `TreeTable`.                                        |
| `@vuu-ui/vuu-filters`       | The filter bar, column filters and filter panels. See [Filtering](https://finos.github.io/vuu/ui-docs/Docs/Filtering.md).           |
| `@vuu-ui/vuu-filter-parser` | The parser for Vuu filter expressions.                                                               |
| `@vuu-ui/vuu-chart`         | Charts of data source data, built on Apache ECharts. See [Charts](https://finos.github.io/vuu/ui-docs/Docs/Charts.md).              |
| `@vuu-ui/vuu-ui-controls`   | Inputs, pickers, lists, containers and `Icon`, for what Salt doesn't provide. See [Controls](https://finos.github.io/vuu/ui-docs/Docs/Controls.md). |
| `@vuu-ui/vuu-context-menu`  | Context menus, including menus defined by the server. See [Menus, prompts and notifications](https://finos.github.io/vuu/ui-docs/Docs/MenusAndNotifications.md). |
| `@vuu-ui/vuu-notifications` | Toasts and notifications. See [Notifications](https://finos.github.io/vuu/ui-docs/Docs/MenusAndNotifications/Notifications.md).        |
| `@vuu-ui/vuu-codemirror`    | The CodeMirror editor used by the filter and calculated column editors.                              |
| `@vuu-ui/vuu-utils`         | Utilities shared by the other packages: formatting, column and filter helpers.                       |

## Layout

| Package               | What it gives you                                                                          |
| --------------------- | ------------------------------------------------------------------------------------------ |
| `@vuu-ui/grid-layout` | `GridLayout`: panels on a CSS grid that users can resize, drag and stack.                  |
| `@vuu-ui/core/workspace` | Workspaces built on `GridLayout`: open, save and restore layouts, with workspace tabs. |

See [Layout and workspaces](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces.md).

## Types and testing

| Package                          | What it gives you                                                    |
| -------------------------------- | -------------------------------------------------------------------- |
| `@vuu-ui/vuu-table-types`        | Types: `TableConfig`, `ColumnDescriptor`, `DataRow`.                 |
| `@vuu-ui/vuu-filter-types`       | Types for filters.                                                   |
| `@vuu-ui/vuu-playwright-helpers` | Playwright helpers for testing applications built with Vuu components. See [Testing](https://finos.github.io/vuu/ui-docs/Docs/Testing.md). |

## Build tools

These are development dependencies, not part of the app.

| Package                | What it gives you |
| ---------------------- | ----------------- |
| `@vuu-ui/portal-build` | Builds and serves a portal: a host app that loads modules, each built and released on its own, with Module Federation. One JSON file per app gives its entries, remotes and shared dependencies, and the tool owns the Rsbuild and Module Federation setup. `portal-build` builds a host or a module, or all of them, and `portal-serve` starts a host with its modules. See its [README](https://github.com/finos/vuu/tree/main/vuu-ui/tools/portal-build-tool#readme) for the configuration. |

## Being retired

These packages are still published, but are being replaced. Don't start new work
with them.

| Package                  | Replacement                                                                                         |
| ------------------------ | --------------------------------------------------------------------------------------------------- |
| `@vuu-ui/workspace` | The same exports, from `@vuu-ui/core/workspace`. |

`DataProvider` and `useData` are also exported by `@vuu-ui/vuu-utils`. In an
application, import them from `@vuu-ui/core`.
