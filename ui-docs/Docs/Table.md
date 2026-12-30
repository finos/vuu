# Table

`Table` is the data grid of the Vuu UI library. It shows large, fast-changing datasets, such as prices, orders or positions, and stays fast with hundreds of thousands of rows and frequent updates. It works with any Vuu `DataSource`, so the same component can show an in-memory array or a live table streamed from a Vuu server.

```tsx
export const FlashingPrices = () => {
  const { VuuDataSource } = useData();
  const config = useMemo<TableConfig>(
    () => ({ columns: priceColumns, rowSeparators: true }),
    [],
  );
  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: ["ric", "bid", "ask", "bidSize", "askSize"],
        table: { module: "SIMUL", table: "prices" },
      }),
    [VuuDataSource],
  );
  return (
    <Table config={config} dataSource={dataSource} height={300} width={520} />
  );
};
```

## Features

- **Virtualized rendering.** Only the visible rows and columns are rendered, so large datasets scroll smoothly.
- **Live data.** Rows update in place as the data source changes, and renderers can flash changed values.
- **Columns.** Fixed or fluid widths, pinned columns, multi-level headings, resizing, reordering and per-column menus.
- **Pinned rows.** A few rows, chosen by key, kept fixed above the scrolling body.
- **Formatting.** Number and date formatting, mapped values and pluggable cell renderers.
- **Selection.** Single, extended and checkbox row selection, non-selectable rows and cell block selection.
- **Sorting, filtering and grouping.** Multi-column sorting, a filter expression language, nested groups and aggregations, all done by the data source.
- **Theming.** Built on Salt design tokens, so it follows the active theme, light or dark mode and density.
- **Accessibility.** ARIA table roles and full keyboard navigation.
- **Persistence.** Configuration is a plain object, so user changes can be saved and restored.

## When to use

Use `Table` for:

- Large datasets, or data that updates in real time.
- Data from a Vuu server, or any other `DataSource`.
- Data that users need to sort, filter, group or select.

Consider another component for:

- Short, static lists of a few rows that don't need virtualization or a data source. A Salt `Table` or a plain HTML table is simpler.
- A navigation menu or other small tree. Use `TreeTable` from `@vuu-ui/vuu-datatable`. For rows of data that form a hierarchy, see [Tree rows](https://finos.github.io/vuu/ui-docs/Docs/Table/Rows.md#tree-rows).
- Choosing a value from a list. Use a Salt `Dropdown` or `ComboBox`.

## Architecture

The Table renders what the data source gives it. It doesn't sort, filter or group data itself. When a user clicks a header to sort, the Table asks the data source to sort, and the data source sends back the new rows. This is how the same Table works with in-browser data and with server data that would be too large to send to the browser.

```text
               TableConfig (columns, display settings)
                              |
                              v
  +------------+  visible rows  +-------+  onConfigChange  +----------+
  | DataSource | -------------> | Table | ---------------> | Your app |
  |            | <------------- |       |                  | (saves   |
  +------------+  range, sort,  +-------+                  |  config) |
                  filter, groupBy,                         +----------+
                  selection
```

| Package                    | Contents                                                                                     |
| -------------------------- | -------------------------------------------------------------------------------------------- |
| `@vuu-ui/vuu-table`        | `Table` and the built-in cell renderers.                                                     |
| `@vuu-ui/vuu-table-types`  | Types such as `TableConfig`, `ColumnDescriptor` and `DataRow`.                               |
| `@vuu-ui/vuu-data-local`   | `ArrayDataSource` and other in-browser data sources.                                         |
| `@vuu-ui/vuu-data-remote`  | `VuuDataSource`, for data from a Vuu server.                                                 |
| `@vuu-ui/vuu-table-extras` | More cell renderers, column and table settings panels, and the column picker.                |

## Documentation

| Page                                                          | What it covers                                                                          |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| [Getting started](https://finos.github.io/vuu/ui-docs/Docs/Table/GettingStarted.md)                     | Installing, rendering your first Table, server data and saving configuration.           |
| [Columns](https://finos.github.io/vuu/ui-docs/Docs/Table/Columns.md)                                    | Column definitions, layout, pinning, grouped headings and header menus.                 |
| [Formatting and renderers](https://finos.github.io/vuu/ui-docs/Docs/Table/Formatting.md)                | Number and date formatting, mapped values, cell renderers and search highlighting.      |
| [Selection](https://finos.github.io/vuu/ui-docs/Docs/Table/Selection.md)                                | Selection models, selection events, initial selection and cell block selection.         |
| [Sorting, filtering and grouping](https://finos.github.io/vuu/ui-docs/Docs/Table/SortingAndGrouping.md) | Sorting, filter expressions, grouping and aggregation.                                  |
| [Layout](https://finos.github.io/vuu/ui-docs/Docs/Table/Layout.md)                                      | Sizing, row height and density, empty states and custom headers.                        |
| [Anatomy](https://finos.github.io/vuu/ui-docs/Docs/Table/Anatomy.md)                                    | The DOM structure of the Table and the theme variables that style each element.         |
| [Styling](https://finos.github.io/vuu/ui-docs/Docs/Table/Styling.md)                                    | Display attributes, row and column class names, and CSS custom properties.              |
| [Accessibility](https://finos.github.io/vuu/ui-docs/Docs/Table/Accessibility.md)                        | ARIA structure, focus, keyboard interactions and labelling.                             |
| [Loading data](https://finos.github.io/vuu/ui-docs/Docs/Table/LoadingData.md)                           | Large datasets, how the Table requests rows, and scrolling from code.                   |
| [Rows](https://finos.github.io/vuu/ui-docs/Docs/Table/Rows.md)                                          | The row object, pinned rows and tree rows.                                              |
| [Cell renderers](https://finos.github.io/vuu/ui-docs/Docs/Table/CellRenderers.md)                       | Renderer options, values from several columns, row actions and performance.              |
| [Column settings](https://finos.github.io/vuu/ui-docs/Docs/Table/ColumnSettings.md)                     | Letting users choose columns: the picker, the settings panel and column sets.           |
| [Context menus](https://finos.github.io/vuu/ui-docs/Docs/Table/ContextMenus.md)                         | Adding a right-click menu to the Table.                                                 |
| [Calculated columns](https://finos.github.io/vuu/ui-docs/Docs/Table/CalculatedColumns.md)               | Letting users add columns worked out from others.                                       |
| [Footer and freezing](https://finos.github.io/vuu/ui-docs/Docs/Table/FooterAndFreezing.md)              | Row counts, a footer, and holding back new rows.                                        |
| [CSV export and upload](https://finos.github.io/vuu/ui-docs/Docs/Table/CsvExportAndUpload.md)           | Downloading rows to a file, and adding rows from one.                                   |
| [Ready-made tables](https://finos.github.io/vuu/ui-docs/Docs/Table/ReadyMadeTables.md)                  | `FilterTable`, `JsonTable`, `TreeTable` and editable tables.                            |
| [Performance](https://finos.github.io/vuu/ui-docs/Docs/Table/Performance.md)                            | What makes a table slow, and how to fix it.                                             |
| [API reference](https://finos.github.io/vuu/ui-docs/Docs/Table/ApiReference.md)                         | Every prop, configuration property and type.                                            |
