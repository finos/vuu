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

## Saved state

`usePersistedState` returns a `load`/`save` pair for saving a component's
state as named JSON values, so it can be restored next time.

```tsx
import { usePersistedState } from "@vuu-ui/core";

const SORT_KEY = "table/sort";

const Orders = () => {
  const { load, save } = usePersistedState();
  const [sort, setSort] = useState(() => load<SortDef>(SORT_KEY) ?? NO_SORT);
  const handleSortChange = (nextSort: SortDef) => {
    setSort(nextSort);
    save(nextSort, SORT_KEY, { label: "Sort order", group: "Table" });
  };
  // ...
};
```

- `load` is synchronous. Until the store has loaded, `usePersistedState`
  suspends, so render the component inside a `Suspense` boundary.
- `save` is debounced and asynchronous, and never causes a render. The
  component owns its state; saving is an after-effect of changing it.
- Without an enclosing `ApplicationStateProvider`, `load` returns `undefined`
  and `save` does nothing.

An application supplies the store. A `PortalPersistenceService` keeps one
document per user, application and application version in a
`PersistenceBackend` (`LocalStoragePersistenceBackend` and
`InMemoryPersistenceBackend` are provided). `getStore` returns the store for
one application, and `ApplicationStateProvider` supplies it to the components
inside:

```tsx
const service = createPortalPersistenceService({
  backend: new LocalStoragePersistenceBackend(),
  user: "alice",
});
const store = service.getStore("my-app", 1);

const App = () => (
  <ApplicationStateProvider store={store}>
    <Suspense fallback={null}>
      <Orders />
    </Suspense>
  </ApplicationStateProvider>
);
```
