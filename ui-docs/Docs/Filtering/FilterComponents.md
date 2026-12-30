# Choosing a Filter Component

`@vuu-ui/vuu-filters` has components for building, showing and saving filters. This page helps you pick one. The chapters after it show each in use.

| You want                                                        | Use                                              | See                                                    |
| --------------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------ |
| A filter on one column                                          | `ColumnFilter`                                   | [Column Filters](https://finos.github.io/vuu/ui-docs/Docs/Filtering/ColumnFilters.md)               |
| A few buttons for a column with a few values                    | `ColumnFilter` with `variant="toggle"`           | [Column Filters](https://finos.github.io/vuu/ui-docs/Docs/Filtering/ColumnFilters.md#toggle-buttons) |
| A filter input under each column header                         | `InlineFilter`                                   | [Column Filters](https://finos.github.io/vuu/ui-docs/Docs/Filtering/ColumnFilters.md#filters-under-the-column-headers) |
| A form of column filters beside a table                         | `FilterPanel`, or `TabbedFilterContainer`        | [Filter Panels](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterPanels.md)                 |
| Any number of named filters the user builds and switches on     | `FilterBar`                                      | [The Filter Bar](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterBar.md)                   |
| A search box and a row of quick filters above a table           | `FilterBar` with `variant="quick-filters-only"`  | [Quick Filters](https://finos.github.io/vuu/ui-docs/Docs/Filtering/QuickFilters.md)                 |
| Filtering from a right-click on a cell                          | `useFilterContextMenu`                           | [Filtering from a Cell](https://finos.github.io/vuu/ui-docs/Docs/Filtering/ContextMenu.md)          |
| A list of filters the user saved earlier                        | `SavedFilterPanel`                               | [Saved Filters](https://finos.github.io/vuu/ui-docs/Docs/Filtering/SavedFilters.md)                 |
| A table with a filter bar, already connected                    | `FilterTable`                                    | [Ready-made tables](https://finos.github.io/vuu/ui-docs/Docs/Table/ReadyMadeTables.md)   |

## Two families

**Column filters** hold one condition per column, and join them with `and`. The panels, the context menu and the saved filters all belong to this family. They share one current filter through the [FilterProvider](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterProvider.md), so a filter set from a cell shows up in the panel.

**The filter bar** holds a list of filters, each with a name. One filter can have several conditions, joined with either `and` or `or`. The bar looks after its own state and doesn't use the `FilterProvider`.

Use a panel when users always filter on the same few columns. Use the filter bar when they need to build filters you can't predict.

## You apply the filter

None of these components filters a table. Each one reports a filter, and your app passes it to the data source:

```tsx
<FilterContainer
  onFilterApplied={(filter) => dataSource.setFilter?.(filter)}
  onFilterCleared={() => dataSource.clearFilter?.()}
>
```

That's why one filter can apply to two tables, or wait until the user clicks a button. The exception is `FilterTable`, which connects its filter bar to its table for you.

With a `FilterProvider`, apply the provider's current filter instead:

```tsx
export const useApplyCurrentFilter = (dataSource: DataSource) => {
  const { currentFilter } = useSavedFilters();

  useEffect(() => {
    if (currentFilter.filter) {
      dataSource.setFilter?.(currentFilter.filter);
    } else {
      dataSource.clearFilter?.();
    }
  }, [currentFilter, dataSource]);
};
```

The examples in the next chapters use this hook.

## Suggestions need a data source

Filters on string columns suggest values from the server. For that they need two things: a `DataSourceProvider` above them, and the `table` to ask about. See [Filters and Typeahead](https://finos.github.io/vuu/ui-docs/Docs/Filtering/Typeahead.md).

```tsx
<DataSourceProvider dataSource={dataSource}>
  <ColumnFilter column={currency} onCommit={handleCommit} table={table} />
</DataSourceProvider>
```

Without them, the user types a value with no suggestions.
