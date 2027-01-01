# Styling

The Table is styled with plain CSS and Salt design tokens, so it follows the active Salt theme, mode (light or dark) and density with no extra work. You can customize it at these levels:

| Level                                   | Mechanism                                   | Use for                                                   |
| --------------------------------------- | ------------------------------------------- | --------------------------------------------------------- |
| [Display attributes](#display-attributes) | `zebraStripes`, `rowSeparators`, `columnSeparators` in `TableConfig` | The basic look of the grid. Users can change these at runtime. |
| [Row class names](#row-class-names)     | `rowClassNameGenerators` in `TableConfig`   | Styling whole rows based on their data.                   |
| [Column class names](#column-class-names) | `className` on a `ColumnDescriptor`       | Styling every cell (and the header) in a column.          |
| [CSS custom properties](#css-custom-properties) | `--vuuTable*` variables               | Changing colors, padding and fonts for one table or a whole app. |
| [Navigation and editing states](#navigation-and-editing-states) | `--vuuTableCell-*` and `--vuuCellBlock-*` variables | How the focused cell, selected cells and cells being edited look. |

For styling individual cells based on their value, use a [cell renderer](https://finos.github.io/vuu/ui-docs/Docs/Table/Formatting.md#cell-renderers).

To see which of these variables style each part of the Table, and how they resolve to the theme, see [Anatomy](https://finos.github.io/vuu/ui-docs/Docs/Table/Anatomy.md).

## Display attributes

Three `TableConfig` flags control the basic look of the grid:

| Attribute          | Default | Effect                                                         |
| ------------------ | ------- | -------------------------------------------------------------- |
| `zebraStripes`     | `false` | Gives alternate rows a different background color.            |
| `rowSeparators`    | `false` | Draws a horizontal line between rows.                          |
| `columnSeparators` | `false` | Draws a vertical line between columns.                         |

They are part of `TableConfig`, so they are saved with the rest of the user's configuration.

```tsx
type DisplayAttribute = "zebraStripes" | "rowSeparators" | "columnSeparators";

export const DisplayAttributes = () => {
  const [attributes, setAttributes] = useState<DisplayAttribute[]>([
    "zebraStripes",
  ]);
  const config = useMemo<TableConfig>(
    () => ({
      columns,
      zebraStripes: attributes.includes("zebraStripes"),
      rowSeparators: attributes.includes("rowSeparators"),
      columnSeparators: attributes.includes("columnSeparators"),
    }),
    [attributes],
  );
  const dataSource = useStockDataSource();

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value as DisplayAttribute;
    setAttributes((current) =>
      current.includes(value)
        ? current.filter((attribute) => attribute !== value)
        : current.concat(value),
    );
  };

  return (
    <>
      <CheckboxGroup
        checkedValues={attributes}
        direction="horizontal"
        onChange={handleChange}
      >
        <Checkbox label="zebraStripes" value="zebraStripes" />
        <Checkbox label="rowSeparators" value="rowSeparators" />
        <Checkbox label="columnSeparators" value="columnSeparators" />
      </CheckboxGroup>
      <Table config={config} dataSource={dataSource} height={250} width={800} />
    </>
  );
};
```

### Best practices

- Use zebra stripes or row separators on wide tables, to help the eye follow a row across the screen. Using both together is usually more than you need.
- Use column separators when columns are narrow and their values could be mistaken for each other.

## Row class names

A row class name generator is a function that takes a row and returns a CSS class name, or nothing. Use them to style whole rows based on their data, for example to show buy and sell orders in different colors, or to highlight filled orders.

Generators are registered by name, so a `TableConfig` can refer to them and still be saved as JSON:

1. Register the generator with `registerComponent(id, generator, "row-class-generator")`.
2. List its id in `rowClassNameGenerators` in the `TableConfig`. If you list more than one, the Table applies all the class names they return.

Here, rows where the price has moved by 1.5% or more are tinted green or red. The RIC column is pinned, and its cells take the row color too:

```tsx
const bigMovers: RowClassGenerator = {
  id: "docs-big-movers",
  fn: (dataRow: DataRow) => {
    const change = dataRow.change as number;
    if (change >= 0.015) {
      return "docs-big-mover-up";
    } else if (change <= -0.015) {
      return "docs-big-mover-down";
    }
  },
};

registerComponent("docs-big-movers", bigMovers, "row-class-generator");

export const RowClassNames = () => {
  const config = useMemo<TableConfig>(
    () => ({
      columns: [{ ...columns[0], pin: "left" }, ...columns.slice(1)],
      rowClassNameGenerators: ["docs-big-movers"],
      rowSeparators: true,
    }),
    [],
  );
  const dataSource = useStockDataSource();

  return (
    <Table config={config} dataSource={dataSource} height={300} width={800} />
  );
};
```

```css
.vuuTableRow.docs-big-mover-up {
  --vuuTableRow-background: var(--salt-status-success-background);
}

.vuuTableRow.docs-big-mover-down {
  --vuuTableRow-background: var(--salt-status-error-background);
}
```

### Best practices

- Set a row's color with `--vuuTableRow-background`, not `background-color`, so that cells in pinned columns show it too. Selected and highlighted rows still show their own background.
- Keep generators fast and free of side effects. They run every time a row renders, which for a live data source can be many times a second.
- Use row styling for information about the whole row (status, side, alerts). For a single value, use a cell renderer instead.
- Don't use color alone to carry meaning. Pair it with a value or icon that users can read, such as a status column.

### Comparing a row with its neighbours

A generator is also passed the rows immediately before and after the current row, in data order:

```ts
type RowClassNameGenerator = (
  dataRow: DataRow,
  previousDataRow?: DataRow,
  nextDataRow?: DataRow,
) => string | undefined;
```

Use these when a row's style depends on the rows around it, for example to draw a separator between groups of related rows. `previousDataRow` is undefined for the first row and `nextDataRow` is undefined for the last row. Either can also be undefined, briefly, if that row has not yet been loaded. Rows just outside the visible area are always loaded, so this only happens during fast scrolling.

Here, each trade has a buy row and a sell row with the same `tradeId`. A separator is drawn below the last row of each trade:

```tsx
/**
 * Returns a generator that adds "docs-group-end" to the last row of each run
 * of adjacent rows with the same, non-empty, value in groupColumn.
 */
const groupEnd =
  (groupColumn: string): RowClassNameGenerator =>
  (dataRow, _previousDataRow, nextDataRow) => {
    if (nextDataRow !== undefined) {
      const value = dataRow[groupColumn];
      const sameGroup = value !== "" && value === nextDataRow[groupColumn];
      if (!sameGroup) {
        return "docs-group-end";
      }
    }
  };

registerComponent(
  "docs-trade-pairs",
  { id: "docs-trade-pairs", fn: groupEnd("tradeId") },
  "row-class-generator",
);

export const TradePairs = () => {
  const config = useMemo<TableConfig>(
    () => ({
      columns: tradeColumns,
      rowClassNameGenerators: ["docs-trade-pairs"],
    }),
    [],
  );
  const dataSource = useMemo(
    () =>
      new ArrayDataSource({
        columnDescriptors: tradeColumns,
        data: tradeData,
        keyColumn: "execId",
      }),
    [],
  );

  return (
    <Table config={config} dataSource={dataSource} height={300} width={680} />
  );
};
```

```css
.vuuTableRow.docs-group-end {
  --row-borderColor: var(--salt-separable-primary-borderColor);
}
```

The same generator works for orders placed by a mass order request, which share a `massOrderId`. Orders placed on their own have an empty `massOrderId`, so each one is treated as a group of one:

```tsx
registerComponent(
  "docs-mass-orders",
  { id: "docs-mass-orders", fn: groupEnd("massOrderId") },
  "row-class-generator",
);

export const MassOrders = () => {
  const config = useMemo<TableConfig>(
    () => ({
      columns: orderColumns,
      rowClassNameGenerators: ["docs-mass-orders"],
    }),
    [],
  );
  const dataSource = useMemo(
    () =>
      new ArrayDataSource({
        columnDescriptors: orderColumns,
        data: orderData,
        keyColumn: "orderId",
      }),
    [],
  );

  return (
    <Table config={config} dataSource={dataSource} height={300} width={600} />
  );
};
```

Grouping by neighbours only makes sense when related rows are next to each other. Sort the data by the group column (here `tradeId` or `massOrderId`) first. If users can sort by other columns, the separators will no longer mark meaningful groups.

## Column class names

Set `className` on a `ColumnDescriptor` to add a class to the column's header cell and every data cell in the column.

```tsx
export const ColumnClassName = () => {
  const config = useMemo<TableConfig>(
    () => ({
      columns: columns.map((column) =>
        column.name === "price"
          ? { ...column, className: "docs-key-column" }
          : column,
      ),
      rowSeparators: true,
    }),
    [],
  );
  const dataSource = useStockDataSource();

  return (
    <Table config={config} dataSource={dataSource} height={250} width={800} />
  );
};
```

```css
.vuuTableCell.docs-key-column,
.vuuTableHeaderCell.docs-key-column {
  background-color: var(--salt-container-secondary-background);
  font-weight: var(--salt-text-fontWeight-strong);
}
```

## CSS custom properties

The Table defines CSS custom properties for its main colors and spacing. Their defaults come from Salt tokens. Set them on a class passed to the Table's `className` to style one table, or higher up (for example on `.vuuTable` in your app's stylesheet) to style every table.

```tsx
export const CustomProperties = () => {
  const config = useMemo<TableConfig>(
    () => ({ columns, rowSeparators: true, zebraStripes: true }),
    [],
  );
  const dataSource = useStockDataSource();

  return (
    <Table
      autoSelectRowKey="MSFT.OQ"
      className="docs-custom-table"
      config={config}
      dataSource={dataSource}
      height={250}
      width={800}
    />
  );
};
```

```css
.docs-custom-table {
  --vuuTable-background: #fdfcf7;
  --vuuTable-zebraColor: #f4f1e6;
  --vuuTableHeaderCell-background: #ece6d2;
  --vuuTableRow-background-selected: #dbe8f7;
  --vuuTableRow-bookend-background-selected: #2a6ebb;
  --vuuTableRow-background-highlighted: #efe9d6;
  --vuuTableCell-padding: 0 12px;
  --vuuTable-fontFamily: Georgia, serif;
}
```

| Custom property                              | Default                                     | Description                                                       |
| -------------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------- |
| `--vuuTable-background`                      | `--salt-container-primary-background`       | Background color of the table.                                    |
| `--vuuTable-zebraColor`                      | `--salt-container-secondary-background`     | Background color of alternate rows when `zebraStripes` is on.     |
| `--vuuTable-fontFamily`                      | `--salt-typography-fontFamily`              | Font family of the table.                                         |
| `--VuuTableRow-fontSize`                     | `--salt-text-fontSize`                      | Font size of data rows. Note the capital `V`.                     |
| `--VuuTableHeader-fontSize`                  | `--salt-text-label-fontSize`                | Font size of column headers. Note the capital `V`.                |
| `--vuuTableHeader-background`                | `--vuuTable-background`                     | Background color of the header area.                              |
| `--vuuTableHeader-borderColor`               | `--salt-separable-tertiary-borderColor`     | Color of the line below the column headers.                       |
| `--vuuTableHeaderCell-background`            | `--vuuTable-background`                     | Background color of column header cells.                          |
| `--vuuTableRow-background`                   | the table background, or `--vuuTable-zebraColor` | Background color of a data row. Set it on a row class to color whole rows. |
| `--vuuTableRow-background-highlighted`       | `--salt-selectable-background-hover`        | Background color of the row under the mouse or keyboard focus.    |
| `--vuuTableRow-background-selected`         | `--salt-selectable-background-selected`     | Background color of selected rows.                                |
| `--vuuTableRow-bookend-background-selected`  | `--salt-selectable-background-selected`     | Color of the selection bookends at each end of a selected row.    |
| `--vuuTableRow-borderColor-selected`         | `--salt-selectable-borderColor-selected`    | Border color around a selected block when `rowSelectionBorder` is on. |
| `--vuuTable-row-selection-borderRadius`      | `5px`                                       | Corner radius of the selection border.                            |
| `--vuuTableCell-padding`                     | `0 11px 0 8px`                              | Padding of data cells.                                            |
| `--vuuTableCell-outline`                     | `solid 2px --vuuTableCell-focus-outlineColor` | The whole outline of the focused cell. See [Navigation and editing states](#navigation-and-editing-states) to change only its color. |
| `--vuuTablePinnedColumn-borderColor`         | `--salt-container-primary-borderColor`      | Border color at the edge of pinned columns.                       |
| `--vuuTable-column-selected-borderColor`     | `--salt-selectable-borderColor-selected`    | Border color of a selected column header.                         |
| `--vuuTable-pinnedRows-background`           | the table background                        | Background of the pinned rows area.                               |
| `--vuuTable-pinnedDivider-color`             | `--salt-separable-primary-borderColor`      | Color of the divider below pinned rows.                           |
| `--vuuTable-pinnedDivider-size`              | `2px`                                       | Thickness of the divider below pinned rows.                       |
| `--vuuTable-scrollbarThumb-background`      | `--salt-separable-primary-borderColor`      | Color of the scrollbar thumbs.                                    |
| `--vuuTable-busyDisplay-background`         | the table background at 70% opacity         | Veil over the rows while the table is [busy](https://finos.github.io/vuu/ui-docs/Docs/Table/Layout.md#busy-state). |
| `--vuuTable-busyDisplay-delay`              | `300ms`                                     | How long the table is busy before the busy display fades in.      |

## Navigation and editing states

The look of a cell as users move around the table, select cells and edit them comes from these custom properties. Like the others, each one defaults to a Salt token, and you can set it on your table's `className` or on `.vuuTable`.

The states, in the order a user meets them:

- **Focused**: the cell has keyboard focus, after a click or an arrow key. A read-only cell gets an outline. An editable cell holds an edit control, an input or a dropdown, and the outline goes on that control rather than on the cell.
- **Selected**: the cell is in a selected block or, in Edit mode, was added with **Ctrl**+click (**⌘**+click on a Mac).
- **Being edited**: the user has pressed **Enter** or **F2**, or started typing, in a text cell. A dropdown cell has no editing state: it is focused, or its list is open, and its open list is styled as being edited. When several cells are edited together, dropdown cells among them, their text shows as selected until the user types, and one dashed line goes around each group of adjacent cells.
- **Edited**: the cell was changed in this edit session and not yet saved.
- **Invalid** or **rejected**: the value typed isn't valid for the column, or the server rejected it.

| Custom property                              | Default                                       | Description                                                       |
| -------------------------------------------- | --------------------------------------------- | ----------------------------------------------------------------- |
| `--vuuTableCell-focus-outlineColor`          | `--salt-focused-outlineColor`                 | Outline of the focused read-only cell.                            |
| `--vuuTableCell-editable-focus-outlineColor` | `--salt-editable-borderColor-active`          | Outline of the edit control in the focused editable cell, and, in a selection of several cells, of the cell where the editor opens. |
| `--vuuTableCell-contextOpen-outlineColor`    | `--vuuTableCell-focus-outlineColor`           | Outline of the cell whose context menu is open.                   |
| `--vuuCellBlock-background`                  | `rgb(0 189 255 / 30%)`                        | Fill of selected cells.                                           |
| `--vuuCellBlock-borderColor`                 | `rgb(0 0 255 / 30%)`                          | Border of a selected block.                                       |
| `--vuuTableCell-editing-background`          | the input's own background                    | Background of a text cell being edited, of a dropdown cell with its list open, and of each cell when several are edited together. |
| `--vuuTableCell-editing-outlineColor`        | `--salt-editable-borderColor-active`          | Outline of a text cell being edited, of a dropdown cell with its list open, and of a block being edited. |
| `--vuuTableCell-editing-outlineStyle`        | `dashed`                                      | Style of that outline. Use a different style from the focus outline, so that users can tell editing from focus. |
| `--vuuTableCell-textSelected-background`     | `Highlight`                                   | Background of the text that typing will replace, when several cells are edited together. |
| `--vuuTableCell-textSelected-color`          | `HighlightText`                               | Color of that text.                                               |
| `--vuuTableInputCell-edited-color`           | `--salt-editable-borderColor`                 | Marker at the left of a cell changed in this edit session.        |
| `--vuuTableCell-error-color`                 | `--salt-status-error-foreground-informative`  | Outline and border of a cell with an invalid value.               |
| `--vuuTableCell-warning-color`               | `--salt-status-warning-foreground-informative` | Outline and border of a cell whose value the server rejected.    |

Here, cells being edited get a pale yellow background and a dotted outline, and selected cells a lighter fill:

```css
.my-limits-table {
  --vuuCellBlock-background: var(--salt-selectable-background-selected);
  --vuuCellBlock-borderColor: var(--salt-selectable-borderColor-selected);
  --vuuTableCell-editing-background: var(--salt-status-warning-background);
  --vuuTableCell-editing-outlineStyle: dotted;
}
```

```tsx
<Table allowCellBlockEditing className="my-limits-table" config={config} dataSource={dataSource} />
```

To try the states, open DataEditing/BuildingBlocks/Editing/EditableInstrumentsCellBlockEditing: click **Edit**, select some cells, then press **Enter** and type.

## CSS class names

To style parts of the Table not covered by custom properties, target these class names. Keep selectors scoped to your own class, so that they don't affect other tables.

| Selector                       | Element                                                         |
| ------------------------------ | --------------------------------------------------------------- |
| `.vuuTable`                    | The root element. Your `className` is added here.               |
| `.vuuTableRow`                 | A data row.                                                     |
| `.vuuTableRow-even`            | An even row, when `zebraStripes` is on.                         |
| `.vuuTableRow-highlighted`     | The highlighted (hovered or focused) row.                       |
| `.vuuTableRow[aria-selected="true"]` | A selected row.                                           |
| `.vuuTableRow-noSelect`        | A row that can't be selected (see `isRowSelectable`).           |
| `.vuuTableCell`                | A data cell.                                                    |
| `.vuuTableCell-right`          | A right-aligned data cell.                                      |
| `.vuuTableHeaderCell`          | A column header cell.                                           |
| `.vuuPinLeft`, `.vuuPinRight`  | A cell or header cell in a pinned column.                       |
| `.vuuTable-pinnedRows`         | The area above the body that holds pinned rows.                 |
| `.vuuTableRow-pinned`          | A pinned row.                                                   |
| `.vuuTable-pinnedDivider`      | The divider below the pinned rows.                              |
| `.vuuTableCell-editable`       | A cell that can be edited, in a table being edited.             |
| `.vuuTableCell-selected`       | A selected cell, in a selection of several cells.               |
| `.vuuCellBlock`                | The selected block, drawn over its cells.                       |
| `.vuuTableInputCell-edited`    | The input of a cell changed in this edit session.               |
| `.vuuTableInputCell-error`     | The input of a cell with an invalid value.                      |

### Best practices

- Prefer custom properties to selectors. They are the supported way to style the Table, and they are less likely to break when the Table's internals change.
- Use Salt tokens rather than hard-coded colors, as in the row class name example. Then your styles follow the theme into dark mode. (The colors in the custom properties example are hard-coded only to make the change obvious.)

## Next steps

- Change the colours of every component in [Theming and styling](https://finos.github.io/vuu/ui-docs/Docs/Theming.md).
- Learn about keyboard support and screen readers in [Accessibility](https://finos.github.io/vuu/ui-docs/Docs/Table/Accessibility.md).
- See every config option in the [API reference](https://finos.github.io/vuu/ui-docs/Docs/Table/ApiReference.md).
