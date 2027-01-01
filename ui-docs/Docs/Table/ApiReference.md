# API reference

This page lists the props of `Table` and the types used to configure it. For explanations and examples, follow the links to the topic pages.

```tsx
import { Table, type TableProps } from "@vuu-ui/vuu-table";
import type {
  ColumnDescriptor,
  DataRow,
  TableConfig,
} from "@vuu-ui/vuu-table-types";
import { ArrayDataSource } from "@vuu-ui/vuu-data-local";
```

## Table props

### Required

| Prop         | Type          | Description                                                                                          |
| ------------ | ------------- | ---------------------------------------------------------------------------------------------------- |
| `config`     | `TableConfig` | Columns and display settings. See [TableConfig](#tableconfig).                                       |
| `dataSource` | `DataSource`  | Supplies the rows. Any Vuu `DataSource`, for example `ArrayDataSource` or a remote `VuuDataSource`. |

### Size and layout

See [Layout](https://finos.github.io/vuu/ui-docs/Docs/Table/Layout.md).

| Prop                  | Type                 | Default        | Description                                                                                                                       |
| --------------------- | -------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `height`              | `number \| string`   | fill parent    | Height of the Table. Without it, the Table fills its parent's height.                                                             |
| `width`               | `number \| string`   | fill parent    | Width of the Table. Without it, the Table fills its parent's width.                                                               |
| `viewportRowLimit`    | `number`             |                | Sets the height to show exactly this many rows.                                                                                   |
| `maxViewportRowLimit` | `number`             |                | Like `viewportRowLimit`, but the Table shrinks when there are fewer rows.                                                         |
| `rowHeight`           | `number`             | from CSS       | Height of data rows in pixels. Overrides the theme and density.                                                                   |
| `colHeaderRowHeight`  | `number`             | from CSS       | Height of each header row in pixels.                                                                                              |
| `renderBufferSize`    | `number`             | `0`            | Number of extra rows to render above and below the viewport. The Table always uses at least 5. See [Loading data](https://finos.github.io/vuu/ui-docs/Docs/Table/LoadingData.md#how-the-range-works). |
| `followNewRows`       | `boolean`            | `false`        | Opens the Table at its last row and, while it is scrolled to the end, keeps the last row in view as rows are added. See [Following new rows](https://finos.github.io/vuu/ui-docs/Docs/Table/LoadingData.md#following-new-rows). |
| `showColumnHeaders`   | `boolean`            | `true`         | Set to `false` to hide the column headers.                                                                                        |
| `customHeader`        | `CustomHeader \| CustomHeader[]` |  | Components or elements rendered below the column headers. Components receive [`BaseRowProps`](#baserowprops).                    |
| `EmptyDisplay`        | `ComponentType`      |                | Rendered in place of rows when the data source has no rows.                                                                       |
| `BusyDisplay`         | `ComponentType`      | Salt `Spinner` | Shown while the data source is busy, below the column headers. See [Busy state](https://finos.github.io/vuu/ui-docs/Docs/Table/Layout.md#busy-state).                     |
| `showColumnHeadersWhenEmpty`| `boolean`            | `false`        | Keep the column headers visible when `EmptyDisplay` is shown, with `EmptyDisplay` below them.                                     |
| `pinnedRows`          | [`TablePinnedRows`](#tablepinnedrows) |  | Rows, identified by key, kept fixed above the scrolling body. See [Pinned rows](https://finos.github.io/vuu/ui-docs/Docs/Table/Rows.md#pinned-rows).                 |
| `onPinnedRowCountChange` | `(count: number) => void` |          | Called when the number of pinned rows changes.                                                                                    |
| `className`, `style`, `id` |                 |                | Applied to the outer container.                                                                                                   |

Don't set `height`, `rowHeight` and `viewportRowLimit` together.

### Columns and headers

See [Columns](https://finos.github.io/vuu/ui-docs/Docs/Table/Columns.md).

| Prop                    | Type                    | Default | Description                                                                                                     |
| ----------------------- | ----------------------- | ------- | --------------------------------------------------------------------------------------------------------------- |
| `allowColumnAutoSize`   | `boolean`               | `false` | Adds **Auto-size column** and **Auto-size all columns** to the menu of every column that can be resized, and auto-sizes a column when its resize handle is double-clicked. See [Resizing and reordering](https://finos.github.io/vuu/ui-docs/Docs/Table/Columns.md#resizing-and-reordering). |
| `allowDragColumnHeader` | `boolean`               | `true`  | Lets users drag column headers to reorder columns.                                                              |
| `showColumnHeaderMenus` | `boolean \| ColumnMenuPermissions` | `true` | Shows a menu button on every column header. Pass [`ColumnMenuPermissions`](#columnmenupermissions) to choose which items it offers. |
| `HeaderCell`            | `FC<HeaderCellProps>`   |         | Replaces the default header cell. Your component is then responsible for sorting, resizing and so on.           |
| `onConfigChange`        | `TableConfigChangeHandler` |      | Called when the user changes the configuration, for example by resizing, moving or hiding a column. See [Handlers](#handlers). |

### Selection

See [Selection](https://finos.github.io/vuu/ui-docs/Docs/Table/Selection.md).

| Prop                      | Type                                | Default      | Description                                                                                                   |
| ------------------------- | ----------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------- |
| `selectionModel`          | `TableSelectionModel`               | `"extended"` | `"none"`, `"single"`, `"single-no-deselect"`, `"extended"`, `"checkbox"` or `"checkbox-disabled"`.            |
| `allowSelectAll`          | `boolean`                           |              | With `"checkbox"`, shows a select-all checkbox in the header.                                                 |
| `allowSelectCheckboxRow`  | `boolean`                           |              | With `"checkbox"`, clicking anywhere on the row toggles it, not just the checkbox.                            |
| `isRowSelectable`         | `(dataRow: DataRow) => boolean`     |              | Rows for which this returns `false` can't be selected.                                                        |
| `autoSelectFirstRow`      | `true`                              |              | Selects the first row when the Table loads.                                                                   |
| `autoSelectRowKey`        | `string`                            |              | Selects the row with this key when the Table loads.                                                           |
| `revealSelected`          | `boolean`                           |              | With grouped or tree data, expands the groups that contain the rows selected when the Table loads, and scrolls the first of them into view. |
| `rowSelectionBorder`      | `boolean`                           |              | Draws a border around each block of adjacent selected rows.                                                   |
| `allowCellBlockEditing`   | `boolean`                           | `false`      | In a table being edited, lets users type a value and set it on every editable cell of a selected block, or of any cells selected with **Ctrl**+click (**⌘**+click). Turns on `allowCellBlockSelection`. |
| `allowCellBlockSelection` | `boolean`                           |              | Lets users select a rectangular block of cells with the mouse or **Shift+Arrow** keys.                        |
| `onSelect`                | `TableRowSelectHandler`             |              | Called when the user selects a row, or with `null` when they deselect it.                                     |
| `onSelectionChange`       | `SelectionChangeHandler`            |              | Called with the select request sent to the data source.                                                       |
| `onSelectCellBlock`       | `(cellBlocks: TableCellBlock[]) => void` |         | Called when the user finishes selecting a block of cells, or adds or removes cells. The array is empty when the last cell is removed. |

### Navigation and focus

See [Accessibility](https://finos.github.io/vuu/ui-docs/Docs/Table/Accessibility.md).

| Prop               | Type                                    | Default  | Description                                                                         |
| ------------------ | --------------------------------------- | -------- | ----------------------------------------------------------------------------------- |
| `navigationStyle`  | `"cell" \| "row" \| "tree" \| "none"`   | `"cell"` | What the arrow keys move between.                                                   |
| `disableFocus`     | `boolean`                               | `false`  | Removes the Table from the tab order.                                               |
| `highlightedIndex` | `number`                                |          | Controls which row is highlighted. The value is an `aria-rowindex`.                 |
| `onHighlight`      | `(idx: number) => void`                 |          | Called when the highlighted row changes.                                            |
| `onRowClick`       | `TableRowClickHandler`                  |          | Called when the user clicks a row, or presses **Enter** or **Space** on it.         |

### Grouping, search and actions

| Prop                | Type                                | Default          | Description                                                                                                                              |
| ------------------- | ----------------------------------- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `groupToggleTarget` | `"group-column" \| "toggle-icon"`   | `"group-column"` | Where the user must click to expand or collapse a group. See [Grouping](https://finos.github.io/vuu/ui-docs/Docs/Table/SortingAndGrouping.md#grouping).                         |
| `searchPattern`     | `string`                            |                  | Highlights matching text in every cell. See [Highlighting search matches](https://finos.github.io/vuu/ui-docs/Docs/Table/Formatting.md#highlighting-search-matches).              |
| `rowActionHandlers` | `Record<string, RowActionHandler>`  |                  | Handlers that custom cell renderers can call through the table context, for example for a delete button in a row. See [Row actions](https://finos.github.io/vuu/ui-docs/Docs/Table/CellRenderers.md#row-actions). |
| `Row`               | `FC<RowProps>`                      |                  | Replaces the default row component.                                                                                                      |

### Drag and drop

Rows can be dragged from one table and dropped on another. Put both tables inside a `DragDropProvider` (from `@vuu-ui/vuu-utils/react`) and give each an `id`. To drop rows on something other than a table, use the `useTableRowDrop` hook from `@vuu-ui/vuu-table`.

| Prop            | Type                                         | Description                                                                                                          |
| --------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `allowDragDrop` | `"drag-copy" \| "drop-only"`                 | `drag-copy`: rows can be dragged out of this table, which is unchanged. `drop-only`: rows can be dropped on this table. |
| `onDrop`        | `(drop: { row; sourceTableId }) => void`     | With `drop-only`, called with the dropped row and the id of the table it came from.                                  |

### Experimental

These props exist but don't work reliably yet. Avoid them in production code.

| Prop                     | Type                       | Status                                                                                                          |
| ------------------------ | -------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `showPaginationControls` | `boolean`                  | Shows page controls instead of scroll bars. With `ArrayDataSource` the page controls change but the rows don't. |
| `scrollingApiRef`        | `Ref<ScrollingAPI>`        | `scrollToIndex` scrolls to a row by position. `scrollToKey` is not implemented. See [Scrolling from code](https://finos.github.io/vuu/ui-docs/Docs/Table/LoadingData.md#scrolling-from-code). |
| `allowColumnResizing`    | `boolean`                  | Declared but not used. Use `resizeable: false` on individual columns instead.                                   |
| `allowColumnRemoval`     | `boolean`                  | Declared but not used.                                                                                          |

## TableConfig

`TableConfig` is a plain, serializable object. Save it, for example from `onConfigChange`, to restore the user's layout later.

| Property                 | Type                                 | Default      | Description                                                                                                                     |
| ------------------------ | ------------------------------------ | ------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| `columns`                | `ColumnDescriptor[]`                 | required     | The columns to show, in order. See [ColumnDescriptor](#columndescriptor).                                                       |
| `columnLayout`           | `"static" \| "fit" \| "manual"`      | `"static"`   | How column widths respond to the Table width. See [Column layout](https://finos.github.io/vuu/ui-docs/Docs/Table/Columns.md#column-layout-static-and-fit).               |
| `columnDefaultWidth`     | `number`                             | `100`        | Width of columns that don't set `width`.                                                                                        |
| `columnFormatHeader`     | `"capitalize" \| "uppercase"`        |              | Transforms every column label.                                                                                                  |
| `zebraStripes`           | `boolean`                            | `false`      | Gives alternate rows a different background.                                                                                    |
| `rowSeparators`          | `boolean`                            | `false`      | Draws lines between rows.                                                                                                       |
| `columnSeparators`       | `boolean`                            | `false`      | Draws lines between columns.                                                                                                    |
| `rowClassNameGenerators` | `string[]`                           |              | IDs of registered functions that return class names for each row. See [Row class names](https://finos.github.io/vuu/ui-docs/Docs/Table/Styling.md#row-class-names).      |
| `checkboxColumnWidth`    | `number`                             | `25`         | Width of the checkbox column used by `selectionModel="checkbox"`.                                                               |
| `selectionBookendWidth`  | `number`                             | `4`          | Width of the colored bar at the left edge of selected rows.                                                                     |

## ColumnDescriptor

### Identity and layout

| Property   | Type                     | Default             | Description                                                                                             |
| ---------- | ------------------------ | ------------------- | ------------------------------------------------------------------------------------------------------- |
| `name`     | `string`                 | required            | The data source column to show.                                                                         |
| `label`    | `string`                 | `name`              | Text shown in the column header.                                                                        |
| `width`    | `number`                 | `columnDefaultWidth` | Width in pixels.                                                                                       |
| `minWidth` | `number`                 | `50`                | Minimum width when `columnLayout` is `"fit"`.                                                           |
| `maxWidth` | `number`                 | `250`               | Maximum width when `columnLayout` is `"fit"`.                                                           |
| `flex`     | `number`                 |                     | With `columnLayout="fit"`, this column absorbs extra width first, in proportion to its `flex` value.   |
| `align`    | `"left" \| "right"`      | by type             | Text alignment. Numeric columns are right aligned by default.                                           |
| `hidden`   | `boolean`                | `false`             | Hides the column but keeps it in the configuration.                                                     |
| `pin`      | `"left" \| "right" \| false` |                 | Keeps the column visible at the left or right edge when the Table scrolls horizontally.                 |
| `heading`  | `string[]`               |                     | Extra header rows above the label. Adjacent columns with the same heading share one header cell.        |
| `className`| `string`                 |                     | Class name added to the column header and every cell in the column.                                     |
| `source`   | `"server" \| "client"`   | `"server"`          | `"client"` columns don't exist in the data source. Use them with a custom renderer, for example for buttons. |

### Data type and rendering

See [Formatting and renderers](https://finos.github.io/vuu/ui-docs/Docs/Table/Formatting.md).

| Property         | Type                                  | Description                                                                                                                                       |
| ---------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `serverDataType` | `VuuColumnDataType`                   | The type of the data: `"string"`, `"char"`, `"int"`, `"long"`, `"double"`, `"boolean"`, `"epochtimestamp"` and others.                           |
| `type`           | `DataValueTypeSimple \| DataValueTypeDescriptor` | How to display the value. A simple type, such as `"number"`, `"boolean"`, `"date/time"` or `"time"`, or an object with `name`, `formatting` and `renderer`. |
| `type.formatting`| `ColumnTypeFormatting`                | Number and date formatting. See [ColumnTypeFormatting](#columntypeformatting).                                                                   |
| `type.renderer`  | `ColumnTypeRendering \| MappedValueTypeRenderer \| ...` | A cell renderer, or a `map` of raw values to display values. See [ColumnTypeRendering](#columntyperendering).                       |
| `colHeaderLabelRenderer`, `colHeaderContentRenderer` | `string` | IDs of registered components that render the header label, or extra content in the header.                                       |
| `getIcon`        | `(row: DataRow) => string \| undefined` | When the data is grouped by this column, returns an icon name to show next to the group label.                                                |
| `exportFormatter`| `(value: unknown) => string`          | Formats the value when the data is exported as CSV.                                                                                              |

### Behavior

| Property                | Type                                         | Default | Description                                                                         |
| ----------------------- | -------------------------------------------- | ------- | ----------------------------------------------------------------------------------- |
| `sortable`              | `boolean`                                    | `true`  | Set to `false` so that clicking the header doesn't sort.                            |
| `resizeable`            | `boolean`                                    | `true`  | Set to `false` to remove the resize handle.                                         |
| `groupable`             | `boolean`                                    | `true`  | Set to `false` so users can't group by this column.                                 |
| `allowColumnHeaderMenu` | `false`                                      |         | Removes the menu button from this column header.                                    |
| `selected`              | `boolean`                                    |         | Shows the column in a selected style. This is visual only.                          |
| `editable`              | `boolean \| { insert: boolean; update: boolean }` |    | Lets users edit values in this column. See the editing examples in the showcase.    |

`aggregate`, `locked` and `removeable` are declared on `ColumnDescriptor` but have no effect yet. Set aggregations on the data source instead (see [DataSource configuration](#datasource-configuration)).

## ColumnTypeFormatting

| Property          | Type                     | Default   | Description                                                                         |
| ----------------- | ------------------------ | --------- | ----------------------------------------------------------------------------------- |
| `decimals`        | `number`                 | `4`       | Maximum number of decimal places.                                                   |
| `zeroPad`         | `boolean`                | `false`   | Pads with trailing zeros to exactly `decimals` places.                              |
| `alignOnDecimals` | `boolean`                | `false`   | Pads with invisible spaces so that decimal points line up.                          |
| `roundingRule`    | `"round" \| "truncate"`  | `"round"` | How extra decimal places are removed.                                               |
| `useLocaleString` | `boolean`                | `true`    | Adds the locale's thousands separator.                                              |
| `pattern`         | `{ date?: DatePattern; time?: TimePattern }` |  | Date and time format for `"date/time"` columns. See [Date and time formatting](https://finos.github.io/vuu/ui-docs/Docs/Table/Formatting.md#date-and-time-formatting). |

## ColumnTypeRendering

| Property          | Type                                        | Description                                                                                              |
| ----------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `name`            | `string`                                    | ID of a registered cell renderer, for example `"vuu.price-move-background"`. See [Built-in renderers](https://finos.github.io/vuu/ui-docs/Docs/Table/Formatting.md#built-in-renderers). |
| `associatedField` | `string`                                    | Another column the renderer reads, for example the maximum value for `"vuu.progress"`.                   |
| `flashStyle`      | `"bg-only" \| "arrow-bg" \| "arrow"`        | Animation style for `"vuu.price-move-background"`.                                                       |
| `componentProps`  | `Record<string, string \| number \| boolean>` | Extra props passed to the renderer component.                                                          |

To display mapped values instead of a renderer, use `renderer: { map: { [rawValue]: displayValue } }`. See [Mapped values](https://finos.github.io/vuu/ui-docs/Docs/Table/Formatting.md#mapped-values).

## ColumnMenuPermissions

Pass this to `showColumnHeaderMenus` to choose the menu items. See [Column header menus](https://finos.github.io/vuu/ui-docs/Docs/Table/Columns.md#column-header-menus).

| Property           | Type      | Menu items                                    |
| ------------------ | --------- | --------------------------------------------- |
| `allowSort`        | `boolean` | Sort ascending, descending, add to multi-sort |
| `allowGroup`       | `boolean` | Group by this column                          |
| `allowAggregation` | `boolean` | Aggregations, when grouped                    |
| `allowHide`        | `boolean` | Hide column                                   |
| `allowRemove`      | `boolean` | Remove column                                 |
| `allowPin`         | `boolean` | Pin left, pin right, unpin                    |

## DataRow

Event handlers and cell renderers receive rows as `DataRow` objects. Read column values by name, for example `dataRow.price`.

| Property      | Type      | Description                                           |
| ------------- | --------- | ----------------------------------------------------- |
| `key`         | `string`  | The row key, from the data source's key column.       |
| `index`       | `number`  | Position of the row in the data source.               |
| `isSelected`  | `boolean` | Whether the row is selected.                          |
| `depth`       | `number`  | Group level. `0` for ungrouped rows.                  |
| `isLeaf`      | `boolean` | `false` for group rows.                               |
| `isExpanded`  | `boolean` | For group rows, whether the group is expanded.        |
| `childCount`  | `number`  | For group rows, the number of child rows.             |
| _column name_ | value     | The value of each column, such as `dataRow.price`.    |

## Handlers

| Type                       | Signature                                                                       |
| -------------------------- | ------------------------------------------------------------------------------- |
| `TableRowClickHandler`     | `(evt: MouseEvent, row: DataRow, area?: TableRowArea) => void`                  |
| `TableRowSelectHandler`    | `(dataRow: DataRow \| null, area?: TableRowArea) => void`                        |
| `TableRowArea`             | `"pinned" \| "body"`, where the row is displayed. See [Pinned rows](https://finos.github.io/vuu/ui-docs/Docs/Table/Rows.md#pinned-rows). |
| `SelectionChangeHandler`   | `(selectionChange: SelectionChange, area?: TableRowArea) => void`. `selectionChange.type` is `"SELECT_ROW"`, `"DESELECT_ROW"`, `"SELECT_ROW_RANGE"`, `"SELECT_ALL"` or `"DESELECT_ALL"`. |
| `TableConfigChangeHandler` | `(config: TableConfig, changeType: TableConfigChangeType) => void`. `changeType.type` is `"column-added"`, `"column-removed"`, `"column-moved"`, `"column-resized"`, `"columns-resized"`, `"column-pinned"`, `"columns-hidden"`, `"calculated-column-added"` or `"settings-panel"`. |
| `RowActionHandler`         | `(rowActionId: string, dataRow: DataRow) => void`                               |
| `TableCellBlock`           | `{ columnRange: VuuRange; rowRange: VuuRange }`                                 |

## TablePinnedRows

| Property         | Type                   | Default                | Description                                                                 |
| ---------------- | ---------------------- | ---------------------- | --------------------------------------------------------------------------- |
| `keys`           | `string[] \| number[]` |                        | Values of `keyColumn` for the rows to pin.                                  |
| `keyColumn`      | `string`               | the table schema's key | The column that `keys` refer to.                                            |
| `maxPinnedRows`  | `number`               | `5`                    | Keys beyond this limit are ignored, and those rows stay in the body.        |
| `maxVisibleRows` | `number`               | `maxPinnedRows`        | With more pinned rows than this, the pinned area scrolls on its own.        |

## BaseRowProps

Props passed to [custom header](https://finos.github.io/vuu/ui-docs/Docs/Table/Layout.md#custom-header-rows) components.

| Property         | Type                        | Description                                                                         |
| ---------------- | --------------------------- | ----------------------------------------------------------------------------------- |
| `columns`        | `RuntimeColumnDescriptor[]` | The rendered columns, with their computed `width`.                                  |
| `virtualColSpan` | `number`                    | Width of the columns to the left that aren't rendered (horizontal virtualization).  |
| `ariaRole`       | `string`                    | Role to put on your row element.                                                    |
| `ariaRowIndex`   | `number`                    | `aria-rowindex` to put on your row element.                                         |

## DataSource configuration

Sorting, filtering, grouping and aggregation are properties of the data source, not of the Table. Set them in the constructor or assign them later. See [Sorting, filtering and grouping](https://finos.github.io/vuu/ui-docs/Docs/Table/SortingAndGrouping.md).

| Property       | Type                                             | Example                                                       |
| -------------- | ------------------------------------------------ | ------------------------------------------------------------- |
| `sort`         | `{ sortDefs: { column: string; sortType: "A" \| "D" }[] }` | `{ sortDefs: [{ column: "price", sortType: "D" }] }` |
| `filter`       | `{ filter: string }`                             | `{ filter: 'exchange = "LSE" and price > 100' }`              |
| `groupBy`      | `string[]`                                       | `["sector", "exchange"]`                                      |
| `aggregations` | `{ column: string; aggType: number }[]`          | `[{ column: "volume", aggType: 1 }]` (1 = sum)                |

In the `ArrayDataSource` constructor, the initial filter is called `filterSpec`, not `filter`. Aggregations passed to the `ArrayDataSource` constructor are not calculated, so assign `dataSource.aggregations` after construction. `ArrayDataSource` currently applies only the last aggregation in the list.

Other `ArrayDataSource` constructor options:

| Option              | Type                 | Description                                                     |
| ------------------- | -------------------- | --------------------------------------------------------------- |
| `columnDescriptors` | `ColumnDescriptor[]` | The columns in the data, with `name` and `serverDataType`.      |
| `data`              | `unknown[][]`        | The rows, as arrays of values in column order.                  |
| `keyColumn`         | `string`             | Column whose values identify each row. Defaults to the first.   |

## CSS

See [Styling](https://finos.github.io/vuu/ui-docs/Docs/Table/Styling.md) for the CSS custom properties and class names you can use to style the Table.
