import { SvgDottySeparator } from "@site/src/components/SvgDottySeparator";

# Filtering

<SvgDottySeparator style={{marginBottom: 32}}/>

Filtering in Vuu happens on the server. A client never downloads a table and filters it locally. It asks the
server for a viewport with a filter, and the server sends only the rows that pass. Because a viewport only
sends rows in its visible range, a filter on a table of millions of rows costs the client no more than a
filter on a table of ten.

The pages in this section follow a filter from the server outwards:

- [The Filter Language](filter_language.md) - the string format a filter takes on the wire, as parsed by
  the server, with every operator it supports.
- [The Filter Type](filter_type.md) - the structured `Filter` type the UI works with, how it converts to and
  from the wire format, and the extensions the UI adds for dates, times and scaled decimals.
- [Filtering a DataSource](datasource_filtering.md) - how a filter gets onto a viewport: `setFilter`, base
  filters, and what the DataSource does with the filter columns.
- [Filters and Typeahead](typeahead.md) - the typeahead service that suggests filter values, and why the
  suggestions depend on the filter in effect.
- [Filter Components](filter_components.md) - the React components in `@vuu-ui/vuu-filters`.
- [The FilterProvider](filter_provider.md) - the context that holds the current filter and saved filters,
  shared by filter components and the Table context menu.
- [Persisting Filters](filter_persistence.md) - keeping the filter in effect, and a user's saved filters,
  across sessions.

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
