import { SvgDottySeparator } from "@site/src/components/SvgDottySeparator";

# Persisting Filters

<SvgDottySeparator style={{marginBottom: 32}}/>

Users expect two things of filters across sessions:

- **The filter in effect** comes back. A view that was filtered when the user left is filtered the same way when
  they return. This belongs to the view: two copies of the same table in a layout can have different filters.
- **Saved filters** are kept. Filters the user has named are available next time, usually wherever that table is
  shown, not just in one view.

Vuu components do not write to storage themselves. They report changes through callbacks and accept the
state back through props, and the application decides where to keep it. In a Vuu shell application, layout
state goes in the layout (the `save` and `load` functions of `useViewContext`), and application-wide state goes
in application settings (`saveApplicationSettings` and `getApplicationSettings` of `useWorkspace`).

## Filters are JSON

Every `Filter` can be written with `JSON.stringify` and read back with `JSON.parse`. This includes the
[extended filters](filter_type.md#extended-filters) for times and scaled decimals: their options are plain
values, and a time filter saved with `date: "today"` applies to the day it is restored, not the day it was saved.

Persist the structure, not the query string. The query is created from the structure when needed, and some
queries, like a time of day resolved to today's date, change from day to day.

## The filter in effect

### Persisting the DataSource config

The simplest approach is to persist the DataSource config, which includes the filter along with columns, sort
and groupBy. The DataSource emits a `config` event when the config changes. Save it, and pass it back when you
create the DataSource:

```tsx
const { load, save } = useViewContext();
const savedConfig = useMemo(() => load?.("datasource-config"), [load]);

const dataSource = useMemo(() => {
  const ds = new VuuDataSource({ table, ...savedConfig });
  ds.on("config", (config, _range, confirmed) => {
    if (confirmed !== false) {
      save?.(config, "datasource-config");
    }
  });
  return ds;
}, []);
```

The saved `filterSpec` includes `filterStruct`, so the restored filter keeps its structure. A `confirmed` value
of `false` marks a change the server has not yet acknowledged. Saving only confirmed changes avoids persisting a
config the server rejects.

`useSessionDataSource` in `@vuu-ui/vuu-data-react` takes an `onConfigChange` prop for this. The filter table
sample app (`sample-apps/feature-filter-table`) uses it to persist its DataSource config.

### Restoring filter components

Restoring the DataSource filter does not restore what the filter components show. Give them the same filter:

- **FilterProvider.** Restore the filter in effect as an active unsaved descriptor:

  ```ts
  const savedFilters: SavedFilterRecord = {
    GLOBAL: [
      ...namedFilters,
      { id: UNSAVED_FILTER, active: true, filter: restoredFilter },
    ],
  };
  ```

  If the filter in effect was a saved filter, mark that saved filter `active` instead. The provider's
  `onFiltersSaved` is not called when the current filter changes, only when saved filters change, so track the
  current filter with `useSavedFilters` (or the DataSource `config` event) and save it yourself.
- **FilterContainer, FilterPanel.** Without a FilterProvider, pass the filter as the `filter` prop.
- **FilterBar.** Persist its `filterState`, described below.

## Saved filters

### With a FilterProvider

`FilterProvider` takes the saved filters as its `savedFilters` prop and reports every change through
`onFiltersSaved`. Both use a `SavedFilterRecord`: the filter descriptors of each filter set, keyed by
[filter set key](filter_provider.md#filter-sets-and-keys).

```ts
type SavedFilterRecord = Record<string, FilterContainerFilterDescriptor[]>;

const record: SavedFilterRecord = {
  orders: [
    {
      id: "7d0b5c1e-...",
      active: false,
      filter: { column: "ccy", op: "=", value: "EUR", name: "Euro orders" },
    },
    {
      id: "a91f3e02-...",
      active: true,
      filter: {
        op: "and",
        name: "Large GBP",
        filters: [
          { column: "ccy", op: "=", value: "GBP" },
          { column: "quantity", op: ">", value: 10000 },
        ],
      },
    },
  ],
};
```

`onFiltersSaved` is called when the user saves, renames or deletes a filter. Store the record wherever suits
the application, and pass it back as `savedFilters` next time. Here `loadSavedFilters` and `storeSavedFilters`
stand for the application's own storage:

```tsx
const savedFilters = useMemo<SavedFilterRecord | undefined>(
  () => loadSavedFilters(),
  [],
);

<FilterProvider
  savedFilters={savedFilters}
  onFiltersSaved={(record) => storeSavedFilters(record)}
>
```

The record holds every descriptor in each set, including the unsaved and null descriptors and the `active`
flags. Strip these if you want to keep only the named filters, or keep them to restore which filter was in
effect.

Choose keys that suit where the filters should be shared. A key per table (`"SIMUL:orders"`) shares a user's
saved filters across every view of that table. A key per view keeps them separate.

### With a FilterBar

`FilterBar` has no FilterProvider. Its state is a `FilterState`:

```ts
type FilterState = {
  filters: Filter[];        // the pills
  activeIndices: number[];  // which pills are applied
};
```

Persist it from `onFilterStateChanged` and restore it through `filterState` or `defaultFilterState`. This one
object covers both the filters the user has built and which of them are in effect.

To share named filters beyond one FilterBar, listen for `onFilterRenamed` (the user named a pill) and
`onFilterDeleted`. `usePersistFilterState` in `@vuu-ui/vuu-datatable` does all of this for a feature in a Vuu
shell application:

- the FilterBar's `filterState` is saved in the layout, as `"filterbar-config"`;
- named filters are saved in the `"filters"` application setting, under a `module:table` key, so every view of
  the table can offer them;
- it builds a menu of those saved filters for the FilterBar.

The quick filter columns and values can be persisted the same way, from `onChangeQuickFilterColumns` and
`onQuickFilterValuesChange`, and the filter mode from `onChangeFilterMode`.

## Summary

| What                         | Component       | Report changes with                | Restore with                                 | Typical store          |
| ---------------------------- | --------------- | ---------------------------------- | -------------------------------------------- | ---------------------- |
| filter in effect             | DataSource      | `config` event                     | `filterSpec` constructor prop                | layout                 |
| filter in effect             | FilterProvider  | `useSavedFilters().currentFilter`  | active descriptor in `savedFilters`          | layout                 |
| saved filters                | FilterProvider  | `onFiltersSaved`                   | `savedFilters`                               | application settings   |
| pills and active pills       | FilterBar       | `onFilterStateChanged`             | `filterState` / `defaultFilterState`         | layout                 |
| named FilterBar filters      | FilterBar       | `onFilterRenamed`, `onFilterDeleted` | the FilterBar menu (`usePersistFilterState`) | application settings |
| quick filters                | FilterBar       | `onChangeQuickFilterColumns`, `onQuickFilterValuesChange` | `QuickFilterProps`    | layout                 |
