# Saved state: a guide for application authors

An application saves its runtime state for the user and restores it the next
time it opens: filters, sort order, column layouts, panel sizes and similar.
This is **saved state**. It's automatic, so users don't choose to save it.
They can clear it from the **Saved state** dialog.

Saved state isn't Settings. A future, explicit Settings dialog will manage
choices such as theme and number formatting. Use the term "saved state" for
this feature in code, identifiers and copy.

## At a glance

- Each application has its own store, from a `PortalPersistenceService`. It's
  scoped to the user, the application key and the application version.
- Load and save named JSON values with the `{ load, save }` pair from
  `usePersistedState`. It's already scoped to your application.
- `load` is synchronous. `usePersistedState` suspends until the store has
  loaded, so render inside a `Suspense` boundary. `save` is fire and forget:
  it's written shortly afterwards, and never causes a render.
- Your component owns its state. Saving is an after-effect of a change of
  state, not a way to change it.
- Give each value a `label` and `group`, so users can recognise it in the
  Saved state dialog.
- When a release changes the shape or meaning of saved values, bump the
  application `version` and pass `migrations` to `getStore`.
- Without a store, `load` returns `undefined` and `save` does nothing.

Everything below is exported from `@vuu-ui/core`.

## Saving a value

`usePersistedState` returns a `load`/`save` pair, like the one `useViewContext`
offers in `vuu-layout`. Keep state in your component as usual; initialise it
with `load` and call `save` when it changes:

```tsx
import { usePersistedState } from "@vuu-ui/core";

const SORT_KEY = "table/sort";

export const Orders = () => {
  const { load, save } = usePersistedState();
  const [sort, setSort] = useState<SortDef>(
    () => load<SortDef>(SORT_KEY) ?? NO_SORT,
  );

  const handleSortChange = (nextSort: SortDef) => {
    setSort(nextSort);
    save(nextSort, SORT_KEY, { label: "Sort order", group: "Table" });
  };

  return <OrdersTable sort={sort} onSortChange={handleSortChange} />;
};
```

| Member | Use |
| ------ | --- |
| `load<T>(key)` | The value saved under `key`, or `undefined`. |
| `load<T>()` | Without a key, all of the application's saved state for this user, as an object keyed by value key, or `undefined` if nothing is saved. |
| `save(state, key, { label?, group? }?)` | Save `state` under `key`. Asynchronous and debounced; it doesn't render anything. |

- The store already scopes `load` and `save` to the user and your
  application, so the only key you supply is the key of a value within your
  saved state.
- `load` and `save` are stable for the life of the application, so they're
  safe in dependency arrays.
- `save` doesn't notify your component. Neither do changes made elsewhere,
  such as clearing from the Saved state dialog (see
  [Reacting to Clear](#reacting-to-clear)).
- Values must be JSON: `null`, booleans, numbers, strings, arrays and plain
  objects. `Date`s, functions, `undefined`, class instances and cycles are
  rejected. In development they throw; in production they're logged and
  ignored.
- Setting a value that's deep-equal to the saved one does nothing.
- A value can be up to 256 KB when serialised, and an application's saved
  state up to 1 MB.

### Keys

- Keys are non-empty strings of up to 256 characters.
- Use `/` to group related keys, for example `filters/active` and
  `filters/named`. It's only a convention; the service doesn't treat it
  specially.
- Keys beginning with `vuu.` are reserved for shared VUU components.
- You don't need to prefix keys with your application name. Each application's
  state is kept separately (see [Application key](#application-key)).

### Labels and groups

The Saved state dialog lists every saved value, and users choose what to
clear. Without metadata, a value appears under its key, such as
`filters/active`. Give it a label (and, optionally, a group) instead:

```ts
save(filter, "filters/active", {
  label: "Active filter",
  group: "Filters",
});
```

Write labels as the user would describe the value: "Column layout", "Saved
filters", "Split position". Use sentence case and no trailing punctuation.

## Using the store directly

`load` and `save` are enough for most applications. For more control, such as
removing values or reacting to changes made elsewhere, use the store:

```ts
import { useApplicationState } from "@vuu-ui/core";

const store = useApplicationState();

const layout = store.get<ColumnLayout>("table/columns");
store.set("table/columns", nextLayout, { label: "Column layout", group: "Table" });
store.remove("table/columns");

useEffect(
  () =>
    store.subscribe(({ keys, reason }) => {
      // reason is "set", "remove", "clear" or "external" (another tab, or
      // the Saved state dialog). An empty `keys` means everything changed.
    }),
  [store],
);
```

| Member | Use |
| ------ | --- |
| `get(key)` / `getAll()` / `has(key)` / `keys()` | Read values. They're copies, so changing them doesn't change saved state. |
| `set(key, value, { label?, group?, formatVersion? })` | Update the value in memory now; it's saved after a short delay. |
| `describe(key, { label, group })` | Record metadata without setting a value. |
| `remove(key)` / `clear()` | Remove one value, or all of them for this version. |
| `flush()` | Save pending changes now. The service already does this when the page is hidden. |
| `subscribe(listener)` | Hear about changes, including those made elsewhere. |
| `status` / `error` | `"ready"`, or `"error"` when saved state couldn't be loaded or saved. |
| `previousVersions()` / `importFrom(version, …)` | Rarely needed; see [Release migrations](#release-migrations). |

- `useApplicationState()` throws outside an `ApplicationStateProvider`.
- `useOptionalApplicationState()` returns `undefined` instead. Use it in code
  that can also run standalone, and in shared components.

### When the store can't load

If saved state can't be loaded, for example because storage is unavailable,
the application still renders, using its defaults. `store.status` is
`"error"`, and changes are kept in memory for the session but not saved. The
Saved state dialog tells the user. Don't block the application on saved
state.

## Reacting to Clear

When the user clears saved state from the dialog, open applications are told
straight away:

- `load` returns `undefined` for cleared keys from then on, but components
  aren't re-rendered: state already loaded stays as it is.
- To return to the default view straight away, use the store directly,
  subscribe to it and reset when your keys are cleared.
- If an open application doesn't subscribe, the dialog's success toast tells
  the user to reload it to return to its default view.

## Opening the Saved state dialog

An application can offer its own way in, such as a "Reset view" button.
`useSavedStateDialog` opens the dialog, scoped to the current application:

```tsx
import {
  useOptionalApplicationState,
  useSavedStateDialog,
} from "@vuu-ui/core";

const store = useOptionalApplicationState();
const savedState = useSavedStateDialog();

return savedState.available ? (
  <Button onClick={() => savedState.open(store?.applicationKey)}>
    Saved state…
  </Button>
) : null;
```

Outside a `SavedStateProvider` (see
[Adding the Saved state dialog](#adding-the-saved-state-dialog)), `available`
is `false` and `open` does nothing. Call `open()` with no key to show all
applications.

## Application key

The application key names the document an application's saved state is kept
in. It's the first argument to `getStore`, with the application version:

```ts
const store = service.getStore("vuu-orders", 3, { title: "Orders" });
```

- Keep the key unique and stable. Changing it starts the user with no saved
  state.
- The `title` is shown in the Saved state dialog.
- Two applications with different keys get two independent documents.

The Saved state dialog takes a `SavedStateApplicationDescriptor` for each
application, and works out the same key from it:

```text
applicationKey = descriptor.persistenceKey || descriptor.clientIdentifier
```

Set `persistenceKey` to keep users' saved state when an application is
registered under a new `clientIdentifier`.

## Versions

Saved state is kept separately for each application `version`. When a new
version opens for the first time, the service copies the latest earlier
version's saved state and runs the release migrations, before the
application renders. The earlier version's saved state isn't changed, so
rolling back restores exactly what the user had.

- A version bump with no migrations keeps everything as it was.
- If only later versions have saved state (the application was rolled back),
  the version starts empty.
- Users see previous versions in the Saved state dialog, under
  **Previous versions**, and can clear them.

## Release migrations

A release that renames or removes columns, keys or features, or changes the
meaning of a saved value, ships a migration for it. Pass the migrations to
`getStore`:

```tsx
import type { StateMigration } from "@vuu-ui/core";

export const stateMigrations: StateMigration[] = [
  {
    version: 2,
    description: "ccy renamed to currency; lotSize removed",
    migrate(state) {
      state.update<ColumnLayout>("table/columns", (columns) =>
        columns
          .filter((column) => column.name !== "lotSize")
          .map((column) =>
            column.name === "ccy" ? { ...column, name: "currency" } : column,
          ),
      );
      state.update<string>("filters/active", (filter, entry) =>
        filter.includes("lotSize")
          ? entry.reject("It uses the Lot size column, which has been removed")
          : filter.replaceAll("ccy", "currency"),
      );
    },
  },
  {
    version: 3,
    migrate(state) {
      state.rename("table-layout", "table/columns");
      state.remove("legacy/view");
    },
  },
];

const store = service.getStore("vuu-orders", 3, {
  migrations: stateMigrations,
  title: "Orders",
});
```

The migrations run when the store loads, before `usePersistedState` returns.
`migrations` can be a promise, so that saved state loads in parallel with
code that is imported lazily.

### The migration API

`migrate(state)` receives a `MigratableState`, a copy of the previous
version's saved state:

| Member | Use |
| ------ | --- |
| `fromVersion` / `toVersion` | The versions being migrated between. |
| `get` / `has` / `keys` | Read the copy. |
| `update(key, (value, entry) => next)` | Transform one value. A missing key is skipped. |
| `entry.reject(reason)` | Return this from `update` to drop the value and record why. |
| `entry.notify(message)` | Keep the value, and tell the user something changed. |
| `set(key, value, metadata?)` | Add a value. |
| `rename(from, to)` / `remove(key)` | Move or drop a value. |

Rules:

- **Migrations run in order, once.** A user going from version 1 to 3 runs the
  migrations for 2, then 3. Each `version` must be a unique integer no higher
  than the current version; otherwise the migrations are rejected and the
  version starts empty.
- **Errors are contained.** An error thrown inside an `update` callback
  rejects only that value. An error anywhere else aborts the migration: the
  new version starts empty, the user is told, and the previous version's
  saved state is kept.
- **Work on JSON only.** Migrations can't reach the server or the running
  application. `migrate` may return a promise, for example to `import()`
  helpers, but shouldn't wait on anything else.
- **Never change meaning.** If any part of a filter refers to a removed
  column, reject the whole filter. Dropping one clause would show the user
  rows they think are filtered out. For a list of named filters, remove each
  affected filter whole, `notify`, and keep the rest.
- **Write reasons for users.** `reject` reasons and `notify` messages are
  shown to users, so use plain language: "It uses the Lot size column, which
  has been removed."

| Value | Change in the release | Migration |
| ----- | --------------------- | --------- |
| Column layout | Column renamed or removed | Rename or drop the column. Silent. |
| Sort | Sort column renamed or removed | Rename, or drop that sort column. Silent. |
| Group by | Group column removed | Drop it, and `notify`. |
| Active filter | Column renamed | Rewrite the filter. Silent. |
| Active filter | Any clause refers to a removed column | `reject` it. |
| Named filters | Some refer to removed columns | Remove each affected filter whole and `notify`; keep the rest. |
| Any | Feature removed | `remove` the key. Silent. |

### What users see

- Rejected values appear under the application in the Saved state dialog, in
  a **Not carried forward** group, with the reason in a tooltip. The
  originals stay with the previous version.
- When the application first opens after the update, pass
  `service.consumeCarryForwardReport(applicationKey, version)` to
  `reportCarryForward` from `useOptionalSavedState()`. A toast says **Some saved state wasn't carried forward**, with a **Review** action that opens
  the dialog for that application. `notify` messages alone produce an
  information toast, **Saved state carried forward**.

### Testing migrations

Test each path to the current version against saved state captured from each
released version, with `runStateMigrations`:

```ts
import { runStateMigrations } from "@vuu-ui/core";
import { stateMigrations } from "../src/orders-migrations";
import version1 from "./fixtures/orders-state-v1.json";

it("carries version 1 forward to version 3", async () => {
  const { document, notifications } = await runStateMigrations(
    version1,
    stateMigrations,
    3,
  );
  expect(document.entries["table/columns"].value).toEqual([
    { name: "currency", width: 120 },
  ]);
  expect(document.notCarriedForward).toEqual([
    expect.objectContaining({ key: "filters/active" }),
  ]);
  expect(notifications).toEqual([]);
});
```

To capture a fixture with `LocalStoragePersistenceBackend`, copy the value of
the application's
`vuu-portal:{portalId}:state:{user}:{applicationKey}:v{version}` key from the
browser's localStorage.

### Component formats

A shared component that changes the shape of its own value (for example, a
new table layout format) doesn't need every application to migrate it.
Instead it writes `formatVersion` with its values
(`store.set(key, value, { formatVersion: 2 })`), reads its own older formats,
and writes the current format next time it saves.

## Shared components

A component used by many applications mustn't assume a fixed key:

- take a key, or key prefix, from the owning application as a prop;
- read and write through `useOptionalApplicationState()`, so it works with or
  without a store;
- supply `label` and `group` metadata; and
- publish helpers for its value formats, so applications' migrations stay
  short.

## Running without a store and in tests

- Without an `ApplicationStateProvider`, for example in tests, `usePersistedState().load`
  returns `undefined`, `save` does nothing, and
  `useOptionalApplicationState()` returns `undefined`.
- To test with saved state, provide a store from an in-memory service:

```tsx
import {
  ApplicationStateProvider,
  InMemoryPersistenceBackend,
  createPortalPersistenceService,
} from "@vuu-ui/core";

const service = createPortalPersistenceService({
  backend: new InMemoryPersistenceBackend(),
  user: "test-user",
  debounceMs: 0,
});
const store = service.getStore("orders", 1);
await store.ready;

render(
  <ApplicationStateProvider store={store}>
    <Orders />
  </ApplicationStateProvider>,
);
```

## Adding the Saved state dialog

`SavedStateProvider` provides the dialog and its toasts. Render it inside a
`PortalPersistenceProvider`, and pass the applications whose saved state it
lists, in the order to list them:

```tsx
import {
  PortalPersistenceProvider,
  SavedStateProvider,
  type SavedStateApplicationDescriptor,
} from "@vuu-ui/core";

const applications: SavedStateApplicationDescriptor[] = [
  { id: "orders", clientIdentifier: "vuu-orders", title: "Orders", version: 3 },
];

<PortalPersistenceProvider service={service}>
  <SavedStateProvider applications={applications}>
    <App />
  </SavedStateProvider>
</PortalPersistenceProvider>;
```

- Saved state for keys not in `applications` is listed under **Unavailable
  applications**, so users can still clear it.
- `navLocation`, such as `/Trading/Orders`, groups applications by its first
  segment, in the order the groups first appear.
- Without `applications`, every application with saved state is listed under
  the title it was saved with.
- `useSavedStateDialog().open()` opens the dialog (see
  [Opening the Saved state dialog](#opening-the-saved-state-dialog)).
- A workspace provider can list saved workspaces in the dialog, under
  **Workspaces**, by passing them to `registerWorkspaces` from
  `useOptionalSavedState()`. Clearing a workspace is delegated back to it.
