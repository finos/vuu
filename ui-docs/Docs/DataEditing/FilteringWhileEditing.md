# Filtering While Editing

A session table is a copy of the rows the table shows when editing begins.
If the table is filtered, only the filtered rows are copied, so changing the
filter in Edit mode can narrow what the user sees but never widen it: rows
outside the original filter aren't in the session table.

Wrap the table in a `FilterProvider` and the filter works the same way in
View and Edit modes. Editing begins with every row of the table, the filter
follows the table's filter, and rows the user has changed stay visible until
they save or cancel. The [FilterProvider](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterProvider.md) chapter of the
Filtering guide explains the provider itself.

## Opting in

The `FilterProvider` (from `@vuu-ui/vuu-filters`) is the only thing you add.
Filter the table's data source as you do in View mode:

```tsx
<FilterProvider>
  <CurrencyToggle
    onChange={(currency) => {
      dataSource.filter = { filter: `ccy = "${currency}"` };
    }}
  />
  <EditableTableContainer config={tableConfig} dataSource={dataSource} />
</FilterProvider>
```

Filters set any other way, such as with a `FilterBar` or a column filter, work
too: what matters is the filter on the data source the editing hooks were
given.

Without a `FilterProvider` the session keeps the rows it started with.

## What happens when editing begins

1. The edit session subscribes a hidden viewport on the same table, with no
   filter or grouping. It requests no rows, so it costs the client
   nothing.
2. The session table is copied from that viewport, so it holds every row of
   the table.
3. The session data source takes the table's filter, so the user sees the
   same rows as in View mode.

The hidden viewport is released when the session ends.

## The filter follows the table

While the session is active, a change to the table's filter is applied to
the session data source. Clearing the filter in Edit mode shows every row;
choosing another value shows the rows that match it, all of them editable.

## Changed rows stay visible

A row the user has edited, added or deleted stays visible until the session
ends, even when it no longer matches the filter. Otherwise an edit that
changes a filtered column, such as setting the currency of a `GBP` row to
`USD` while the table shows `GBP`, would make the row vanish before the user
could see or undo it.

The session filter is the table's filter with a clause for changed rows:

```
(ccy = "GBP") or vuuAction in ["addRow","editCell","deleteRow"]
```

This relies on the server setting the session table's `vuuAction` column on
each change. A server that sets it only on delete keeps deleted rows visible,
but an edited or added row that doesn't match the filter is hidden. It is
still in the session and is saved or cancelled with the others.

## Suggestions in Edit mode

A `typeahead` editor suggests values from the whole table during an edit
session, not just the filtered rows, so the user can choose a value that the
current filter hides. This applies to table cells and to forms, including the
create form. In a cell without `allowFreeText`, the same values decide what
can be committed, so a value the filter hides is accepted.

Filter controls are unchanged: their suggestions come from the filtered table.

## Things to know

- This applies to sessions that copy `All` rows. Sessions that copy
  `Selected` or `Empty`, such as the bulk edit dialog, are unaffected.
- A session table with its own columns (see
  [Divergent edit tables](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/DivergentEditTables.md)) follows the table's
  filter only when it has every column the filter names. While the filter
  names any other column, the session shows every row.

The showcase example is **Data Editing › Editable Table › Filter In Edit
Mode**. See `DESIGN.md` in `@vuu-ui/vuu-data-editing` for the details.
