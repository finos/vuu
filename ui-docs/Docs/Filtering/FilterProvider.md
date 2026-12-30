# The FilterProvider

A screen often has several things that change the same filter: a FilterPanel, a list of saved filters, a button
showing how many clauses are set, and filter actions in the Table context menu. `FilterProvider` is the React
context they share. It holds:

- the **current filter**, the one the user is working with;
- the user's **saved filters**, each a named filter;
- the prompts to name, rename and delete filters.

Components in `@vuu-ui/vuu-filters` read and change this state through the provider, so they stay in step with
each other without the application passing filters between them.

## The provider does not filter anything

`FilterProvider` knows nothing about DataSources. The application reads the current filter and applies it:

```tsx
import { FilterPanel, FilterProvider, useSavedFilters } from "@vuu-ui/vuu-filters";

const FilteredTable = ({ dataSource }) => {
  const { currentFilter } = useSavedFilters();

  useMemo(() => {
    if (currentFilter.filter) {
      dataSource.setFilter(currentFilter.filter);
    } else {
      dataSource.clearFilter();
    }
  }, [currentFilter, dataSource]);

  return (
    <>
      <FilterPanel>{/* FilterContainerColumnFilters */}</FilterPanel>
      <Table dataSource={dataSource} config={config} />
    </>
  );
};

<FilterProvider>
  <DataSourceProvider dataSource={dataSource}>
    <FilteredTable dataSource={dataSource} />
  </DataSourceProvider>
</FilterProvider>
```

This keeps the provider usable with any DataSource, and lets the application decide what a filter applies to,
for example one filter applied to two linked tables.

## Filter sets and keys

The provider holds any number of independent **filter sets**, each with its own current filter and saved
filters, identified by a string key. Components take a `filterProviderKey` prop, and the `useSavedFilters` hook
takes the key as an argument. Both default to `"GLOBAL"`.

Use one key per thing being filtered. A screen with an orders table and a trades table, each with its own filter
panel, would use keys such as `"orders"` and `"trades"`. Saved filters are kept per key, so the user sees only
the orders filters when filtering orders.

## Filter descriptors

Each filter set is a list of filter descriptors:

```ts
interface FilterContainerFilterDescriptor {
  id: string;
  active: boolean;
  filter: FilterContainerFilter | null;
}
```

At most one descriptor in a set is `active`. That one is the current filter. A saved filter has a generated `id`
and its name in `filter.name`. Three ids are reserved:

| id                          | Meaning                                                              |
| --------------------------- | -------------------------------------------------------------------- |
| `UNSAVED_FILTER` (`"unsaved-filter"`) | a filter the user has built but not saved                   |
| `NULL_FILTER` (`"null-filter"`) | no filter: the filter was cleared. Filter controls reset to empty |
| `EMPTY_FILTER` (`"empty-filter"`) | no filter: the user removed the last clause                     |

A set has at most one unsaved filter. When the user changes the filter, it replaces the previous unsaved filter,
and any saved filter that was current stops being current. When no descriptor is active, the current filter is
the null filter.

## How the state changes

| User action                                    | Provider call                    | Result                                          |
| ---------------------------------------------- | -------------------------------- | ----------------------------------------------- |
| edits the filter in a FilterPanel, or uses the Table context menu | `setCurrentFilter(key, filter)` | the filter becomes the current, unsaved filter |
| clicks Save and enters a name                  | `saveFilter(key, name)`          | the current filter gets that name and a new id, and is saved |
| clicks a saved filter                          | `setCurrentFilter(key, id)`      | that filter becomes current; clicking the current filter turns it off |
| clicks Clear                                   | `setCurrentFilter(key, NULL_FILTER)` | there is no current filter                    |
| renames a saved filter                         | `onFilterMenuAction(key, id, "rename")` | the provider prompts for the name, then renames it |
| removes a saved filter                         | `onFilterMenuAction(key, id, "remove")` | the provider asks for confirmation, then deletes it |

Saving with the name of an existing filter replaces that filter. Names are limited to `filterNameMaxLength`
characters, if set.

The provider renders the naming and confirmation dialogs itself, so every component gets the same prompts.

## useSavedFilters

Components use the `useSavedFilters` hook to work with a filter set. Use it in your own components too:

```ts
const {
  currentFilter,      // the active descriptor; currentFilter.filter is null when there is no filter
  savedFilters,       // the named filters in the set
  setCurrentFilter,   // (filter | id) => void
  clearCurrentFilter, // () => void
  saveFilter,         // (name) => void, names the current filter
  onFilterMenuAction, // (id, action) => void, rename or remove a saved filter
  filterNameMaxLength,
} = useSavedFilters("orders");
```

`setCurrentFilter` takes a `FilterContainerFilter`, to make it the current unsaved filter, or the id of a saved
filter.

## Props

| Prop                        | Use                                                                       |
| --------------------------- | ------------------------------------------------------------------------- |
| `savedFilters`              | the initial filter sets, as a `SavedFilterRecord` (see [Persisting Filters](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterPersistence.md)) |
| `onFiltersSaved`            | called with all filter sets when a filter is saved, renamed or deleted     |
| `filterNameMaxLength`       | the longest filter name allowed                                            |
| `columnFilterPatterns`      | date/time patterns for column filters, by column name                     |
| `columnTypeFilterPatterns`  | date/time patterns for column filters, by `serverDataType`                |

The provider reads `savedFilters` when the prop changes, and keeps its own state from then on. Pass a stable
reference, for example from `useMemo`, or every render resets the filters.

## Date and time patterns

A temporal column can be filtered at a different precision from the one the Table displays. For example, a table
shows `epochtimestampnano` values to the nanosecond, but users filter by time of day to the millisecond. A
`FilterContainerColumnFilter` can take a `pattern` prop to set this. Setting it on the provider instead means
every column filter for that column, or column type, uses it (more in
[Filtering dates and times](https://finos.github.io/vuu/ui-docs/Docs/DateTime/Filtering.md)):

```tsx
<FilterProvider
  columnFilterPatterns={{ lastUpdate: { time: "hh:mm:ss" } }}
  columnTypeFilterPatterns={{ epochtimestampnano: { time: "hh:mm:ss.ms" } }}
>
```

The Table context menu uses the same patterns, so "Set filter" on a timestamp cell matches the cell's whole
second, or millisecond, just as a value typed into the column filter would. The provider also keeps a registry of
the column descriptors used by mounted column filters, which the context menu consults for the same reason.

## Filtering while editing

An `EditableTable` inside a `FilterProvider` starts its edit sessions with every row of the source table, not
just the rows that pass the filter. The user can then widen or clear the filter while editing and still find
the rows they need. [Filtering while editing](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/FilteringWhileEditing.md), in the Data editing
guide, covers it in full.
