# Saved Filters

A saved filter is a filter with a name, held by the [FilterProvider](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterProvider.md). Users save one from a [filter panel](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterPanels.md#clear-and-save). You can also start with some of your own.

## A list of saved filters

`SavedFilterPanel` shows a button for each saved filter. Click **Large sterling** to use it, and again to turn it off. Right-click it to rename or delete it:

```tsx
const savedFilters: Record<string, FilterContainerFilterDescriptor[]> = {
  GLOBAL: [
    {
      active: true,
      filter: { column: "currency", name: "Euro", op: "=", value: "EUR" },
      id: "euro",
    },
    {
      active: false,
      filter: {
        name: "Large sterling",
        op: "and",
        filters: [
          { column: "currency", op: "=", value: "GBP" },
          { column: "price", op: ">", value: 500 },
        ],
      },
      id: "large-sterling",
    },
  ],
};

const TableWithSavedFilters = () => {
  const dataSource = useInstruments();
  useApplyCurrentFilter(dataSource);

  return (
    <div className="docs-filter-layout">
      <SavedFilterPanel availableColumns={columns} />
      <Table
        config={config}
        dataSource={dataSource}
        height={340}
        width="100%"
      />
    </div>
  );
};

export const SavedFilters = () => (
  <FilterProvider savedFilters={savedFilters}>
    <TableWithSavedFilters />
  </FilterProvider>
);
```

One saved filter at a time can be on. Changing the filter in a panel doesn't change the saved one: the result is a new filter, which the user can save under the same name to replace it, or under another.

| Prop                    | Effect                                                                                        |
| ----------------------- | --------------------------------------------------------------------------------------------- |
| `availableColumns`      | The columns, so that the popup on each button shows labels and formatted values.              |
| `filterPillPermissions` | Which items are in the menu: `allowRename` and `allowRemove`. Both are `true` by default.     |
| `filterProviderKey`     | Which filter set to show. It's `"GLOBAL"` by default.                                         |

## Your own list

`useSavedFilters` gives you the saved filters, the current one, and the functions to change it. Use it to show them your own way, such as in a dropdown:

```tsx
const NO_FILTER = "No filter";

const SavedFilterDropdown = () => {
  const {
    clearCurrentFilter,
    currentFilter,
    savedFilters = [],
    setCurrentFilter,
  } = useSavedFilters();

  const selectFilter = (name: string) => {
    const saved = savedFilters.find(({ filter }) => filter.name === name);
    if (saved === undefined) {
      clearCurrentFilter();
    } else if (!saved.active) {
      setCurrentFilter(saved.id);
    }
  };

  return (
    <FormField style={{ width: 200 }}>
      <FormFieldLabel>Filter</FormFieldLabel>
      <Dropdown
        onSelectionChange={(_evt, [name]) => selectFilter(name)}
        selected={[currentFilter.filter?.name ?? NO_FILTER]}
      >
        <Option value={NO_FILTER} />
        {savedFilters.map(({ filter, id }) => (
          <Option key={id} value={filter.name} />
        ))}
      </Dropdown>
    </FormField>
  );
};

const TableWithDropdown = () => {
  const dataSource = useInstruments();
  useApplyCurrentFilter(dataSource);

  return (
    <>
      <SavedFilterDropdown />
      <Table config={config} dataSource={dataSource} height={300} width={640} />
    </>
  );
};

export const PickFromADropdown = () => (
  <FilterProvider savedFilters={savedFilters}>
    <TableWithDropdown />
  </FilterProvider>
);
```

`setCurrentFilter` turns a filter off if it's already on. That's why the dropdown checks `active` first.

## Keeping them between sessions

`FilterProvider` holds saved filters only while the app is open. Save them from its `onFiltersSaved`, and pass them back as `savedFilters` next time. [Persisting Filters](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterPersistence.md#with-a-filterprovider) shows how.

The filter bar keeps its named filters separately, in its own state. See [The Filter Bar](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterBar.md).
