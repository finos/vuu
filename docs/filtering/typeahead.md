import { SvgDottySeparator } from "@site/src/components/SvgDottySeparator";

# Filters and Typeahead

<SvgDottySeparator style={{marginBottom: 32}}/>

A user filtering on a string column usually wants to pick a value rather than type one exactly. Vuu supports this
with a typeahead service: given a column, the server returns the distinct values in that column, optionally
narrowed to those starting with some text. Filter value inputs use it to offer suggestions as the user types.

## The typeahead RPC

Typeahead is two RPC methods, handled by `TypeAheadRpcHandler` on the server:

| rpcName                            | params                                  | returns                                    |
| ---------------------------------- | --------------------------------------- | ------------------------------------------ |
| `getUniqueFieldValues`             | `module`, `table`, `column`             | distinct values of the column              |
| `getUniqueFieldValuesStartingWith` | `module`, `table`, `column`, `starts`   | distinct values starting with `starts`     |

```json
{
  "type": "RPC_REQUEST",
  "rpcName": "getUniqueFieldValuesStartingWith",
  "params": { "module": "SIMUL", "table": "instruments", "column": "ric", "starts": "AA" },
  "context": { "type": "VIEWPORT_CONTEXT", "viewPortId": "user-1-3a6c..." }
}
```

The response's `result.data` is an array of strings. The service has some limits:

- It returns at most **10 values**. The user narrows the list by typing more.
- It supports **string columns only**. For any other column type it returns an empty list.
- `starts` matching is **case insensitive**: `aa` finds `AAPL.OQ`. (The `starts` filter operator, by contrast,
  is case sensitive.)

## Suggestions come from the viewport, not the table

The request carries a viewport context, and the server reads values from **that viewport's rows**, not from the
whole table. The viewport's rows are the rows that pass its filter. So typeahead suggestions always reflect the
filter in effect:

- With `exchange = "XLON"` applied, suggestions for `ric` are only London instruments. This is usually what the
  user wants: a value that would match no rows is not offered.
- With a filter on the **same** column, say `ccy = "EUR"`, the suggestions for `ccy` are just `EUR`. The other
  currencies have been filtered out of the viewport, so the user cannot find them to change the filter.

Components that edit a column which is already filtered must deal with the second case. `ToggleFilter`, for
example, checks which of its values have data only while there is no filter on its own column. While there is,
it keeps the result of its last check. An application that wants suggestions unaffected by the user's filter
can give the filter component its own unfiltered DataSource on the same table (see below).

A base filter, on the other hand, always applies: the base filter is part of the viewport's filter, so values
outside it are never suggested.

## Typeahead in the UI

Filter components get suggestions with the `useTypeaheadSuggestions` hook from `@vuu-ui/vuu-utils` (also exported
from `@vuu-ui/vuu-data-react`). It returns a `SuggestionFetcher`:

```ts
type SuggestionFetcher = (params: TypeaheadParams) => Promise<string[] | false>;
type TypeaheadParams = [VuuTable, string] | [VuuTable, string, string]; // table, column, starts?
```

```tsx
import { getTypeaheadParams, useTypeaheadSuggestions } from "@vuu-ui/vuu-utils";

const getSuggestions = useTypeaheadSuggestions();

const suggestions = await getSuggestions(
  getTypeaheadParams(table, "ric", inputText),
);
```

`getTypeaheadParams` leaves out `starts` when the text is empty, so the full list (well, the first 10) is
requested, or when the text exactly matches a value already selected. The fetcher resolves `false` if the request
fails.

The hook sends the request through `dataSource.rpcRequest`, so it needs a DataSource. It takes it from the nearest
**`DataSourceProvider`**. Without one, it logs a warning and returns no suggestions. This is the usual reason for
filter inputs that offer nothing:

```tsx
import { DataSourceProvider } from "@vuu-ui/vuu-utils";

<DataSourceProvider dataSource={dataSource}>
  <FilterPanel>
    <FilterContainerColumnFilter column={ricColumn} table={table} />
  </FilterPanel>
  <Table dataSource={dataSource} config={config} />
</DataSourceProvider>
```

Because the provider decides which viewport answers typeahead, it also decides which filter the suggestions
reflect. Providing a second DataSource on the same table, with no filter, gives suggestions from every row.

A `VuuDataSource` that is still subscribing holds the request until the viewport exists. Local DataSources in
`@vuu-ui/vuu-data-test` answer typeahead requests from their own (filtered) data, so components behave the same
in tests and the Showcase.

## Where typeahead is used

| Component                                       | Use of typeahead                                                 |
| ----------------------------------------------- | ---------------------------------------------------------------- |
| `ColumnFilter` on a string column               | suggestions as the user types; the `search` and `pick` variants  |
| `InlineFilter`                                  | suggestions for each column, shown before any text is typed      |
| `FilterBar` filter clause editor, `QuickFilters` | suggestions for the clause value                               |
| `ToggleFilter`                                  | checks which of its fixed values have data, and disables the rest |
| `VuuTypeaheadInput` (`@vuu-ui/vuu-ui-controls`)  | the underlying input; `minCharacterCountToTriggerSuggestions` sets how many characters to type first (default 1) |

Components that render a typeahead input need a `table` prop (the `VuuTable` to query). `FilterBar` calls it
`vuuTable`.
