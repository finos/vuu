# Column Filters

`ColumnFilter` edits a filter on one column. It picks a control to suit the type of the column: an input with suggestions, a number input, or a date or time picker.

Pick a currency, or type a price and press Enter:

```tsx
export const OneFilterPerType = () => {
  const dataSource = useInstruments();
  const [message, setMessage] = useState("Nothing committed yet");

  const handleCommit: ColumnFilterCommitHandler = (column, op, value) =>
    setMessage(`${column.name} ${op} ${value}`);

  return (
    <DataSourceProvider dataSource={dataSource}>
      <div className="docs-filter-fields">
        <FormField>
          <FormFieldLabel>Currency</FormFieldLabel>
          <ColumnFilter
            column={currency}
            onCommit={handleCommit}
            table={table}
            variant="pick"
          />
        </FormField>
        <FormField>
          <FormFieldLabel>Price</FormFieldLabel>
          <ColumnFilter column={price} onCommit={handleCommit} />
        </FormField>
        <FormField>
          <FormFieldLabel>Trade date</FormFieldLabel>
          <ColumnFilter column={tradeDate} onCommit={handleCommit} />
        </FormField>
      </div>
      <Text aria-live="polite">{message}</Text>
    </DataSourceProvider>
  );
};
```

The user commits a value by pressing Enter, by moving to another field, or by choosing from a list. `ColumnFilter` then calls `onCommit` with the column, the operator and the value. The value is text, even for a number. Clearing the input commits an empty string.

A number can be typed in full or in short: `1,500`, `1.5k` and `1500` are the same value. If the text isn't a number, the input shows an error and commits nothing.

| Prop                           | Effect                                                                                                    |
| ------------------------------ | --------------------------------------------------------------------------------------------------------- |
| `column`                       | The column to filter. Its `serverDataType` and `type` decide the control.                                 |
| `onCommit`                     | Called when the user commits a value.                                                                     |
| `table`                        | The table to ask for suggestions.                                                                         |
| `variant`                      | `"search"` suggests values as the user types. `"pick"` lists them at once. `"toggle"` shows buttons.      |
| `value`, `defaultValue`        | The value, controlled or not.                                                                             |
| `operator`, `defaultOperator`  | The operator, controlled or not. It's `=` if you give neither.                                            |
| `pattern`                      | For a date or time column, the format of the control. See [Filtering dates and times](https://finos.github.io/vuu/ui-docs/Docs/DateTime/Filtering.md). |

`"pick"` suits a column with a short list of values, such as a currency. Use `"search"` for a long list, such as an instrument.

## Operators

Add `showOperatorPicker` to let the user choose the operator. Type a price, then change the operator to `between-inclusive`:

```tsx
export const ChooseAnOperator = () => {
  const [message, setMessage] = useState("Nothing committed yet");

  return (
    <>
      <FormField style={{ width: 320 }}>
        <FormFieldLabel>Price</FormFieldLabel>
        <ColumnFilter
          column={price}
          defaultOperator=">"
          onCommit={(_column, op, value) =>
            setMessage(
              Array.isArray(value)
                ? `price ${op} ${value[0]} and ${value[1]}`
                : `price ${op} ${value}`,
            )
          }
          operators={["=", ">", "<", "between-inclusive"]}
          showOperatorPicker
        />
      </FormField>
      <Text aria-live="polite">{message}</Text>
    </>
  );
};
```

The picker offers the operators that suit the column:

| Column                   | Operators                                                             |
| ------------------------ | --------------------------------------------------------------------- |
| String                   | `=`, `!=`, `contains`, `starts` and `ends`                            |
| Number, date or time     | `=`, `!=`, `>`, `>=`, `<` and `<=`                                    |
| Boolean                  | `=` and `!=`                                                          |

To offer fewer, or in another order, list them in `operators`. The two range operators, `between` and `between-inclusive`, are offered only if you list them. An operator that doesn't suit the column throws an error, and so does `in`: for several values of one column, use the [filter bar](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterBar.md).

Changing the operator commits the value again if there is one. `onOperatorChange` is called first.

### Ranges

A range has two inputs, and commits both values as an array. `between` leaves out the two ends, and `between-inclusive` includes them.

Either end can be empty, so check for that if you build the filter yourself. [A filter panel](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterPanels.md) does it for you: the first value alone matches exactly that value, and the second alone matches everything below it.

To always show a range, set `defaultOperator="between-inclusive"` and leave out the picker.

## Toggle buttons

For a column with a few values, show them as buttons. Click **Not supported**:

```tsx
export const ToggleValues = () => {
  const dataSource = useInstruments();

  const handleCommit: ColumnFilterCommitHandler = (column, _op, value) => {
    if (value === "") {
      dataSource.clearFilter?.();
    } else {
      dataSource.setFilter?.({
        column: column.name,
        op: "=",
        value: value === "true",
      });
    }
  };

  return (
    <>
      <ColumnFilter
        column={supported}
        labels={["Supported", "Not supported"]}
        onCommit={handleCommit}
        values={[true, false]}
        variant="toggle"
      />
      <Table config={config} dataSource={dataSource} height={280} width={640} />
    </>
  );
};
```

**All** is added for you, and commits an empty string. `labels` gives the text of the other buttons, in the order of `values`. A boolean column needs no `values`.

On a string column, a button is disabled if no row has its value. This takes the current filter into account, and needs the `table` and a `DataSourceProvider`, as suggestions do.

This variant is the `ToggleFilter` component. You can also use that on its own.

## Filters under the column headers

`InlineFilter` is a row with a filter for every column. Pass it to the Table as a `customHeader`, and it lines up with the columns and scrolls with them:

```tsx
export const FiltersUnderTheHeaders = () => {
  const dataSource = useInstruments();

  const inlineFilter = useMemo(
    () => (
      <InlineFilter
        onFilterApplied={(filter: Filter) => dataSource.setFilter?.(filter)}
        onFilterCleared={() => dataSource.clearFilter?.()}
        table={table}
      />
    ),
    [dataSource],
  );

  return (
    <DataSourceProvider dataSource={dataSource}>
      <Table
        config={config}
        customHeader={inlineFilter}
        dataSource={dataSource}
        height={340}
        width={640}
      />
    </DataSourceProvider>
  );
};
```

It joins the columns with `and`, and calls `onFilterApplied` with the whole filter. Each column uses `=`, with no choice of operator.

Keep the element in a `useMemo`, as here, so the Table doesn't get a new header on every render.
