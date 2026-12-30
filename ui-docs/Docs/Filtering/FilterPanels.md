# Filter Panels

A filter panel is a form of [column filters](https://finos.github.io/vuu/ui-docs/Docs/Filtering/ColumnFilters.md) that make one filter together. There are three, each adding to the one before:

| Component               | Adds                                                                       | Needs a `FilterProvider` |
| ----------------------- | -------------------------------------------------------------------------- | ------------------------ |
| `FilterContainer`       | Joins its column filters into one filter                                   | No                       |
| `FilterPanel`           | **Clear** and **Save** buttons, and the provider's current filter          | Yes                      |
| `TabbedFilterContainer` | A second tab, with the user's saved filters                                | Yes                      |

## Joining column filters

Put `FilterContainerColumnFilter`s inside a `FilterContainer`. Pick a currency, then an exchange:

```tsx
const InstrumentFilters = () => (
  <>
    <FormField>
      <FormFieldLabel>Currency</FormFieldLabel>
      <FilterContainerColumnFilter
        column={currency}
        table={table}
        variant="pick"
      />
    </FormField>
    <FormField>
      <FormFieldLabel>Exchange</FormFieldLabel>
      <FilterContainerColumnFilter
        column={exchange}
        table={table}
        variant="pick"
      />
    </FormField>
    <FormField>
      <FormFieldLabel>Price</FormFieldLabel>
      <FilterContainerColumnFilter column={price} showOperatorPicker />
    </FormField>
  </>
);

export const CombineFilters = () => {
  const dataSource = useInstruments();

  return (
    <DataSourceProvider dataSource={dataSource}>
      <div className="docs-filter-layout">
        <FilterContainer
          onFilterApplied={(filter) => dataSource.setFilter?.(filter)}
          onFilterCleared={() => dataSource.clearFilter?.()}
        >
          <InstrumentFilters />
        </FilterContainer>
        <Table
          config={config}
          dataSource={dataSource}
          height={340}
          width="100%"
        />
      </div>
    </DataSourceProvider>
  );
};
```

`FilterContainerColumnFilter` takes the same props as `ColumnFilter`, but not `onCommit`: the container collects the values. Lay the filters out however you like, as long as they're inside the container.

Each column has one condition, and they're joined with `and`. When a value is committed, the container calls `onFilterApplied` with the whole filter. When the last one is cleared, it calls `onFilterCleared`.

As soon as the user edits a committed value, its condition is removed. It comes back when they commit the new value.

To show a filter you already have, pass it as `filter`.

## Clear and Save

`FilterPanel` works with the [FilterProvider](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterProvider.md). It shows the current filter, and changes it. Pick a currency, then click **Save** and give the filter a name:

```tsx
const TableWithPanel = () => {
  const dataSource = useInstruments();
  useApplyCurrentFilter(dataSource);

  return (
    <DataSourceProvider dataSource={dataSource}>
      <div className="docs-filter-layout">
        <FilterPanel>
          <InstrumentFilters />
        </FilterPanel>
        <Table
          config={config}
          dataSource={dataSource}
          height={340}
          width="100%"
        />
      </div>
    </DataSourceProvider>
  );
};

export const PanelBesideATable = () => (
  <FilterProvider>
    <TableWithPanel />
  </FilterProvider>
);
```

`InstrumentFilters` is the same as in the first example, and `useApplyCurrentFilter` is in [Choosing a Filter Component](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterComponents.md#you-apply-the-filter).

The panel follows the current filter wherever it's changed, such as from [a cell](https://finos.github.io/vuu/ui-docs/Docs/Filtering/ContextMenu.md) or a [saved filter](https://finos.github.io/vuu/ui-docs/Docs/Filtering/SavedFilters.md).

| Prop                                 | Effect                                                                                            |
| ------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `filterProviderKey`                  | Which filter set to use. It's `"GLOBAL"` by default. See [Filter sets](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterProvider.md#filter-sets-and-keys). |
| `permissions`                        | `{ allowSaveFilter: false }` hides **Save**.                                                      |
| `onFilterApplied`, `onFilterCleared` | Called as well, if you need to know about changes.                                                |

## With saved filters on a tab

`TabbedFilterContainer` puts the panel on one tab and the saved filters on another. Pick a currency, save the filter, then open the **Saved** tab:

```tsx
const savedFilterPanelProps = { availableColumns: columns };

const TableWithTabbedPanel = () => {
  const dataSource = useInstruments();
  useApplyCurrentFilter(dataSource);

  return (
    <DataSourceProvider dataSource={dataSource}>
      <div className="docs-filter-layout">
        <TabbedFilterContainer
          SavedFilterPanelProps={savedFilterPanelProps}
          style={{ height: 340 }}
        >
          <InstrumentFilters />
        </TabbedFilterContainer>
        <Table
          config={config}
          dataSource={dataSource}
          height={340}
          width="100%"
        />
      </div>
    </DataSourceProvider>
  );
};

export const PanelWithSavedFilters = () => (
  <FilterProvider>
    <TableWithTabbedPanel />
  </FilterProvider>
);
```

It takes the props of `FilterPanel` except `permissions`, with the column filters as its children. Set the labels of the tabs with `filterTabLabel` and `savedFilterLabel`. `SavedFilterPanelProps` is for the second tab: [Saved Filters](https://finos.github.io/vuu/ui-docs/Docs/Filtering/SavedFilters.md) explains why two of the permissions are off here.

Give it a height. The tabs and buttons stay put, and the filters scroll between them.

## Showing the panel on demand

`FilterToggleButton` is a button that shows how many columns are filtered, so the user can tell even when the panel is closed. Click it, pick a currency, then hover over it:

```tsx
const TableWithHiddenPanel = () => {
  const dataSource = useInstruments();
  const [open, setOpen] = useState(false);
  useApplyCurrentFilter(dataSource);

  return (
    <DataSourceProvider dataSource={dataSource}>
      <div className="docs-filter-toolbar">
        <FilterToggleButton
          columns={columns}
          onToggle={() => setOpen((isOpen) => !isOpen)}
        />
      </div>
      <div className={open ? "docs-filter-layout" : undefined}>
        {open ? (
          <FilterPanel>
            <InstrumentFilters />
          </FilterPanel>
        ) : null}
        <Table
          config={config}
          dataSource={dataSource}
          height={300}
          width="100%"
        />
      </div>
    </DataSourceProvider>
  );
};

export const PanelBehindAButton = () => (
  <FilterProvider>
    <TableWithHiddenPanel />
  </FilterProvider>
);
```

The button only calls `onToggle`: you show and hide the panel. Pass the `columns` so that its popup shows labels and formatted values. From the popup, the user can remove one condition or all of them.

The list in the popup is `FilterDisplay`, which you can use on its own:

```tsx
<FilterDisplay columns={columns} filter={currentFilter.filter ?? undefined} />
```

It shows the column, the operator and the value, so `price > 500` appears as "Price > 500". The operator is left out when it's `=`.
