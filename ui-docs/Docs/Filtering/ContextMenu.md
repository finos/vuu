# Filtering from a Cell

Often the value a user wants to filter by is already on the screen. `useFilterContextMenu` adds filter actions to the menu of a table cell.

Right-click a currency and set the filter. Then right-click an exchange, and add it:

```tsx
const TableWithFilterMenu = () => {
  const dataSource = useInstruments();
  const { currentFilter } = useSavedFilters();
  useApplyCurrentFilter(dataSource);

  const filterMenuProps = useFilterContextMenu({
    filterColumns: ["currency", "exchange", "price"],
  });

  return (
    <>
      <Text aria-live="polite">
        {currentFilter.filter
          ? filterAsQuery(currentFilter.filter)
          : "Right-click a currency, exchange or price"}
      </Text>
      <ContextMenuProvider {...filterMenuProps}>
        <Table
          config={config}
          dataSource={dataSource}
          height={320}
          width={640}
        />
      </ContextMenuProvider>
    </>
  );
};

export const FilterFromACell = () => (
  <FilterProvider>
    <TableWithFilterMenu />
  </FilterProvider>
);
```

The hook changes the current filter of the [FilterProvider](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterProvider.md), so a [filter panel](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterPanels.md) on the same page shows the result. It doesn't filter the table: here, `useApplyCurrentFilter` does that. The code for it is in [Choosing a Filter Component](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterComponents.md#you-apply-the-filter).

The menu depends on the cell and the current filter:

| Current filter                        | Actions                                                                       |
| ------------------------------------- | ----------------------------------------------------------------------------- |
| None                                  | Set a filter from this cell                                                   |
| On other columns                      | Set a filter from this cell, add this cell to the filter, or clear the filter |
| On this column and others             | Remove this column, set a filter from this cell, or clear the filter          |
| On this column only                   | Clear the filter                                                              |

Setting a filter replaces the one that's there. Adding to it keeps the other columns.

| Option              | Effect                                                                                       |
| ------------------- | -------------------------------------------------------------------------------------------- |
| `filterColumns`     | The names of the columns the user can filter from, or `"*"` for all of them. Other columns only offer to clear the filter. |
| `filterProviderKey` | Which filter set to change. It's `"GLOBAL"` by default.                                      |
| `filterPatterns`    | For date and time columns, how precisely to match, by column name.                           |

## What matches

A cell matches as the user sees it. If a decimal cell shows `1.23`, the filter finds every value shown as `1.23`, even if the exact values differ. A time matches to the precision of its column filter if there is one, or else of the table. See [Date and time patterns](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterProvider.md#date-and-time-patterns).

## With other menu items

The hook returns a `menuBuilder` and a `menuActionHandler`, as any other [context menu](https://finos.github.io/vuu/ui-docs/Docs/Table/ContextMenus.md) does. Put your own `ContextMenuProvider` around this one, and the user gets both sets of items.
