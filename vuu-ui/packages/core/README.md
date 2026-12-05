# @vuu-ui/core

Core Vuu APIs.

## Data context

`DataProvider` supplies the data source class and the server API to Vuu
components. `useData` reads them.

```tsx
import { DataProvider, useData } from "@vuu-ui/core";
import { VuuDataSource, getServerAPI } from "@vuu-ui/vuu-data-remote";

const App = () => (
  <DataProvider VuuDataSource={VuuDataSource} getServerAPI={getServerAPI}>
    <MyTable />
  </DataProvider>
);

const MyTable = () => {
  const { VuuDataSource } = useData();
  // ...
};
```

`DataProvider`, `useData` and `DataContext` are also exported from
`@vuu-ui/vuu-utils`, deprecated. They are the same context, so either import
works with Vuu components.
