# API reference

This page lists the components, hooks and types of `@vuu-ui/vuu-filters`. For explanations and examples, follow the links to the topic pages.

```tsx
import {
  ColumnFilter,
  FilterBar,
  FilterContainer,
  FilterContainerColumnFilter,
  FilterPanel,
  FilterProvider,
  useSavedFilters,
} from "@vuu-ui/vuu-filters";
import type {
  Filter,
  FilterContainerFilter,
  FilterContainerFilterDescriptor,
} from "@vuu-ui/vuu-filter-types";
```

Unless a table says otherwise, a component also takes the HTML attributes of its root `div` (`className`, `style`, `id` and so on).

## FilterProvider

Holds the current and saved filters of one or more filter sets, each named by a key. It doesn't filter any data. See [The FilterProvider](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterProvider.md).

| Prop                       | Type                                          | Default | Description                                                                                                     |
| -------------------------- | --------------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------- |
| `children`                 | `ReactNode`                                   |         | Required.                                                                                                       |
| `savedFilters`             | [`SavedFilterRecord`](#savedfilterrecord)     |         | The initial filter sets. Read again only when the reference changes, so pass a stable value.                    |
| `onFiltersSaved`           | `(savedFilters: SavedFilterRecord) => void`   |         | Called with every filter set when a filter is saved, renamed or deleted. See [Persisting Filters](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterPersistence.md#with-a-filterprovider). |
| `filterNameMaxLength`      | `number`                                      | `25`    | The longest name a user can give a saved filter.                                                                |
| `columnFilterPatterns`     | `Record<string, DateTimePattern>`             |         | Date/time patterns for column filters, by column name. See [Date and time patterns](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterProvider.md#date-and-time-patterns). |
| `columnTypeFilterPatterns` | `Partial<Record<VuuColumnDataType, DateTimePattern>>` |  | Date/time patterns for column filters, by `serverDataType`, for columns with no entry in `columnFilterPatterns`. |

The provider takes no HTML attributes: it renders no element.

## Column filters

### ColumnFilter

One control that filters one column. It reports what the user commits, and doesn't apply a filter itself. See [Column Filters](https://finos.github.io/vuu/ui-docs/Docs/Filtering/ColumnFilters.md).

| Prop                        | Type                                                   | Default  | Description                                                                                                       |
| --------------------------- | ------------------------------------------------------ | -------- | ----------------------------------------------------------------------------------------------------------------- |
| `column`                    | `ColumnDescriptor`                                     |          | Required. The column to filter. Its `serverDataType` and `type` decide the control.                              |
| `onCommit`                  | [`ColumnFilterCommitHandler`](#handlers)               |          | Required. Called when the user presses Enter, moves to another field or picks from a list.                       |
| `value`, `defaultValue`     | [`ColumnFilterValue`](#columnfiltervalue)              |          | The value, controlled or not. A pair for the `between` operators.                                                 |
| `variant`                   | `"search" \| "pick" \| "toggle"`                       |          | `"search"` suggests values as the user types, `"pick"` lists them at once, `"toggle"` shows buttons.              |
| `table`                     | `TableSchemaTable`                                     |          | The table to ask for suggestions.                                                                                 |
| `values`                    | `ToggleFilterValue[]`                                  |          | The only values to offer. Needed for a toggle on a `char` column; `true` and `false` on a `boolean` column by default. |
| `labels`                    | `string[]`                                             | `values` | With `"toggle"`, the button labels, one for each value.                                                           |
| `appearance`                | `ButtonAppearance`                                     |          | With `"toggle"`, the Salt button appearance. `"transparent"` is ignored.                                         |
| `operator`, `defaultOperator` | `ColumnFilterOp`                                     | `"="`    | The operator, controlled or not.                                                                                  |
| `showOperatorPicker`        | `boolean`                                              | `false`  | Shows a list of operators before the value. See [Operators](https://finos.github.io/vuu/ui-docs/Docs/Filtering/ColumnFilters.md#operators).                    |
| `operators`                 | `readonly SelectableColumnFilterOp[]`                  | by type  | The operators the picker offers, in order, in place of the ones for the column's type. `"in"` isn't supported.    |
| `onOperatorChange`          | `(event: SyntheticEvent, operator: ColumnFilterOp) => void` |     | Called when the user picks an operator, before the value is committed with it.                                    |
| `onColumnFilterChange`      | `ColumnFilterChangeHandler`                            |          | Called as the value changes, before it is committed.                                                              |
| `onColumnRangeFilterChange` | `ColumnFilterChangeHandler`                            |          | The same, for the second control of a range.                                                                      |
| `pattern`                   | `DateTimePattern`                                      |          | For a date or time column, the format of the control. See [Filtering dates and times](https://finos.github.io/vuu/ui-docs/Docs/DateTime/Filtering.md). |
| `extendedFilterOptions`     | `ExtendedFilterOptions`                                |          | Options for filters on temporal and scaled decimal columns.                                                       |
| `TypeaheadProps`, `InputProps` |                                                     |          | Passed to the typeahead and input controls.                                                                       |

`ColumnFilter` takes the props of a Salt `SegmentedButtonGroup`, not of a `div`.

### ToggleFilter

A column filter shown as toggle buttons, with an **All** button first. `ColumnFilter` with `variant="toggle"` renders one. See [Toggle buttons](https://finos.github.io/vuu/ui-docs/Docs/Filtering/ColumnFilters.md#toggle-buttons).

| Prop                    | Type                                         | Default  | Description                                                                                         |
| ----------------------- | -------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------- |
| `column`                | `string`                                     |          | Required. The column name.                                                                          |
| `values`                | `ToggleFilterValue[]`                        |          | Required. One button for each value. A boolean value is passed back to `onCommit` as a boolean.     |
| `onCommit`              | `CommitHandler<HTMLElement>`                 |          | Required. Called when the user presses a button.                                                    |
| `value`, `defaultValue` | `ToggleFilterValue`                          |          | The pressed button, controlled or not.                                                              |
| `labels`                | `string[]`                                   | `values` | The button labels, one for each value.                                                              |
| `table`                 | `TableSchemaTable`                           |          | With a data source, values with no matching rows are marked, with a tooltip saying so.              |
| `disableTypeahead`      | `boolean`                                    | `false`  | Treat every value as available. Always on for a column that isn't a string column.                 |

`ToggleFilter` takes the props of a Salt `ToggleButtonGroup`.

### InlineFilter

A row with a filter for each column, to pass to a Table as a `customHeader`. See [Filters under the column headers](https://finos.github.io/vuu/ui-docs/Docs/Filtering/ColumnFilters.md#filters-under-the-column-headers).

| Prop              | Type                                        | Description                                         |
| ----------------- | ------------------------------------------- | --------------------------------------------------- |
| `table`           | `TableSchemaTable`                          | Required. The table to ask for suggestions.         |
| `onFilterApplied` | [`FilterAppliedHandler`](#handlers)         | Called with the filter of all the columns together. |
| `onFilterCleared` | `() => void`                                | Called when the last value is cleared.              |

The Table passes the column layout to it: you don't need to.

## Filter panels

### FilterContainer

Joins the column filters inside it into one filter, and reports it. It doesn't need a `FilterProvider`, and doesn't filter any data. See [Joining column filters](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterPanels.md#joining-column-filters).

| Prop                | Type                                                      | Default    | Description                                                                         |
| ------------------- | --------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------- |
| `children`          | `ReactNode`                                               |            | Required. `FilterContainerColumnFilter`s, and anything else.                        |
| `filterProviderKey` | `string`                                                  | `"GLOBAL"` | With a `FilterProvider`, the filter set its column filters belong to.              |
| `filter`            | [`FilterContainerFilter`](#filtercontainerfilter)         |            | The filter its column filters start from.                                           |
| `onFilterApplied`   | `FilterAppliedHandler<FilterContainerFilter>`             |            | Called with the joined filter when the user commits a value.                        |
| `onFilterCleared`   | `() => void`                                              |            | Called when the last value is cleared.                                              |

### FilterContainerColumnFilter

A `ColumnFilter` for use inside a `FilterContainer`, which supplies its value and commit handler. It takes the props of [`ColumnFilter`](#columnfilter) except `value` and `onCommit`, and:

| Prop           | Type                                      | Description                                                                                      |
| -------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `defaultValue` | `ColumnFilterValue`                       | The value until the container has one for this column.                                           |
| `pattern`      | `DateTimePattern`                         | As for `ColumnFilter`. By default, the pattern the `FilterProvider` has for this column.        |

### FilterPanel

A `FilterContainer` that shows and changes the current filter of a `FilterProvider`, with **Clear** and **Save** buttons. See [Clear and Save](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterPanels.md#clear-and-save).

| Prop                                                         | Type                                | Description                                       |
| ------------------------------------------------------------ | ----------------------------------- | ------------------------------------------------- |
| `filter`, `filterProviderKey`, `onFilterApplied`, `onFilterCleared` |                              | As for [`FilterContainer`](#filtercontainer).     |
| `permissions`                                                | `{ allowSaveFilter: boolean }`      | `allowSaveFilter: false` hides the Save button.   |

### TabbedFilterContainer

A filter panel on one tab and the saved filters on another. See [With saved filters on a tab](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterPanels.md#with-saved-filters-on-a-tab).

| Prop                                                         | Type                                    | Default    | Description                                                              |
| ------------------------------------------------------------ | --------------------------------------- | ---------- | ------------------------------------------------------------------------ |
| `children`                                                   | `ReactNode`                             |            | Required. The column filters.                                            |
| `filter`, `filterProviderKey`, `onFilterApplied`, `onFilterCleared` |                                  |            | As for [`FilterContainer`](#filtercontainer).                            |
| `filterTabLabel`                                             | `string`                                | `"Ad hoc"` | The label of the filter tab.                                             |
| `savedFilterLabel`                                           | `string`                                | `"Saved"`  | The label of the saved filters tab.                                      |
| `SavedFilterPanelProps`                                      | `{ availableColumns, filterPillPermissions }` |      | Passed to the [`SavedFilterPanel`](#savedfilterpanel) on the second tab. |

### FilterToggleButton

A button that shows how many columns are filtered, with a popup listing the filter, where the user can remove one condition or all of them. It only calls `onToggle`: you show and hide the panel. See [Showing the panel on demand](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterPanels.md#showing-the-panel-on-demand).

| Prop                | Type                            | Default    | Description                                        |
| ------------------- | ------------------------------- | ---------- | -------------------------------------------------- |
| `columns`           | `readonly ColumnDescriptor[]`   |            | Required. For the labels and formats of the filter. |
| `onToggle`          | `() => void`                    |            | Required. Called when the button is pressed.       |
| `filterProviderKey` | `string`                        | `"GLOBAL"` | The filter set whose current filter it shows.      |

It takes no HTML attributes.

### FilterDisplay

A list of the clauses of a filter, one per column.

| Prop                   | Type                                     | Default | Description                                                     |
| ---------------------- | ---------------------------------------- | ------- | --------------------------------------------------------------- |
| `filter`               | `FilterContainerFilter \| undefined`     |         | Required. The filter to show.                                   |
| `columns`              | `readonly ColumnDescriptor[]`            |         | For column labels and value formats.                            |
| `allowDelete`          | `boolean`                                | `false` | Shows a delete button on each clause.                           |
| `onDeleteFilterClause` | `(columnName: string) => void`           |         | Called when the user deletes a clause.                          |

## Saved filters

### SavedFilterPanel

The saved filters of a filter set, as pills. Clicking one makes it the current filter. See [Saved Filters](https://finos.github.io/vuu/ui-docs/Docs/Filtering/SavedFilters.md).

| Prop                    | Type                                       | Default    | Description                                                                 |
| ----------------------- | ------------------------------------------ | ---------- | --------------------------------------------------------------------------- |
| `filterProviderKey`     | `string`                                   | `"GLOBAL"` | The filter set.                                                             |
| `availableColumns`      | `ColumnDescriptor[]`                       |            | For column labels and value formats, in tooltips.                           |
| `filterPillPermissions` | [`FilterPermissions`](#filterpermissions)  |            | Which items each pill's menu has. Only `allowRename` and `allowRemove` apply here. |

### useSavedFilters

```ts
const {
  currentFilter,
  savedFilters,
  setCurrentFilter,
  clearCurrentFilter,
  saveFilter,
  onFilterMenuAction,
  filterNameMaxLength,
} = useSavedFilters(filterProviderKey, { availableColumns });
```

Both arguments are optional. The key defaults to `"GLOBAL"`.

| Returns               | Type                                                         | Description                                                                          |
| --------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `currentFilter`       | [`FilterContainerFilterDescriptor`](#filtercontainerfilterdescriptor) | The current filter. Its `filter` is `null` when there is none.             |
| `savedFilters`        | `FilterContainerFilterDescriptor[] \| undefined`             | The named filters in the set.                                                        |
| `setCurrentFilter`    | `(filter: string \| FilterContainerFilter, key?: string) => void` | Makes a filter the current unsaved filter, or a saved filter current by its id. |
| `clearCurrentFilter`  | `(key?: string) => void`                                     | Clears the current filter.                                                           |
| `saveFilter`          | `(name: string) => void`                                     | Saves the current filter with this name.                                             |
| `onFilterMenuAction`  | `(filterId: string, action: FilterAction) => void`           | Renames or removes a saved filter.                                                   |
| `filterNameMaxLength` | `number \| undefined`                                        | From the `FilterProvider`.                                                           |

`setCurrentFilter` and `clearCurrentFilter` take an optional key, to act on another filter set. See [useSavedFilters](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterProvider.md#usesavedfilters).

## Filter bar and quick filters

### FilterBar

A bar of filter pills that the user builds and edits, with optional quick filters. See [The Filter Bar](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterBar.md).

| Prop                                | Type                                                          | Default                  | Description                                                                         |
| ----------------------------------- | ------------------------------------------------------------- | ------------------------ | ----------------------------------------------------------------------------------- |
| `columnDescriptors`                 | `readonly ColumnDescriptor[]`                                 |                          | Required. The columns the user can filter. Pass a stable reference.                 |
| `onApplyFilter`                     | `(filter: Filter) => void`                                    |                          | Required. Called with the filter to apply.                                          |
| `onClearFilter`                     | `() => void`                                                  |                          | Required. Called when the filter is cleared.                                        |
| `vuuTable`                          | `VuuTable`                                                    |                          | The table to ask for suggestions.                                                   |
| `variant`                           | `"custom-filters-only" \| "quick-filters-only" \| "full-filters"` | `"custom-filters-only"` | Which kinds of filter the bar has. `"full-filters"` has a button to switch between them. |
| `filterMode`, `defaultFilterMode`   | `"custom-filter" \| "quick-filter"`                           | `"custom-filter"`        | With `"full-filters"`, which kind is shown, controlled or not.                      |
| `onChangeFilterMode`                | `(filterMode: FilterMode) => void`                            |                          | Called when the user switches.                                                      |
| `filterState`, `defaultFilterState` | `{ filters: Filter[]; activeIndices: number[] }`              |                          | The filter pills and which are active, controlled or not. See [Persisting Filters](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterPersistence.md#with-a-filterbar). |
| `onFilterStateChanged`              | `(state: FilterState) => void`                                |                          | Called when the pills or the active ones change.                                    |
| `onFilterDeleted`                   | `(filter: Filter) => void`                                    |                          | Called when the user deletes a pill.                                                |
| `onFilterRenamed`                   | `(filter: Filter, name: string) => void`                      |                          | Called when the user renames a pill.                                                |
| `QuickFilterProps`                  | Some [`QuickFilters`](#quickfilters) props                    |                          | Passed to the quick filters.                                                        |

### QuickFilters

A row of column filters for chosen columns, and a search box. See [Quick Filters](https://finos.github.io/vuu/ui-docs/Docs/Filtering/QuickFilters.md).

| Prop                                              | Type                                                    | Default | Description                                                                                     |
| ------------------------------------------------- | ------------------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------- |
| `availableColumns`                                | `readonly ColumnDescriptor[]`                           |         | Required. The columns the user can choose from.                                                 |
| `quickFilterColumns`, `defaultQuickFilterColumns` | `string[]`                                              |         | The columns with a quick filter, in order, controlled or not.                                   |
| `onChangeQuickFilterColumns`                      | `(columns: string[]) => void`                           |         | Called when the user changes the columns.                                                       |
| `quickFilterValues`                               | [`QuickFilterValues`](#quickfiltervalues)               |         | The committed values, by column. Makes the values controlled.                                   |
| `onQuickFilterValuesChange`                       | `(values: QuickFilterValues) => void`                   |         | Called with every committed value when one is committed or cleared.                             |
| `onQuickFilterChange`                             | `(filter: Filter \| undefined, count: number) => void`  |         | Called with the filter of the quick filters alone, and how many are set.                        |
| `onApplyFilter`, `onClearFilter`                  |                                                         |         | As for [`FilterBar`](#filterbar), when used on its own.                                         |
| `allowAddColumn`                                  | `boolean`                                               | `true`  | Shows the button that chooses columns.                                                          |
| `allowFind`                                       | `boolean`                                               | `true`  | Shows the search box.                                                                           |
| `showFind`                                        | `boolean \| string[]`                                   | `true`  | The columns to search: every string column, or the ones named.                                  |
| `applyHiddenValues`                               | `boolean`                                               | `false` | Keeps applying a value after its column is removed from the bar.                                |
| `vuuTable`                                        | `VuuTable`                                              |         | The table to ask for suggestions.                                                               |

## Filtering from a cell

### useFilterContextMenu

Adds filter actions to the context menu of a Table's cells. Spread the result onto a `ContextMenuProvider`. See [Filtering from a Cell](https://finos.github.io/vuu/ui-docs/Docs/Filtering/ContextMenu.md).

```tsx
const filterMenuProps = useFilterContextMenu({ filterColumns: ["currency"] });

<ContextMenuProvider {...filterMenuProps}>
  <Table config={config} dataSource={dataSource} />
</ContextMenuProvider>;
```

| Option              | Type                              | Default    | Description                                                                                    |
| ------------------- | --------------------------------- | ---------- | ---------------------------------------------------------------------------------------------- |
| `filterColumns`     | `string[] \| "*"`                 |            | Required. The columns whose cells get filter actions, or `"*"` for all.                        |
| `filterProviderKey` | `string`                          | `"GLOBAL"` | The filter set to change.                                                                      |
| `filterPatterns`    | `Record<string, DateTimePattern>` |            | For temporal columns, the precision a cell value is matched at, by column name. By default, the pattern of the column's `FilterContainerColumnFilter`, if there is one, otherwise the Table column's. |

It returns `{ menuBuilder, menuActionHandler }`.

## Types

### FilterContainerFilter

The filter a `FilterContainer` builds: one clause, or clauses joined by `and`.

```ts
type FilterContainerFilter =
  | SingleValueFilterClause
  | MultiClauseFilter<
      "and",
      | SingleValueFilterClause
      | MultiClauseFilter<"and", SingleValueFilterClause>
    >;
```

It is a [`Filter`](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterType.md), so it can be applied to a data source as it is.

### FilterContainerFilterDescriptor

An entry in a filter set. See [Filter descriptors](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterProvider.md#filter-descriptors).

| Field    | Type                             | Description                                                                         |
| -------- | -------------------------------- | ----------------------------------------------------------------------------------- |
| `id`     | `string`                         | A generated id for a saved filter, or `UNSAVED_FILTER`, `NULL_FILTER` or `EMPTY_FILTER`. |
| `active` | `boolean`                        | `true` for the current filter. At most one in a set.                               |
| `filter` | `FilterContainerFilter \| null`  | The filter. A saved filter's name is in `filter.name`.                             |

### SavedFilterRecord

`Record<string, FilterContainerFilterDescriptor[]>`: every filter set, by key. It is plain JSON, to store as it is.

### FilterPermissions

Which items the menu of a filter pill has.

| Field         | Type      | Default | Description                                  |
| ------------- | --------- | ------- | -------------------------------------------- |
| `allowClose`  | `boolean` | `true`  | Close the filter without deleting it.        |
| `allowEdit`   | `boolean` | `true`  | Edit the filter.                             |
| `allowRename` | `boolean` | `true`  | Rename the filter.                           |
| `allowRemove` | `boolean` | `true`  | Delete the filter.                           |

### ColumnFilterValue

`string | number | [string, string]`. A pair for the `between` operators. A value the user types is text, even for a number column.

### QuickFilterValues

`Record<string, { op: ColumnFilterOp; value: ColumnFilterValue }>`: the committed quick filter values, by column name.

### Handlers

| Type                        | Signature                                                                                                       |
| --------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `ColumnFilterCommitHandler` | `(column: ColumnDescriptor, op: ColumnFilterOp, value: ColumnFilterValue, extendedFilterOptions?: ExtendedFilterOptions) => void` |
| `ColumnFilterChangeHandler` | `(value: ColumnFilterValue, column: ColumnDescriptor, op: ColumnFilterOp) => void`                             |
| `FilterAppliedHandler`      | `(filter: Filter) => void`                                                                                      |
| `FilterClickHandler`        | `(filterId: string) => void`                                                                                    |

### Constants

| Name             | Value              | Description                                          |
| ---------------- | ------------------ | ---------------------------------------------------- |
| `NULL_FILTER`    | `"null-filter"`    | The id of the null filter: the filter was cleared.  |

`UNSAVED_FILTER` and `EMPTY_FILTER` are described in [Filter descriptors](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterProvider.md#filter-descriptors) but aren't exported.

## Other exports

The package also exports the parts the components above are built from, such as `FilterEditor`, `FilterPill`, `FilterClause`, `OperatorPicker` and `ExpandoCombobox`, and functions for working with filters, such as `addFilter`, `removeFilter` and `filterEquals`. Most applications don't need them, and they aren't described here.
