import { SvgDottySeparator } from "@site/src/components/SvgDottySeparator";

# Filter Components

<SvgDottySeparator style={{marginBottom: 32}}/>

`@vuu-ui/vuu-filters` provides components for building, showing and managing filters. They fall into two
families:

- **Column filters.** One control per column, each contributing one clause, combined with `and`. `ColumnFilter`,
  `FilterContainer`, `FilterPanel`, `TabbedFilterContainer`, `InlineFilter` and `ToggleFilter` are in this family,
  along with the saved filter components. They work with the [FilterProvider](filter_provider.md).
- **The FilterBar.** A toolbar of filter pills, each an arbitrary filter, with an editor that supports `and`, `or`
  and `in`, plus optional quick filters. It manages its own state.

None of the components applies a filter to a DataSource itself. They report filters, and the application, or a
wrapper like `FilterTable`, calls `dataSource.setFilter`. Every example below assumes a `DataSourceProvider` above
the components, so that [typeahead](typeahead.md) works.

## ColumnFilter

`ColumnFilter` edits the filter for one column. It renders a control to suit the column type: a text input with
typeahead for a string column, a number input, a date or time picker, or a toggle button group.

```tsx
<ColumnFilter
  column={{ name: "price", serverDataType: "double" }}
  defaultOperator="between-inclusive"
  onCommit={(column, op, value) => console.log(column.name, op, value)}
  table={table}
/>
```

| Prop                  | Use                                                                          |
| --------------------- | ---------------------------------------------------------------------------- |
| `column`              | the column descriptor; its `serverDataType` and type decide the control     |
| `operator` / `defaultOperator` | the operator, controlled or uncontrolled. Default `=`               |
| `showOperatorPicker`  | let the user choose the operator from those that suit the column type        |
| `operators`           | limit the operators offered by the picker                                    |
| `variant`             | `search` (type to get suggestions), `pick` (show suggestions on focus) or `toggle` (a ToggleFilter, for a few fixed values) |
| `values`, `labels`    | the values, and button labels, for the `toggle` variant                      |
| `pattern`             | for a temporal column, the date/time pattern of the control, if it should differ from the Table's |
| `table`               | the `VuuTable` used for typeahead                                            |
| `onCommit`            | called with the column, operator and value when the user commits a value     |

A `between` operator shows two inputs, for the start and end of the range. Values are validated against the
column type: a non-numeric value on a numeric column shows an error and is not committed.

On its own, a `ColumnFilter` just reports values. Inside a `FilterContainer`, use `FilterContainerColumnFilter`,
which takes the same props and contributes its clause to the container's filter.

## FilterContainer

`FilterContainer` combines the clauses of the `FilterContainerColumnFilter`s inside it. When any of them commits
a value, the container builds the combined filter, `and`ing one clause per column, and calls `onFilterApplied`.
When the last clause is cleared it calls `onFilterCleared`.

```tsx
<FilterContainer
  filter={filter}
  onFilterApplied={(filter) => dataSource.setFilter(filter)}
  onFilterCleared={() => dataSource.clearFilter()}
>
  <FilterContainerColumnFilter column={ccyColumn} table={table} />
  <FilterContainerColumnFilter column={priceColumn} showOperatorPicker />
  <FilterContainerColumnFilter column={lastUpdateColumn} defaultOperator="between" />
</FilterContainer>
```

The `filter` prop sets the values shown in the column filters. The children can be laid out however you like,
so long as they are inside the container. The filters it produces are `FilterContainerFilter`s (see
[The Filter Type](filter_type.md#filters-used-by-filter-components)).

`FilterContainer` is a building block. Most applications use `FilterPanel`.

## FilterPanel

`FilterPanel` is a `FilterContainer` with **Clear** and **Save** buttons, connected to the
[FilterProvider](filter_provider.md). A filter the user builds becomes the provider's current filter, and Save
prompts for a name and saves it.

```tsx
const { currentFilter } = useSavedFilters();

useMemo(() => {
  if (currentFilter.filter) {
    dataSource.setFilter(currentFilter.filter);
  } else {
    dataSource.clearFilter();
  }
}, [currentFilter, dataSource]);

return (
  <FilterPanel>
    <FilterContainerColumnFilter column={ccyColumn} table={table} />
    <FilterContainerColumnFilter column={priceColumn} showOperatorPicker />
  </FilterPanel>
);
```

| Prop                         | Use                                                                     |
| ---------------------------- | ----------------------------------------------------------------------- |
| `filterProviderKey`          | which of the provider's filter sets the panel works with. Default `GLOBAL` |
| `permissions.allowSaveFilter` | set `false` to hide the Save button                                    |
| `onFilterApplied`, `onFilterCleared` | also called, as for `FilterContainer`                           |

Because the panel follows the provider's current filter, it updates when the current filter changes elsewhere,
for example when the user picks a saved filter or uses the Table context menu.

## TabbedFilterContainer

`TabbedFilterContainer` puts a `FilterPanel` and a `SavedFilterPanel` on two tabs, labelled "Ad hoc" and "Saved"
by default (`filterTabLabel`, `savedFilterLabel`). It takes the props of `FilterPanel`, the column filters as
children, and `SavedFilterPanelProps` for the saved filter tab.

```tsx
<TabbedFilterContainer SavedFilterPanelProps={{ availableColumns: columns }}>
  <FilterContainerColumnFilter column={ccyColumn} table={table} />
  <FilterContainerColumnFilter column={priceColumn} />
</TabbedFilterContainer>
```

## SavedFilterPanel

`SavedFilterPanel` lists the saved filters for a FilterProvider key as `FilterPillNext` pills. Clicking a pill
makes it the current filter, or clicking the current filter turns it off. Each pill has a menu to rename or
remove the filter, subject to `filterPillPermissions` (`allowRename`, `allowRemove`, `allowEdit`,
`allowClose`). Pass `availableColumns` so that pill tooltips show column labels and formatted values.

## InlineFilter

`InlineFilter` is a row of filter inputs, one per table column. Pass it to the Table as a `customHeader`, and
the Table renders it below the column headers, so the inputs line up with, and scroll with, the columns. Each
input shows typeahead suggestions on focus.

```tsx
const inlineFilter = useMemo(
  () => (
    <InlineFilter
      table={table}
      onFilterApplied={(filter) => dataSource.setFilter(filter)}
      onFilterCleared={() => dataSource.clearFilter()}
    />
  ),
  [dataSource],
);

<Table config={config} dataSource={dataSource} customHeader={inlineFilter} />
```

## ToggleFilter

`ToggleFilter` is a toggle button group for a column with a few known values, plus an "all" button:

```tsx
<ToggleFilter
  column="side"
  table={table}
  values={["BUY", "SELL"]}
  onCommit={(e, value) => ...}
/>
```

On a string column, it uses typeahead to check which values currently have data, and disables those that have
none, with the tooltip "No matching data". It repeats the check when the DataSource's filter changes. On a
boolean column the values default to `[true, false]`. Usually you get a ToggleFilter from a `ColumnFilter` with
`variant="toggle"`.

## FilterToggleButton and FilterDisplay

`FilterToggleButton` is an icon button for opening and closing a filter panel. It shows how many clauses the
current filter has as a badge. Hovering it shows the filter (with `FilterDisplay`) and a **Clear All** button.
It reads the current filter from the FilterProvider.

`FilterDisplay` lists the clauses of a filter as readable text, one per column, with optional delete buttons
(`allowDelete`, `onDeleteFilterClause`). Pass `columns` for labels and formatted values.

## Filtering from the Table context menu

`useFilterContextMenu` adds filter actions to the Table's cell context menu. Right-click a cell and choose:

| Action                                    | Offered when                                    | Effect                                     |
| ----------------------------------------- | ----------------------------------------------- | ------------------------------------------ |
| Set filter *column* '*value*'             | the column is not the only one filtered         | replace the current filter with `column = value` |
| Add *column* '*value*' to existing filter | there is a filter, but not on this column       | add `column = value` to the current filter |
| Remove *column* '*value*' from filter     | this column and others are filtered             | remove this column's clause                |
| Clear filter                              | there is a filter                               | clear the current filter                   |

```tsx
const filterContextMenuProps = useFilterContextMenu({
  filterColumns: ["ccy", "exchange", "price"], // or "*"
});

<ContextMenuProvider {...filterContextMenuProps}>
  <Table dataSource={dataSource} config={config} />
</ContextMenuProvider>
```

The menu updates the FilterProvider's current filter, so a FilterPanel shows the result. A cell value is matched as
it is displayed: a scaled decimal cell showing `1.23` matches every value that displays as `1.23`, and a
timestamp cell matches at the precision of the column's filter control (see
[The FilterProvider](filter_provider.md#date-and-time-patterns)).

## FilterBar

`FilterBar` is a different model. Instead of one value per column, it holds a list of filters, each shown as a
pill. Each pill can be any filter: the `FilterEditor` builds clauses with any operator, including `in`, and joins
them with `and` or `or`. The user activates pills by clicking them. The active pills are combined with `and`
and reported through `onApplyFilter`.

```tsx
<FilterBar
  columnDescriptors={columns}
  vuuTable={table}
  onApplyFilter={(filter) => dataSource.setFilter(filter)}
  onClearFilter={() => dataSource.clearFilter()}
  onFilterStateChanged={(filterState) => save(filterState)}
  defaultFilterState={savedFilterState}
/>
```

| Prop                          | Use                                                                    |
| ----------------------------- | ---------------------------------------------------------------------- |
| `columnDescriptors`           | the columns the user can filter on. Pass a stable reference           |
| `filterState` / `defaultFilterState` | the pills and which are active: `{ filters, activeIndices }`   |
| `onFilterStateChanged`        | called when pills are added, edited, removed or (de)activated          |
| `onFilterRenamed`, `onFilterDeleted` | called when the user names or deletes a pill                    |
| `variant`                     | `custom-filters-only` (default), `quick-filters-only` or `full-filters` |
| `QuickFilterProps`            | configures quick filters                                               |

### Quick filters

Quick filters are a row of `ColumnFilter`s for columns the user picks, plus a search box that matches text in any
string column (`contains`, joined with `or`). With the `full-filters` variant, the user switches between the
pills and the quick filters, and whatever is set in both is applied together, joined with `and`.

| QuickFilterProps               | Use                                                                    |
| ------------------------------ | ---------------------------------------------------------------------- |
| `quickFilterColumns` / `defaultQuickFilterColumns` | the columns with quick filters, in order           |
| `onChangeQuickFilterColumns`   | called when the user changes the columns                               |
| `allowAddColumn`               | show the column chooser. Default `true`                                |
| `allowFind`, `showFind`        | show the search box, and which columns it searches                     |
| `quickFilterValues`, `onQuickFilterValuesChange` | control the values, to persist them                  |

## FilterTable

`FilterTable`, in `@vuu-ui/vuu-datatable`, wires a `FilterBar` to a `Table`. It provides the DataSource with a
`DataSourceProvider`, and applies the FilterBar's filter to the DataSource, passing the Table's columns as
`columnsByName` so values are formatted correctly.

```tsx
<FilterTable
  FilterBarProps={{ variant: "full-filters" }}
  TableProps={{ config, dataSource }}
/>
```
