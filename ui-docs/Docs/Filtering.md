# Filtering

Filtering in Vuu happens on the server. A client never downloads a table and filters it locally. It asks the
server for a viewport with a filter, and the server sends only the rows that pass. Because a viewport only
sends rows in its visible range, a filter on a table of millions of rows costs the client no more than a
filter on a table of ten.

The pages in this section follow a filter from the server outwards:

- [The Filter Language](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterLanguage.md) - the string format a filter takes on the wire, as parsed by
  the server, with every operator it supports.
- [The Filter Type](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterType.md) - the structured `Filter` type the UI works with, how it converts to and
  from the wire format, and the extensions the UI adds for dates, times and scaled decimals.
- [Filtering a DataSource](https://finos.github.io/vuu/ui-docs/Docs/Filtering/DataSourceFiltering.md) - how a filter gets onto a viewport: `setFilter`, base
  filters, and what the DataSource does with the filter columns.
- [Filters and Typeahead](https://finos.github.io/vuu/ui-docs/Docs/Filtering/Typeahead.md) - the typeahead service that suggests filter values, and why the
  suggestions depend on the filter in effect.
- [Choosing a Filter Component](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterComponents.md) - the React components in `@vuu-ui/vuu-filters`, and which to use when.
- [The FilterProvider](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterProvider.md) - the context that holds the current filter and saved filters,
  shared by filter components and the Table context menu.
- [Column Filters](https://finos.github.io/vuu/ui-docs/Docs/Filtering/ColumnFilters.md) - a filter on one column, toggle buttons, and filters under the column headers.
- [Filter Panels](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterPanels.md) - several column filters that make one filter, beside a table, on a tab or behind a button.
- [The Filter Bar](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterBar.md) - named filters as pills, and the filter editor.
- [Quick Filters](https://finos.github.io/vuu/ui-docs/Docs/Filtering/QuickFilters.md) - a search box and a row of column filters above a table.
- [Filtering from a Cell](https://finos.github.io/vuu/ui-docs/Docs/Filtering/ContextMenu.md) - filter actions in the Table context menu.
- [Saved Filters](https://finos.github.io/vuu/ui-docs/Docs/Filtering/SavedFilters.md) - lists of filters the user has saved.
- [Persisting Filters](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterPersistence.md) - keeping the filter in effect, and a user's saved filters,
  across sessions.
- [API reference](https://finos.github.io/vuu/ui-docs/Docs/Filtering/ApiReference.md) - the props of every filter component, the hooks and the types.

## The big picture

```
 ┌───────────────────────────────────── Browser ─────────────────────────────────────┐
 │                                                                                    │
 │  FilterPanel / FilterBar / ColumnFilter / Table context menu                       │
 │        │  edits a Filter (structured)                                              │
 │        ▼                                                                           │
 │  FilterProvider (optional) ── holds the current filter and saved filters           │
 │        │                                                                           │
 │        ▼                                                                           │
 │  dataSource.setFilter(filter)                                                      │
 │        │  filterAsQuery(filter) ──► 'ccy = "EUR" and price > 100'                  │
 │        ▼                                                                           │
 │  VuuDataSource ── combines with baseFilter, adds filter columns to subscription    │
 │        │                                                                           │
 └────────┼───────────────────────────────────────────────────────────────────────────┘
          │  CHANGE_VP { filterSpec: { filter: 'ccy = "EUR" and price > 100' } }
          ▼
 ┌──────────────────────────────────── Vuu server ───────────────────────────────────┐
 │  FilterSpecParser (ANTLR) ──► filter tree ──► viewport keys recalculated          │
 │  getUniqueFieldValues (typeahead) reads the same filtered keys                    │
 └────────────────────────────────────────────────────────────────────────────────────┘
```

Two representations of a filter run through this picture:

| Representation      | Where it lives                              | Example                                     |
| ------------------- | ------------------------------------------- | ------------------------------------------- |
| Filter query string | the wire, `filterSpec.filter`               | `ccy = "EUR" and price > 100`               |
| `Filter` structure  | the UI: components, `filterSpec.filterStruct` | `{ op: "and", filters: [ ... ] }`          |

The structure is what the UI edits, displays and saves. The string is what the server reads. The UI keeps both
together on the DataSource as a `DataSourceFilter`, so neither has to be re-derived.
