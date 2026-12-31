# Layout

This page covers:

- how the Table is sized
- how row height is set
- what it shows when there is no data, and while it is busy
- how to hide the column headers, or add rows above them

## Sizing

The Table measures its own size and renders only the rows and columns that fit. There are three ways to size it:

| Approach                 | Props                                     | Use when                                                                 |
| ------------------------ | ----------------------------------------- | ------------------------------------------------------------------------ |
| Explicit size            | `width`, `height`                         | The Table has a fixed place in the layout.                               |
| Fill the parent          | none, or `width="100%"` / `height="100%"` | The Table sits in a resizable panel, layout cell or flex container.       |
| Size to a number of rows | `viewportRowLimit`, `maxViewportRowLimit` | The Table is part of a form or a dropdown, and should show a fixed number of rows. |

### Explicit size

`width` and `height` accept a number of pixels or any CSS length.

```tsx
export const ExplicitSize = () => {
  const config = useMemo<TableConfig>(
    () => ({ columns, rowSeparators: true }),
    [],
  );
  const dataSource = useStockDataSource();

  return (
    <Table config={config} dataSource={dataSource} height={250} width={600} />
  );
};
```

### Fill the parent

Without `width` and `height`, the Table fills its parent and follows it as it resizes. The parent must have a defined height. Drag the corner of the dashed container below to resize it. With `columnLayout: "fit"`, the columns resize too.

```tsx
export const FillContainer = () => {
  const config = useMemo<TableConfig>(
    () => ({ columns, columnLayout: "fit", rowSeparators: true }),
    [],
  );
  const dataSource = useStockDataSource();

  return (
    // Drag the bottom right corner of the container to resize it
    <div className="docs-resizable-container">
      <Table config={config} dataSource={dataSource} />
    </div>
  );
};
```

```css
.docs-resizable-container {
  height: 250px;
  overflow: hidden;
  resize: both;
  width: 600px;
}
```

> **Tip:** in a flex column layout, set `height="auto"` and give the Table a flex value with the `--vuuMeasuredContainer-flex` CSS custom property.

### Size by row count

`viewportRowLimit` sets the height to show exactly that many rows, plus the header. The height then follows the row height, so it adapts to density changes.

```tsx
export const ViewportRowLimit = () => {
  const config = useMemo<TableConfig>(
    () => ({ columns, rowSeparators: true }),
    [],
  );
  const dataSource = useStockDataSource();

  return (
    <Table
      config={config}
      dataSource={dataSource}
      viewportRowLimit={5}
      width={800}
    />
  );
};
```

`maxViewportRowLimit` works the same way, but the Table shrinks when there are fewer rows than the limit. Filter the table below to see its height change.

```tsx
export const MaxViewportRowLimit = () => {
  const [filter, setFilter] = useState("");
  const config = useMemo<TableConfig>(
    () => ({ columns, rowSeparators: true }),
    [],
  );
  const dataSource = useStockDataSource();

  const handleChange: ToggleButtonGroupProps["onChange"] = (e) => {
    const { value } = e.currentTarget;
    setFilter(value);
    dataSource.filter = { filter: value };
  };

  return (
    <>
      <ToggleButtonGroup onChange={handleChange} value={filter}>
        <ToggleButton value="">All</ToggleButton>
        <ToggleButton value='exchange = "LSE"'>LSE</ToggleButton>
        <ToggleButton value='exchange = "SIX"'>SIX</ToggleButton>
      </ToggleButtonGroup>
      <Table
        config={config}
        dataSource={dataSource}
        maxViewportRowLimit={10}
        width={800}
      />
    </>
  );
};
```

> **Note:** `height`, `rowHeight` and `viewportRowLimit` constrain each other. You can pass any two of them, but don't pass all three.

### Best practices

- Let the Table fill its container in application layouts. Use explicit sizes only for fixed-size components.
- Use `maxViewportRowLimit` for tables inside dropdowns and popups, so they don't show a block of empty rows.

## Row height and density

By default, row height comes from CSS and follows the Salt density of the surrounding `SaltProvider`. Use high density for data-heavy trading screens, and medium or low density for touch screens or less dense displays.

```tsx
export const Density = () => {
  const [density, setDensity] = useState<"high" | "medium" | "low">("high");
  const config = useMemo<TableConfig>(
    () => ({ columns, rowSeparators: true }),
    [],
  );
  const dataSource = useStockDataSource();

  const handleChange: ToggleButtonGroupProps["onChange"] = (e) =>
    setDensity(e.currentTarget.value as "high" | "medium" | "low");

  return (
    <>
      <ToggleButtonGroup onChange={handleChange} value={density}>
        <ToggleButton value="high">High</ToggleButton>
        <ToggleButton value="medium">Medium</ToggleButton>
        <ToggleButton value="low">Low</ToggleButton>
      </ToggleButtonGroup>
      <SaltProvider density={density}>
        <Table
          config={config}
          dataSource={dataSource}
          height={250}
          width={800}
        />
      </SaltProvider>
    </>
  );
};
```

To set heights explicitly, use `rowHeight` for data rows and `colHeaderRowHeight` for header rows, both in pixels. Explicit heights override CSS, so the Table no longer responds to density changes.

```tsx
export const RowHeight = () => {
  const config = useMemo<TableConfig>(
    () => ({ columns, rowSeparators: true }),
    [],
  );
  const dataSource = useStockDataSource();

  return (
    <Table
      colHeaderRowHeight={36}
      config={config}
      dataSource={dataSource}
      height={250}
      rowHeight={32}
      width={800}
    />
  );
};
```

### Best practices

- Prefer density over explicit heights. Density keeps the Table consistent with the other Salt components around it.
- If a custom cell renderer needs more space, such as a sparkline or a button, set `rowHeight` to fit it rather than letting the content overflow.

## Empty state

Use `EmptyDisplay` to pass a component that is rendered when the data source has no rows. It takes the place of the column headers and the body. Set `showColumnHeadersWhenEmpty` to keep the column headers visible, with `EmptyDisplay` shown in the body below them.

```tsx
const NoMatchingRows = () => (
  <div className="docs-empty-display">No stocks match the current filter</div>
);

export const EmptyState = () => {
  const [filter, setFilter] = useState('currency = "JPY"');
  const config = useMemo<TableConfig>(
    () => ({ columns, rowSeparators: true }),
    [],
  );
  const dataSource = useStockDataSource({
    filterSpec: { filter: 'currency = "JPY"' },
  });

  const handleChange: ToggleButtonGroupProps["onChange"] = (e) => {
    const { value } = e.currentTarget;
    setFilter(value);
    dataSource.filter = { filter: value };
  };

  return (
    <>
      <ToggleButtonGroup onChange={handleChange} value={filter}>
        <ToggleButton value='currency = "JPY"'>JPY</ToggleButton>
        <ToggleButton value='currency = "GBP"'>GBP</ToggleButton>
      </ToggleButtonGroup>
      <Table
        EmptyDisplay={NoMatchingRows}
        config={config}
        dataSource={dataSource}
        height={250}
        width={800}
      />
    </>
  );
};
```

### Best practices

- Explain why the table is empty and, if you can, what to do about it. For example, "No orders today" is more helpful than a blank grid, and "No stocks match the current filter" tells the user how to fix it.
- Keep the column headers visible, so users can still see the structure of the data and change the sort or columns.

## Busy state

While its data source is busy, the Table shows a busy display and does not respond to the user: clicks and keys are ignored, except Tab, which moves focus out of the table. A data source is busy:

- while a change of grouping waits for the Vuu server to apply it
- while a remote data source waits for the server to confirm its subscription
- until a promise passed to `dataSource.whileBusy` settles

Use `whileBusy` for an operation of your own that the user should wait for, such as an RPC call whose result changes the rows. Operations can overlap: the data source stays busy until the last one settles. `whileBusy` returns a promise that settles as the operation's does.

The busy display fades in only when the data source has been busy for 300ms, so a quick operation does not make the table flicker. By default it is a Salt `Spinner`. It is shown below the column headers, or over the whole table when `showColumnHeaders` is `false`. The headers can't be clicked while the table is busy either, so the user can't sort or group. `EmptyDisplay` is not shown while the table is busy.

```tsx
/** Stands in for a server operation, such as an RPC call, that takes two seconds. */
const recalculatePrices = () =>
  new Promise<void>((resolve) => setTimeout(resolve, 2000));

export const BusyState = () => {
  const config = useMemo<TableConfig>(
    () => ({ columns, rowSeparators: true }),
    [],
  );
  const dataSource = useStockDataSource();

  const handleClick = () => {
    dataSource.whileBusy(recalculatePrices());
  };

  return (
    <>
      <Button onClick={handleClick}>Recalculate prices</Button>
      <Table config={config} dataSource={dataSource} height={250} width={800} />
    </>
  );
};
```

### Custom busy display

Pass a component as `BusyDisplay` to show something else, for example a message saying what the table is waiting for.

```tsx
const Recalculating = () => (
  <div className="docs-busy-display">
    <Spinner size="small" />
    Recalculating prices…
  </div>
);

export const CustomBusyDisplay = () => {
  // config, dataSource and handleClick as in the example above
  return (
    <>
      <Button onClick={handleClick}>Recalculate prices</Button>
      <Table
        BusyDisplay={Recalculating}
        config={config}
        dataSource={dataSource}
        height={250}
        width={800}
      />
    </>
  );
};
```

### Best practices

- Use `whileBusy` only for an operation that changes what the table shows. For an action that leaves the rows as they are, show progress somewhere else, so the user can keep working.
- Say what the table is waiting for when it may take more than a few seconds, with a `BusyDisplay` such as "Recalculating prices…".

## Headers

### Hiding column headers

Set `showColumnHeaders={false}` to render data rows only. This suits a Table used inside another component, such as a list, a search result panel or a dropdown, where column headers would be clutter.

```tsx
export const NoColumnHeaders = () => {
  const config = useMemo<TableConfig>(
    () => ({ columns: stockColumns.slice(0, 3), columnLayout: "fit" }),
    [],
  );
  const dataSource = useStockDataSource();

  return (
    <Table
      config={config}
      dataSource={dataSource}
      height={200}
      showColumnHeaders={false}
      width={400}
    />
  );
};
```

### Custom header rows

Use `customHeader` to add your own rows below the column headers. They scroll horizontally with the columns. Typical uses are inline filters, a totals row or an "add new row" form. Pass a component, an element, or an array of either. Components receive `BaseRowProps`:

| Prop             | Description                                                                        |
| ---------------- | ---------------------------------------------------------------------------------- |
| `ariaRole`       | The ARIA role for the row element (`"row"`).                                       |
| `ariaRowIndex`   | The `aria-rowindex` for the row, following the column header rows.                 |
| `columns`        | The runtime column descriptors, including each column's current `width`.          |
| `virtualColSpan` | The total width of the columns to the left that are not rendered (horizontal virtualization). Add a spacer of this width before your cells. |

```tsx
const ColumnTypeHeader = ({
  ariaRole,
  ariaRowIndex,
  columns,
  virtualColSpan = 0,
}: BaseRowProps) => (
  <div
    aria-rowindex={ariaRowIndex}
    className="docs-type-header"
    role={ariaRole}
  >
    <div style={{ width: virtualColSpan }} />
    {columns
      .filter((column) => !column.hidden)
      .map((column) => (
        <div
          className="docs-type-header-cell"
          key={column.name}
          role="cell"
          style={{ width: column.width }}
        >
          {column.serverDataType}
        </div>
      ))}
  </div>
);

export const CustomHeader = () => {
  const config = useMemo<TableConfig>(
    () => ({ columns, rowSeparators: true }),
    [],
  );
  const dataSource = useStockDataSource();

  return (
    <Table
      config={config}
      customHeader={ColumnTypeHeader}
      dataSource={dataSource}
      height={300}
      width={800}
    />
  );
};
```

```css
.docs-type-header {
  display: flex;
  height: 20px;
  /* align with data cells, which follow the row selection bookend */
  padding-left: var(--table-selection-bookend-width, 4px);
}

.docs-type-header-cell {
  box-sizing: border-box;
  flex: none;
  padding: 0 var(--vuuTableCell-padding, 8px);
}
```

## Next steps

- Show large datasets and scroll from code in [Loading data](https://finos.github.io/vuu/ui-docs/Docs/Table/LoadingData.md).
- Keep rows fixed above the body with [pinned rows](https://finos.github.io/vuu/ui-docs/Docs/Table/Rows.md#pinned-rows).
- Customize colors, stripes and row styles in [Styling](https://finos.github.io/vuu/ui-docs/Docs/Table/Styling.md).
- See every layout prop in the [API reference](https://finos.github.io/vuu/ui-docs/Docs/Table/ApiReference.md).
