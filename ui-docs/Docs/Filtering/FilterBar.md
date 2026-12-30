# The Filter Bar

`FilterBar` is a toolbar of named filters, each shown as a pill. The user builds their own filters, and clicks a pill to switch it on or off.

Click **Over 500**. Then hold Shift and click **Euro or sterling**, to use both:

```tsx
const defaultFilterState: FilterState = {
  filters: [
    {
      column: "currency",
      name: "Euro or sterling",
      op: "in",
      values: ["EUR", "GBP"],
    },
    { column: "price", name: "Over 500", op: ">", value: 500 },
  ],
  activeIndices: [0],
};

export const FilterPills = () => {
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
        columnDescriptors={columns}
        defaultFilterState={defaultFilterState}
        onApplyFilter={applyFilter}
        onClearFilter={clearFilter}
        vuuTable={table}
      />
      <Table config={config} dataSource={dataSource} height={300} width={640} />
    </DataSourceProvider>
  );
};
```

- A click switches a pill on and the others off. Shift and click leaves the others as they are.
- The filters that are on are joined with `and`, and passed to `onApplyFilter`. When none is on, the bar calls `onClearFilter`.
- The plus button starts a new filter. Once saved it's switched on, and the bar asks for its name.
- Hover over a pill to see its filter, and to get a menu with **Rename**, **Edit** and **Delete**.
- The icon at the start shows how many conditions apply. Click it to see them, or to clear them all.
- Pills that don't fit move into a menu at the end of the bar.

Keep `columnDescriptors`, `onApplyFilter` and `onClearFilter` the same from one render to the next, with a constant or `useCallback`. If they change every time, the bar applies its filter every time.

| Prop                                         | Effect                                                                                      |
| -------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `columnDescriptors`                          | The columns the user can filter. Boolean columns aren't offered.                            |
| `vuuTable`                                   | The table to ask for suggestions.                                                           |
| `onApplyFilter`, `onClearFilter`             | Called with the filter to apply, or when there's none.                                      |
| `filterState`, `defaultFilterState`          | The filters, and which are on, controlled or not.                                           |
| `onFilterStateChanged`                       | Called when a filter is added, changed, deleted or switched on or off.                      |
| `onFilterRenamed`, `onFilterDeleted`         | Called when the user renames or deletes a filter.                                           |
| `variant`, `QuickFilterProps`                | Adds quick filters. See [Quick Filters](https://finos.github.io/vuu/ui-docs/Docs/Filtering/QuickFilters.md).                              |

The state has the filters, and the positions of those that are on:

```ts
interface FilterState {
  filters: Filter[];
  activeIndices: number[];
}
```

To keep a user's filters between sessions, save it from `onFilterStateChanged`. See [Persisting Filters](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterPersistence.md#with-a-filterbar).

## Editing a filter

The bar edits a filter with `FilterEditor`, which you can also use on its own. Click **EUR** and pick another currency, then click the tick:

```tsx
const initialFilter: Filter = {
  op: "and",
  filters: [
    { column: "currency", op: "=", value: "EUR" },
    { column: "price", op: ">", value: 500 },
  ],
};

export const EditAFilter = () => {
  const dataSource = useInstruments();
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const [editCount, setEditCount] = useState(0);

  return (
    <DataSourceProvider dataSource={dataSource}>
      <FilterEditor
        columnDescriptors={columns}
        filter={filter}
        key={editCount}
        onCancel={() => setEditCount((count) => count + 1)}
        onSave={(newFilter) => {
          setFilter(newFilter);
          setEditCount((count) => count + 1);
        }}
        vuuTable={table}
      />
      <Text aria-live="polite">{filterAsQuery(filter)}</Text>
    </DataSourceProvider>
  );
};
```

The user picks a column, an operator and a value in turn. To add a condition, they open the menu beside the tick and choose **AND** or **OR**. After that, every condition in the filter uses the same one. Click it to switch them all.

A string column also has the `in` operator, to match any of several values.

The editor keeps its changes to itself until the user saves, and then calls `onSave` with the new filter. It doesn't close itself. In the example, a new `key` starts it again with the saved filter.

It can't edit a filter that mixes `and` with `or`, such as `currency = "EUR" and (price > 500 or price < 10)`. A pill can still hold one and apply it, but has no **Edit** in its menu. To check a filter, use `isEditableFilter`.
