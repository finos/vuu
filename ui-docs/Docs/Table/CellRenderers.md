# Cell renderers

A cell renderer is a React component that draws the content of a cell. [Formatting and renderers](https://finos.github.io/vuu/ui-docs/Docs/Table/Formatting.md#cell-renderers) lists the built-in ones and shows how to write a simple one. This page goes further: options, values from more than one column, buttons that act on the row, and keeping renderers fast.

First check whether you need one. Number formats, dates, labels for codes and flashing prices need only [column configuration](https://finos.github.io/vuu/ui-docs/Docs/Table/Formatting.md).

## The component registry

You register a renderer by name, and a column refers to the name. The Table's configuration is then plain data, which you can save and restore:

```ts
registerComponent("docs.bar-cell", BarCell, "cell-renderer", options);
```

Register at module level, in a module that is imported before the Table renders. A column whose renderer isn't registered shows the formatted value instead, with no error, so if your renderer doesn't appear, check the import first.

`registerComponent` is in `@vuu-ui/vuu-utils`. The third argument says what kind of component it is:

| Type                               | Used for                                                                                 |
| ---------------------------------- | ---------------------------------------------------------------------------------------- |
| `"cell-renderer"`                  | The content of a cell.                                                                   |
| `"column-header-content-renderer"` | Extra content beside the label in a column header.                                       |
| `"column-header-label-renderer"`   | The label in a column header.                                                            |
| `"row-class-generator"`            | [Row class names](https://finos.github.io/vuu/ui-docs/Docs/Table/Styling.md#row-class-names).                                     |
| `"data-edit-validator"`            | Validation of edited values. See the [Data editing guide](https://finos.github.io/vuu/ui-docs/Docs/DataEditing.md).     |

## Renderer options

Use `componentProps` to pass options to a renderer, so one renderer can serve many columns. The values must be strings, numbers or booleans. The renderer reads them from its column:

```tsx
const getMax = ({ type }: ColumnDescriptor) => {
  if (isTypeDescriptor(type) && isColumnTypeRenderer(type.renderer)) {
    return Number(type.renderer.componentProps?.max ?? 100);
  }
  return 100;
};

const BarCell = memo(function BarCell({
  column,
  dataRow,
}: TableCellRendererProps) {
  const value = dataRow[column.name] as number;
  const percent = Math.min(100, (value / getMax(column)) * 100);
  return (
    <div className="docs-bar-cell">
      <div className="docs-bar-cell-bar" style={{ width: `${percent}%` }} />
      <span>{column.valueFormatter(value)}</span>
    </div>
  );
}, dataAndColumnUnchanged);

registerComponent("docs.bar-cell", BarCell, "cell-renderer", {
  description: "A bar showing the value as a share of a maximum",
  label: "Bar",
  serverDataType: ["int", "long", "double"],
});

const barCellConfig: TableConfig = {
  columns: [
    { name: "ric", label: "RIC", width: 90 },
    { name: "name", label: "Name", width: 170 },
    {
      name: "volume",
      label: "Volume",
      serverDataType: "long",
      type: {
        name: "number",
        renderer: { name: "docs.bar-cell", componentProps: { max: 75_000_000 } },
      },
      width: 160,
    },
  ],
  rowSeparators: true,
};

export const RendererWithOptions = () => {
  const dataSource = useStockDataSource();
  return (
    <Table
      config={barCellConfig}
      dataSource={dataSource}
      height={300}
      width={440}
    />
  );
};
```

```css
.docs-bar-cell {
  align-items: center;
  display: flex;
  height: 100%;
  justify-content: flex-end;
  position: relative;
  width: 100%;
}

.docs-bar-cell-bar {
  background-color: var(--salt-status-info-background);
  height: 60%;
  left: 0;
  position: absolute;
}

.docs-bar-cell > span {
  position: relative;
}
```

`column.valueFormatter(value)` applies the column's `formatting`, so the number looks the same as it would without the renderer.

## Values from several columns

A renderer receives the whole row, so it can combine columns. When the result isn't a column of the data, add a column with `source: "client"`, which tells the Table not to expect it from the data source:

```tsx
const RangeCell = ({ dataRow }: TableCellRendererProps) => {
  const price = dataRow.price as number;
  const change = dataRow.change as number;
  return (
    <span>{`${(price / (1 + change)).toFixed(2)} → ${price.toFixed(2)}`}</span>
  );
};

registerComponent("docs.range-cell", RangeCell, "cell-renderer", {
  userCanAssign: false,
});

const clientColumnConfig: TableConfig = {
  columns: [
    { name: "ric", label: "RIC", width: 90 },
    { name: "name", label: "Name", width: 170 },
    {
      name: "range",
      label: "Previous → last",
      source: "client",
      sortable: false,
      allowColumnHeaderMenu: false,
      type: { name: "string", renderer: { name: "docs.range-cell" } },
      width: 180,
    },
  ],
  rowSeparators: true,
};

export const SeveralValuesInOneCell = () => {
  const dataSource = useStockDataSource();
  return (
    <Table
      config={clientColumnConfig}
      dataSource={dataSource}
      height={300}
      width={460}
    />
  );
};
```

The columns that the renderer reads don't have to be visible, but the data source must subscribe to them. With `VuuDataSource`, include them in `columns`.

Users can't sort or filter by a client column, because the data source knows nothing about it. If they need to, use a [calculated column](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/CalculatedColumns.md) instead.

## Row actions

To put a button in a row, separate what it looks like from what it does. The renderer calls an action by name, and the Table's `rowActionHandlers` prop says what that action does:

```tsx
const WatchCell = ({ dataRow }: TableCellRendererProps) => {
  const watch = useRowAction("watch");
  const handleClick = (evt: MouseEvent<HTMLButtonElement>) => {
    // the click is for the button, it shouldn't select the row as well
    evt.stopPropagation();
    watch("watch", dataRow);
  };
  return (
    <Button
      appearance="transparent"
      aria-label={`Watch ${dataRow.name}`}
      className="docs-watch-button"
      onClick={handleClick}
    >
      Watch
    </Button>
  );
};

registerComponent("docs.watch-cell", WatchCell, "cell-renderer", {
  userCanAssign: false,
});

const rowActionConfig: TableConfig = {
  columns: [
    { name: "ric", label: "RIC", width: 90 },
    { name: "name", label: "Name", width: 170 },
    { name: "price", label: "Price" },
    {
      name: "watch",
      label: "",
      source: "client",
      sortable: false,
      allowColumnHeaderMenu: false,
      type: { name: "string", renderer: { name: "docs.watch-cell" } },
      width: 80,
    },
  ],
  rowSeparators: true,
};

export const RowActions = () => {
  const dataSource = useStockDataSource();
  const [watched, setWatched] = useState<string[]>([]);
  const rowActionHandlers = useMemo<Record<string, RowActionHandler>>(
    () => ({
      watch: (_actionId, dataRow: DataRow) =>
        setWatched((rics) => Array.from(new Set(rics).add(dataRow.key))),
    }),
    [],
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <Table
        config={rowActionConfig}
        dataSource={dataSource}
        height={300}
        rowActionHandlers={rowActionHandlers}
        width={460}
      />
      <div aria-live="polite">{`Watching: ${watched.join(", ") || "none"}`}</div>
    </div>
  );
};
```

- `useRowAction("watch")` returns the handler for the action. It throws an error if the Table has no handler by that name.
- Call `stopPropagation` on the click, or the click selects the row as well.
- Give each button an `aria-label` that names its row. Otherwise a screen reader hears the same word on every row.

## Keeping renderers fast

A cell without a renderer is drawn again only when its value changes. A cell with one is drawn again whenever anything in its row changes, because the renderer might use any column. In a table that ticks, that can be many times a second.

If your renderer uses only its own column, wrap it in `memo` with one of these comparison functions, from `@vuu-ui/vuu-utils`:

| Function                    | Use it for                                     |
| --------------------------- | ---------------------------------------------- |
| `dataAndColumnUnchanged`    | Renderers that only show a value.              |
| `dataColumnAndKeyUnchanged` | Renderers that edit the value or use the row's key. |

`BarCell`, above, uses the first. Both compare the formatted value, so a change too small to show doesn't draw the cell again.

Don't use either for a renderer that reads other columns, such as `RangeCell`. It would miss their changes.

## Letting users choose a renderer

The [column settings panel](https://finos.github.io/vuu/ui-docs/Docs/Table/ColumnSettings.md#table-and-column-settings) lets users change a column's renderer. The options you register with decide whether yours is offered, and how:

| Option           | Effect                                                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `label`          | The name shown in the list.                                                                                             |
| `description`    | A description of the renderer, for tools. The panel doesn't show it.                                                    |
| `serverDataType` | The data type, or types, of the columns it suits. For `long` columns, include `"int"`, which is the type the panel looks for. |
| `userCanAssign`  | `false` keeps it out of the list. Use this for renderers that need options or handlers the user can't supply.          |
| `configEditor`   | The name of a component for editing the renderer's options.                                                             |

A renderer without `serverDataType` is offered for every column, so set that, or `userCanAssign: false`.

A configuration editor receives the column, and calls `onChangeRendering` with the whole new `renderer` object:

```tsx
import { FormField, FormFieldLabel, Input } from "@salt-ds/core";
import {
  type ConfigurationEditorProps,
  registerConfigurationEditor,
} from "@vuu-ui/vuu-utils";

const BarCellEditor = ({
  column,
  onChangeRendering,
}: ConfigurationEditorProps) => {
  const { renderer } = column.type;
  return (
    <FormField>
      <FormFieldLabel>Value of a full bar</FormFieldLabel>
      <Input
        defaultValue={String(renderer.componentProps?.max ?? 100)}
        inputProps={{
          onBlur: (evt) =>
            onChangeRendering({
              ...renderer,
              componentProps: { max: Number(evt.target.value) },
            }),
        }}
      />
    </FormField>
  );
};

registerConfigurationEditor("docs.bar-cell-editor", BarCellEditor);
```

Then register the renderer with `configEditor: "docs.bar-cell-editor"`.

## Next steps

- Let users edit values in the [Data editing guide](https://finos.github.io/vuu/ui-docs/Docs/DataEditing.md).
- Style cells and rows in [Styling](https://finos.github.io/vuu/ui-docs/Docs/Table/Styling.md).
- See more in the [Table examples](https://finos.github.io/vuu/ui-docs/Table.md), under **Rendering**.
