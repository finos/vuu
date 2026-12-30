# Filtering a DataSource

A UI component never talks to a viewport directly. It uses a `DataSource` (see [Vuu Data](https://vuu.finos.org/desktop/docs/ui/vuu_data)), and
the DataSource owns the viewport's config: columns, sort, groupBy, aggregations and filter. To filter a table,
you set the filter on its DataSource.

## DataSourceFilter

The DataSource holds its filter as a `DataSourceFilter`, the [wire](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterLanguage.md) `VuuFilter` with the
[structure](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterType.md) alongside it:

```ts
interface DataSourceFilter {
  filter: string;        // the query string, sent to the server
  filterStruct?: Filter; // the same filter as a structure, kept in the UI
}
```

It is the `filterSpec` of the DataSource config:

```ts
dataSource.config.filterSpec; // { filter: 'ccy = "EUR"', filterStruct: { column: "ccy", op: "=", value: "EUR" } }
```

Only `filter` goes to the server. `filterStruct` lets UI components read the filter without parsing it.

## Setting the filter

```ts
dataSource.setFilter({ column: "ccy", op: "=", value: "EUR" });

dataSource.clearFilter();
```

`setFilter` takes a `Filter`, creates the query with `filterAsQuery`, and stores both. This is the method to use.
It formats values by column type, taking types from the table schema where the DataSource has one. If you have
refined column types on the client, for example a `long` column displayed as a date, or a column with its own
time zone, pass your column descriptors so the filter is serialized to match what the user sees:

```ts
dataSource.setFilter(filter, { columnsByName: getColumnsByName(columns) });
```

There are other ways to set a filter, all of which end in the same place:

| API                                                     | Notes                                                    |
| ------------------------------------------------------- | -------------------------------------------------------- |
| `new VuuDataSource({ table, filterSpec })`              | the initial filter, e.g. restored from saved state       |
| `dataSource.subscribe({ filterSpec, ... }, callback)`   | a filter supplied at subscription                        |
| `dataSource.config = { ...dataSource.config, filterSpec }` | change the filter together with other config          |
| `dataSource.filter = { filter: "ccy = \"EUR\"" }`       | deprecated, use `setFilter`                              |

Where a `filterSpec` arrives without a `filterStruct`, the DataSource parses the string to create one.

## What happens next

Setting a filter changes the DataSource config. The DataSource:

1. stores the new config and works out what changed;
2. adds any filter columns missing from the subscription (see below);
3. for a `VuuDataSource`, sends the new config to the server, which arrives as a `CHANGE_VP`;
4. emits a `config` event, with `filterChanged: true` in the changes it reports.

Components listen for the `config` event. The Table, for example, scrolls back to the top when the filter
changes, and marks each column with the part of the filter that applies to it (`column.filter` on the runtime
column descriptor). An application listens for the same event to [persist](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterPersistence.md) the config.

The server replies with the filtered row count and rows for the visible range. There is nothing else to do: as
data ticks, the server keeps the viewport's rows in line with the filter.

## Filter columns are always subscribed

The server can only filter on columns that are in the viewport. A user may well filter on a column the table
does not show, so `VuuDataSource` adds every column named in the filter, and in the base filter, to the
columns it subscribes to. Your requested columns come first, and the filter columns follow, without repeats.
When the filter changes, the subscription changes with it.

`autosubscribeColumns`, a constructor prop, does the same for columns you name yourself.

## Base filters

A base filter is a filter applied underneath the user's filter. It is useful for a view that should only ever
show part of a table, for example one desk's orders, whatever the user filters on.

```ts
const dataSource = new VuuDataSource({
  table: { module: "TRADING", table: "orders" },
  baseFilterSpec: { filter: 'desk = "FX"' },
});

dataSource.setFilter({ column: "ccy", op: "=", value: "EUR" });
// sent to the server as: ccy = "EUR" and desk = "FX"
```

The base filter is held apart from the user's filter. `dataSource.filter` and the filter components only see the
user's filter, so the user cannot see or clear the base filter. The two are joined with `and` when the config is
sent to the server. `dataSource.baseFilter` reads or replaces the base filter.

## Other things that limit rows

Two features limit a viewport's rows without using `filterSpec`:

- **Visual links.** A child viewport linked to a parent shows only the rows that relate to the parent's
  selected rows. The server applies this, and it combines with the child's own filter (see
  [Visual Linking](https://vuu.finos.org/desktop/docs/ui/visual_linking)).
- **Freeze.** `dataSource.freeze()` stops the viewport receiving rows created after the freeze, so a fast
  changing view holds still. `unfreeze()` removes it.

## Local DataSources

`ArrayDataSource`, and the test DataSources built on it, hold their data in the browser. They take filters
through the same API and filter locally with `filterPredicate` from `@vuu-ui/vuu-utils`. A filter on a
date, time or scaled decimal column is evaluated from its query, so a date `=` covers the whole day exactly as
it does on the server. Components can therefore be built and tested against local data and behave the same
against a Vuu server.
