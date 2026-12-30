# Ready-made tables

Some tables come up again and again. Vuu has components that set up a Table for you, so check here before you build your own:

| You want                                | Use             | Package                    |
| --------------------------------------- | --------------- | -------------------------- |
| A table with a filter bar above it      | `FilterTable`   | `@vuu-ui/vuu-datatable`    |
| To show a JSON document                 | `JsonTable`     | `@vuu-ui/vuu-datatable`    |
| A tree, such as a navigation menu       | `TreeTable`     | `@vuu-ui/vuu-datatable`    |
| A table that users can edit             | `EditableTableContainer` | `@vuu-ui/vuu-table-extras` |

Each one is a Table inside, so what you know about the Table still applies.

## FilterTable

`FilterTable` puts a `FilterBar` above a Table, and applies the user's filter to the data source:

```tsx
const { columns, table } = getSchema("instruments");

const config: TableConfig = {
  columns: columns.slice(0, 5),
  rowSeparators: true,
};

export const WithFilterBar = () => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(
    () =>
      new VuuDataSource({ columns: config.columns.map(toColumnName), table }),
    [VuuDataSource],
  );

  return (
    <FilterTable
      FilterBarProps={{
        QuickFilterProps: {
          defaultQuickFilterColumns: ["currency", "exchange"],
        },
        variant: "quick-filters-only",
        vuuTable: table,
      }}
      style={{ height: 360 }}
      TableProps={{ config, dataSource }}
    />
  );
};
```

- `TableProps` goes to the Table, without `height` and `width`. The Table fills the space below the filter bar.
- `FilterBarProps` goes to the filter bar. The bar uses the Table's columns unless you give it `columnDescriptors`.
- Give `FilterTable` a height with `style`, or the Table has no room to show rows. Its `className` isn't applied, so to style it, put it inside an element of your own.

For the kinds of filter bar, see [Filter components](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterComponents.md). To save the user's filters, see [Filter persistence](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterPersistence.md).

## JsonTable

`JsonTable` shows any JSON as rows that open and close. Pass the JSON as `source`. It creates the data source and the columns:

```tsx
<JsonTable height={260} source={order} width={600} />
```

It is for reading, so users can't select, sort or filter. See a [live example](https://finos.github.io/vuu/ui-docs/Docs/DataSources/LocalData.md#jsondatasource).

## TreeTable

`TreeTable` shows a tree of nodes. Pass the nodes as `source`:

```tsx
<TreeTable
  height={200}
  onSelect={(row) => row && openDesk(row.key)}
  showColumnHeaders={false}
  source={desks}
  width={300}
/>
```

- One node can be selected at a time. The arrow keys move through the tree.
- `renderNodeAdornment` adds content after a node's label, such as a count or a button.
- Memoize `source`. A new one creates a new tree, with the nodes back as they started.

See a [live example](https://finos.github.io/vuu/ui-docs/Docs/DataSources/LocalData.md#treedatasource). When your rows are data with several columns, and one column holds the parent, use [tree rows](https://finos.github.io/vuu/ui-docs/Docs/Table/Rows.md#tree-rows) in an ordinary Table.

## Editable tables

`EditableTableContainer` is a table with a complete editing interface: edit mode, adding and deleting rows, undo, and saving. It has its own guide: start with [Data editing](https://finos.github.io/vuu/ui-docs/Docs/DataEditing.md).

## Making your own

When your app has the same table on several screens, wrap it in a component of your own in the same way. Take a `dataSource`, pass the rest of the props on to the Table, and fix only what makes it yours:

```tsx
import { Table, type TableProps } from "@vuu-ui/vuu-table";

export const OrdersTable = (props: Omit<TableProps, "config">) => (
  <Table navigationStyle="row" {...props} config={ordersConfig} />
);
```

## Next steps

- Link two tables, so that one filters the other, with [visual links](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/VisualLinks.md).
- See more in the [Table examples](https://finos.github.io/vuu/ui-docs/Table.md), under **Data table**.
