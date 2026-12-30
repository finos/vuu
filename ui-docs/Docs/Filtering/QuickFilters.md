# Quick Filters

Quick filters are a search box and a row of column filters, above a table. They're part of the [filter bar](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterBar.md), and the user can choose which columns have one.

Type `XLON` in the search box, then pick a currency:

```tsx
const TableWithFilterBar = (
  props: Pick<
    FilterBarProps,
    "QuickFilterProps" | "defaultFilterState" | "variant"
  >,
) => {
  const dataSource = useInstruments();

  const applyFilter = useCallback(
    (filter: Filter) => dataSource.setFilter?.(filter),
    [dataSource],
  );
  const clearFilter = useCallback(
    () => dataSource.clearFilter?.(),
    [dataSource],
  );

  return (
    <DataSourceProvider dataSource={dataSource}>
      <FilterBar
        {...props}
        columnDescriptors={columns}
        onApplyFilter={applyFilter}
        onClearFilter={clearFilter}
        vuuTable={table}
      />
      <Table config={config} dataSource={dataSource} height={300} width={640} />
    </DataSourceProvider>
  );
};

export const QuickFiltersOnly = () => (
  <TableWithFilterBar
    QuickFilterProps={{
      defaultQuickFilterColumns: ["currency", "price"],
    }}
    variant="quick-filters-only"
  />
);
```

Everything the user sets is joined with `and`, and passed to the bar's `onApplyFilter`.

**Search** finds text anywhere in a string column, and a match in any one column is enough. It applies shortly after the user stops typing.

**The column filters** use `=`. On a number, date or time column, the user can click the operator to change it.

**The button at the end** opens a list of columns, to add, remove or reorder. The list opens in the app's context panel if there is one, and in a popup if not.

## With named filters

The `variant` decides what's in the bar:

| `variant`               | Shows                                              |
| ----------------------- | -------------------------------------------------- |
| `"custom-filters-only"` | Named filters. This is the default.                |
| `"quick-filters-only"`  | Quick filters                                      |
| `"full-filters"`        | Both, one at a time, with a button to switch       |

Click the icon at the start of the bar to switch to the quick filters, then pick a currency:

```tsx
const defaultFilterState: FilterState = {
  filters: [{ column: "price", name: "Over 500", op: ">", value: 500 }],
  activeIndices: [0],
};

export const PillsAndQuickFilters = () => (
  <TableWithFilterBar
    QuickFilterProps={{
      defaultQuickFilterColumns: ["currency"],
    }}
    defaultFilterState={defaultFilterState}
    variant="full-filters"
  />
);
```

Both sets apply, whichever one is in view. The number on the icon counts the conditions in both.

To choose what's shown first, set `defaultFilterMode`. To control it, use `filterMode` and `onChangeFilterMode`.

## Keeping the columns and values

To save what the user chose, control the columns and the values:

```tsx
const initialValues: QuickFilterValues = {
  currency: { op: "=", value: "EUR" },
};

export const ControlledValues = () => {
  const [quickFilterColumns, setQuickFilterColumns] = useState([
    "currency",
    "price",
  ]);
  const [quickFilterValues, setQuickFilterValues] = useState(initialValues);

  return (
    <TableWithFilterBar
      QuickFilterProps={{
        onChangeQuickFilterColumns: setQuickFilterColumns,
        onQuickFilterValuesChange: setQuickFilterValues,
        quickFilterColumns,
        quickFilterValues,
      }}
      variant="quick-filters-only"
    />
  );
};
```

Each value has an operator, and is keyed by the name of its column. Both objects can be saved as JSON. Remove a value and its filter is cleared.

## QuickFilterProps

| Prop                                                   | Effect                                                                                                    |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| `quickFilterColumns`, `defaultQuickFilterColumns`      | The columns with a quick filter, in order, controlled or not.                                             |
| `onChangeQuickFilterColumns`                           | Called when the user changes the columns.                                                                 |
| `quickFilterValues`, `onQuickFilterValuesChange`       | The values, and the function to call when one changes.                                                    |
| `allowAddColumn`                                       | `false` hides the button that chooses columns.                                                            |
| `allowFind`                                            | `false` hides the search box.                                                                             |
| `showFind`                                             | The names of the columns to search. By default it's every string column.                                  |
| `applyHiddenValues`                                    | `true` still applies a value after its column is removed from the bar. By default it stops applying, but is kept in case the column comes back. |
| `onQuickFilterChange`                                  | Called with the filter from the quick filters alone, and how many are set.                                |
