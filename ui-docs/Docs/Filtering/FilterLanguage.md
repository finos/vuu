# The Filter Language

On the wire, a filter is a string. The client puts it in the `filterSpec` of a viewport request and the server
parses it with an [ANTLR grammar](https://github.com/finos/vuu/blob/main/vuu/src/main/antlr4/org/finos/vuu/grammar/Filter.g4).

## Where the filter travels

Every message that creates or changes a viewport carries the complete filter:

```json
{
  "type": "CHANGE_VP",
  "viewPortId": "user-1-3a6c...",
  "columns": ["ric", "ccy", "price", "quantity"],
  "sort": { "sortDefs": [] },
  "groupBy": [],
  "aggregations": [],
  "filterSpec": {
    "filter": "ccy = \"EUR\" and price > 100"
  }
}
```

The same `filterSpec` appears in `CREATE_VP`, and is echoed back in `CREATE_VP_SUCCESS` and `CHANGE_VP_SUCCESS`.
An empty string means no filter. A `CHANGE_VP` is not a delta: it always sends the whole viewport config, so
changing only the filter still sends columns, sort and groupBy.

The server applies the filter to the viewport's rows on the viewport thread, then sorts and groups the result.
Rows that start or stop matching as data ticks are added to, or removed from, the viewport automatically.

## Grammar

```
start        : orExpression EOF
orExpression : andExpression ('or' andExpression)*
andExpression: term ('and' term)*
term         : '(' orExpression ')'
             | column '='        scalar
             | column '!='       scalar
             | column '>'        NUMBER
             | column '>='       NUMBER
             | column '<'        NUMBER
             | column '<='       NUMBER
             | column 'starts'   STRING
             | column 'ends'     STRING
             | column 'contains' STRING
             | column 'in'       set
set          : '[' NUMBER (',' NUMBER)* ']' | '[' STRING (',' STRING)* ']' | '[' ']'
scalar       : NUMBER | STRING | BOOLEAN
```

## Operators

| Operator   | Value                       | Meaning                                                     | Example                      |
| ---------- | --------------------------- | ----------------------------------------------------------- | ---------------------------- |
| `=`        | number, string or boolean   | equal                                                       | `ccy = "EUR"`, `isLive = true` |
| `!=`       | number, string or boolean   | not equal                                                   | `side != "BUY"`              |
| `>`        | number                      | greater than                                                | `price > 100`                |
| `>=`       | number                      | greater than or equal                                       | `quantity >= 1000`           |
| `<`        | number                      | less than                                                   | `price < 99.5`               |
| `<=`       | number                      | less than or equal                                          | `filledQty <= 0`             |
| `starts`   | string                      | string value starts with                                    | `ric starts "AAP"`           |
| `ends`     | string                      | string value ends with                                      | `ric ends ".L"`              |
| `contains` | string                      | string value contains                                       | `description contains "Inc"` |
| `in`       | list of numbers or strings  | equal to any value in the list                              | `ccy in ["EUR","GBP","USD"]` |
| `and`      |                             | both sides match; binds more tightly than `or`              | `ccy = "EUR" and price > 100` |
| `or`       |                             | either side matches                                         | `ccy = "EUR" or ccy = "GBP"` |
| `( )`      |                             | grouping                                                    | `(a = 1 or b = 2) and c = 3` |

Things to know about the operators:

- `>`, `>=`, `<` and `<=` take only numbers. There is no string ordering.
- `starts`, `ends` and `contains` take only strings, are case sensitive, and never match a non-string column.
- An `in` list holds numbers or strings, not a mix. An empty list, `in []`, matches nothing.
- There is no `not` keyword, and no `between`. A range is two clauses joined by `and`:
  `price >= 100 and price <= 200`.
- `and` binds more tightly than `or`, so `a = 1 or b = 2 and c = 3` means `a = 1 or (b = 2 and c = 3)`.
- `=`, `in` and the numeric comparisons use a column index where the table defines one. `starts`, `ends`
  and `contains` always scan rows (see [Indices](https://vuu.finos.org/desktop/docs/perf/indices)).

## Values

| Token    | Form                                                       | Examples                        |
| -------- | ---------------------------------------------------------- | ------------------------------- |
| Column   | starts with a letter or `_`, then letters, digits, `_`, `.`, `-` | `ccy`, `bid_size`, `order.id` |
| Number   | optional `-`, digits, optional fraction                    | `100`, `-3`, `99.75`            |
| String   | double quoted; `\"` and `\\` escapes                       | `"EUR"`, `"O'Neil"`             |
| Boolean  | unquoted `true` or `false`                                 | `isLive = true`                 |

The server reads a value in terms of the column it is compared with. For example `notional = 1.25` on a
`scaleddecimal4` column compares scaled decimal values, and `lastUpdate > 1733616000000` on an `epochtimestamp`
column compares epoch milliseconds. There are no date or time literals: the UI turns dates and times into epoch
numbers before the filter is sent (see [The Filter Type](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterType.md#dates-and-times)).

## Errors

A filter that does not parse, or that names a column the viewport does not have, is rejected. A filter column
must be one of the viewport's columns, even if no one is looking at it. `VuuDataSource` handles this by adding
filter columns to the subscription for you (see [Filtering a DataSource](https://finos.github.io/vuu/ui-docs/Docs/Filtering/DataSourceFiltering.md#filter-columns-are-always-subscribed)).

## Examples

```
ccy in ["USD","GBP"]

ric starts "A"

quantity > 1000 or quantity < 10

ric = "TWTR" and quantity > 10000

(exchange = "XLON" or exchange = "XNYS") and price >= 100 and price <= 200
```

The server's [grammar tests](https://github.com/finos/vuu/blob/main/vuu/src/test/scala/org/finos/vuu/core/filter/FilterGrammarTest.scala)
have many more.

## The UI parser

The UI has its own parser for the same language, in `@vuu-ui/vuu-filter-parser`, built with Lezer. It turns a
filter string back into a [`Filter`](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterType.md) structure:

```ts
import { parseFilter } from "@vuu-ui/vuu-filter-parser";

parseFilter('ccy = "EUR" and price > 100');
// {
//   op: "and",
//   filters: [
//     { column: "ccy", op: "=", value: "EUR" },
//     { column: "price", op: ">", value: 100 },
//   ],
// }
```

The UI grammar accepts one addition, a trailing `as <name>`, which sets the filter's `name`:
`ccy = "EUR" as EuroOnly`. This exists for the UI only and is never sent to the server.
