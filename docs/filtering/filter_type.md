import { SvgDottySeparator } from "@site/src/components/SvgDottySeparator";

# The Filter Type

<SvgDottySeparator style={{marginBottom: 32}}/>

The UI does not edit filter strings. It works with a `Filter` structure, defined in `@vuu-ui/vuu-filter-types`,
which can express any filter the server supports. Components build and display `Filter`s, the FilterProvider
stores them, and a DataSource converts them to a [filter string](filter_language.md) only when it sends them to
the server.

## The Filter structure

A `Filter` is one of three shapes:

```ts
// A single value clause: column, operator, value
interface SingleValueFilterClause {
  column: string;
  op: "=" | "!=" | ">" | ">=" | "<" | "<=" | "contains" | "starts" | "ends";
  value: string | number | boolean | ScaledDecimal;
  extendedOptions?: ExtendedFilterOptions;
  name?: string;
}

// A multi value clause: column 'in' values
interface MultiValueFilterClause {
  column: string;
  op: "in";
  values: string[] | number[] | boolean[];
  name?: string;
}

// Clauses combined with 'and' or 'or'. Filters nest to any depth.
interface MultiClauseFilter {
  op: "and" | "or";
  filters: Filter[];
  name?: string;
}

type FilterClause = SingleValueFilterClause | MultiValueFilterClause;
type Filter = FilterClause | MultiClauseFilter;
```

The same filter in both forms:

```ts
// (exchange = "XLON" or exchange = "XNYS") and price > 100
const filter: Filter = {
  op: "and",
  filters: [
    {
      op: "or",
      filters: [
        { column: "exchange", op: "=", value: "XLON" },
        { column: "exchange", op: "=", value: "XNYS" },
      ],
    },
    { column: "price", op: ">", value: 100 },
  ],
};
```

`name` is optional on any filter. It labels a saved filter, and is not part of the query.

## Operators

| Type                         | Operators                                     |
| ---------------------------- | --------------------------------------------- |
| `NumericFilterClauseOp`      | `=` `!=` `>` `>=` `<` `<=`                    |
| `SingleValueFilterClauseOp`  | the numeric operators plus `contains` `starts` `ends` |
| `MultipleValueFilterClauseOp` | `in`                                         |
| `FilterClauseOp`             | all of the above                              |
| `FilterCombinatorOp`         | `and` `or`                                    |
| `FilterClauseOpBetween`      | `between` `between-inclusive` (UI only, see below) |
| `ColumnFilterOp`             | `FilterClauseOp` plus the two `between` operators |

The operators a filter component offers depend on the column type:

| Column type                                     | Operators offered                                                   |
| ----------------------------------------------- | ------------------------------------------------------------------- |
| string                                          | `=` `!=` `starts` `ends` `contains` (and `in`, where a component supports multiple values) |
| int, long, double, scaled decimal, date, time   | `=` `!=` `>` `>=` `<` `<=` and `between` `between-inclusive`        |
| boolean                                         | `=` `!=`                                                            |

### between

`between` and `between-inclusive` are not filter operators: no `Filter` has `op: "between"`. They are column filter
operators, offered by the `ColumnFilter` component, which shows two inputs for them. When the user commits a
range, it becomes an `and` of two clauses:

| Column filter                       | Filter                                     |
| ----------------------------------- | ------------------------------------------ |
| price `between` 100 and 200          | `price > 100 and price < 200`              |
| price `between-inclusive` 100 and 200 | `price >= 100 and price <= 200`          |
| only the first value entered        | `price = 100`                              |
| only the second value entered       | `price < 200` (or `<=` if inclusive)       |

`isBetweenFilter` recognises such a pair of clauses, so a component can show a filter as a range again.

## Converting between the two forms

```ts
import { filterAsQuery } from "@vuu-ui/vuu-utils";
import { parseFilter } from "@vuu-ui/vuu-filter-parser";

const query = filterAsQuery(filter); // Filter -> string
const filter2 = parseFilter(query);  // string -> Filter
```

`filterAsQuery` quotes string values and leaves numbers and booleans bare. Without column metadata it also
leaves a string that looks like an integer bare, as it may be a `long` value held as a string. It does better with column
metadata: pass `columnsByName` and it uses each column's `serverDataType` and type to format values, and to
expand dates, times and scaled decimals as described below.

```ts
import { filterAsQuery, getColumnsByNameForFilter } from "@vuu-ui/vuu-utils";

const query = filterAsQuery(filter, {
  columnsByName: getColumnsByNameForFilter(tableSchema, getColumnsByName(columns)),
});
```

`getColumnsByNameForFilter` merges the table schema with any column descriptors the client has refined, for
example a `long` column shown as a date. You rarely call `filterAsQuery` yourself: `dataSource.setFilter` does it
(see [Filtering a DataSource](datasource_filtering.md)).

A round trip is not always exact. A clause on a date or scaled decimal column can expand to a range, which
parses back as two clauses. This is why the DataSource keeps the original structure alongside the string,
rather than parsing the string again.

## Dates and times

The server has no date or time literals. Temporal columns hold epoch numbers (`epochtimestamp` in milliseconds,
`epochtimestampnano` in nanoseconds, or a `long` column described as a date or time on the client). The UI
converts a temporal filter value to epoch numbers, at the precision the value implies:

| Value                                         | Matches                       | `=` becomes                                     |
| --------------------------------------------- | ----------------------------- | ----------------------------------------------- |
| a date, or a datetime at the start of a day   | the whole day                 | `(col >= startOfDay and col < startOfNextDay)`  |
| a time of day `hh:mm:ss`                      | the whole second              | `(col >= t and col < t + 1s)`                   |
| a time of day `hh:mm:ss.fff`                  | the whole millisecond         | `(col >= t and col < t + 1ms)`                  |
| any other timestamp                           | exactly that instant          | `col = t`                                       |

The other operators follow the same period: `>` a day becomes `>=` the start of the next day, `<=` a day becomes
`<` the start of the next day, and `!=` becomes the `or` of the two outside ranges. Day boundaries are
calculated in the column's time zone and are safe across daylight saving changes.

## Extended filters

Some clauses need more than column, operator and value to produce their query. These carry
`extendedOptions`, and their query is created when it is needed, not when the clause is created:

- **A time of day** (`type: "TimeString"`). The value is a string like `"09:30:00"`, and the options say which
  day it applies to: `date: "today"`, `"yesterday"`, or an ISO date (`"2026-12-08"`). A filter saved with
  `date: "today"` means today whenever it is applied, not the day it was saved. The options also hold the
  column's `encoding` (`epochMillis` or `epochNanos`) and `timeZone`.
- **A scaled decimal** (`type: "ScaledDecimal"`). Where a column holds more decimal places than it displays,
  a value matches every number that displays as that value. With two decimals displayed and rounding,
  `notional = 1.23` matches `1.225 <= notional < 1.235`. A value entered with more decimals than are displayed
  is matched at its own precision. The options hold the column's `scale`, displayed `decimals` and
  `roundingRule`, and the value is a decimal string, so it keeps its precision.

```ts
const clause: SingleValueFilterClause = {
  column: "lastUpdate",
  op: ">=",
  value: "09:30:00",
  extendedOptions: { type: "TimeString", date: "today", encoding: "epochMillis" },
};
```

All the options are plain JSON, so an extended filter can be saved and restored like any other filter. Filter
components create extended clauses for you: a `ColumnFilter` on a time column or a scaled decimal column
produces them. In memory such a clause may be an `ExtendedSingleValueFilterClause`, a class with an `asQuery()`
method. Its `toJSON()` writes the plain form above.

## Filters used by filter components

`FilterContainer` and the components built on it handle a subset of `Filter`, typed as `FilterContainerFilter`:
a single clause, or an `and` of clauses in which each item is a clause or a `between` pair. There is at most one
entry per column. A FilterContainer never produces `or` or `in`.

The `FilterBar` and its `FilterEditor` support the full structure, including `or`.

## Utilities

These are exported from `@vuu-ui/vuu-utils`:

| Function                          | Use                                                           |
| --------------------------------- | ------------------------------------------------------------- |
| `filterAsQuery(filter, opts?)`    | create the query string                                       |
| `isSingleValueFilter`, `isMultiValueFilter`, `isInFilter` | type guards for clauses                   |
| `isMultiClauseFilter`, `isAndFilter`, `isOrFilter` | type guards for combined filters                    |
| `isBetweenFilter`                 | true for a `>`/`>=` and `<`/`<=` pair on one column           |
| `isExtendedFilter`                | true for a clause with `extendedOptions`                      |
| `isNamedFilter`                   | true for a filter with a `name`                               |
| `filtersAreEqual(f1, f2)`         | structural equality                                           |
| `extractFilterForColumn(filter, column)` | the part of a filter that applies to one column        |
| `getColumnValueFromFilter`        | the value a column filter control should show for a filter    |

`@vuu-ui/vuu-filter-parser` exports `parseFilter`, and `filterPredicate`, which builds a function to test a row
against a filter. Local (in-browser) DataSources use `filterPredicate` to filter rows.
