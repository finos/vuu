# Providing data to an app

Components don't decide where their data comes from. They ask the data context
for a data source class, and the application decides which one it gets. The same
component can then run against a server, against local data, and in a test.

## Use the data context

`useData`, from `@vuu-ui/core`, returns:

| Property        | What it is                                                                        |
| --------------- | --------------------------------------------------------------------------------- |
| `VuuDataSource` | The data source class. Create instances of it with `new`.                         |
| `getServerAPI`  | Resolves to the server API: `getTableList`, `getTableSchema` and `rpcCall`.       |
| `isLocalData`   | True when the data is local.                                                      |

```tsx
import { useData } from "@vuu-ui/core";

const Instruments = () => {
  const { VuuDataSource } = useData();

  const dataSource = useMemo(
    () => new VuuDataSource({ table: { module: "SIMUL", table: "instruments" } }),
    [VuuDataSource],
  );

  return <Table config={config} dataSource={dataSource} />;
};
```

Create data sources in a `useMemo` or an effect, never directly in the body of a
component: a new one on every render starts a new subscription each time.

Outside a provider, creating a data source throws
`no DataProvider has been installed`.

## Choose a provider

| Provider                  | Package                    | Data                                         |
| ------------------------- | -------------------------- | -------------------------------------------- |
| `VuuDataSourceProvider`   | `@vuu-ui/core`             | A Vuu server. See [Connecting to a Vuu server](https://finos.github.io/vuu/ui-docs/Docs/GettingStarted/ConnectingToAServer.md). |
| `LocalDataSourceProvider` | `@vuu-ui/vuu-data-test`    | The test modules, in the browser. See [Developing without a server](https://finos.github.io/vuu/ui-docs/Docs/DataSources/LocalDevelopment.md). |

## Switch between server and local data

Choose the provider once, at the top of the application. Load the local one only
when it's used, so that test data stays out of the production bundle. With Vite:

```tsx
import { lazy, Suspense } from "react";

const DataSourceProvider = lazy(async () =>
  import.meta.env.VITE_LOCAL_DATA === "true"
    ? {
        default: (await import("@vuu-ui/vuu-data-test"))
          .LocalDataSourceProvider,
      }
    : {
        default: (await import("@vuu-ui/core")).VuuDataSourceProvider,
      },
);

root.render(
  <Suspense fallback={null}>
    <DataSourceProvider>
      <App />
    </DataSourceProvider>
  </Suspense>,
);
```

Skip signing in and connecting when the data is local.

Providers can be nested, and a component uses the nearest one. To show one panel
with local data in an application that is otherwise connected, wrap just that
panel.

## Supply your own

Both providers are thin wrappers around `DataProvider`, from `@vuu-ui/core`. Use
it directly to change how every data source in the application is created, for
example to give them all a larger buffer:

```tsx
import { DataProvider } from "@vuu-ui/core";
import { ConnectionManager, VuuDataSource } from "@vuu-ui/vuu-data-remote";
import type { DataSourceConstructorProps } from "@vuu-ui/vuu-data-types";

class BufferedDataSource extends VuuDataSource {
  constructor(props: DataSourceConstructorProps) {
    super({ bufferSize: 200, ...props });
  }
}

const getServerAPI = () => ConnectionManager.serverAPI;

<DataProvider
  VuuDataSource={BufferedDataSource}
  getServerAPI={getServerAPI}
  isLocalData={false}
>
  <App />
</DataProvider>;
```

Pass `isLocalData={false}` for server data: the default is `true`. Define the
class and `getServerAPI` outside the component, as here. If they change on every
render, so does every data source that depends on them.
