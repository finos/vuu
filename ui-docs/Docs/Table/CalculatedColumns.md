# Calculated columns

Users can add their own columns to a table, worked out from the others: a notional from price and quantity, or a flag for large orders. The Vuu server does the calculation, so these columns sort, filter and update like any other.

This page covers the user interface. For the definition itself, and every function an expression can use, see [Calculated columns](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/CalculatedColumns.md) in Vuu concepts.

> Calculated columns need a Vuu server. Local data sources and the test modules accept the column but don't calculate it.

## In the settings panel

The simplest way is the [settings panel](https://finos.github.io/vuu/ui-docs/Docs/Table/ColumnSettings.md#table-and-column-settings). Set `allowCreateCalculatedColumn`, and the **Table columns** tab shows a **Create calculated column** button:

```tsx
<TabbedTableConfigPanel
  allowCreateCalculatedColumn
  columnModel={columnModel}
  config={tableConfig}
  onDisplayAttributeChange={onTableDisplayAttributeChange}
  vuuTable={schema.table}
/>
```

The button opens the expression editor in a dialog, so there must be a `ModalProvider` above the panel. When the user saves, [`useTableConfig`](https://finos.github.io/vuu/ui-docs/Docs/Table/ColumnSettings.md#usetableconfig) adds the column to both the Table and the data source.

`TabbedTableSettingsAction` and `TableColumnsAction`, the buttons that open the panel, take the same prop.

To change a calculated column, the user selects it on the **Table columns** tab, then clicks its name on the **Column settings** tab.

> **Known limitation.** Saving a changed expression updates the Table but not the columns the data source subscribes to, so the column may stop showing values. Until this is fixed, users should remove the column and create it again.

## On its own

`CalculatedColumnPanel` is the editor without the dialog. Use it to put the editor in your own screen:

```tsx
const { columns, table } = getSchema("parentOrders");

const notional: ColumnDescriptor = {
  name: "notional:double:=price*quantity",
  serverDataType: "double",
};

export const ExpressionEditor = () => {
  const [column, setColumn] = useState(notional);
  const [added, setAdded] = useState("");
  const columnModel = useMemo(() => new ColumnModel(columns, columns), []);

  const addColumn = () => {
    columnModel.addColumn(column);
    setAdded(`Added ${column.name}`);
  };

  return (
    <>
      <CalculatedColumnPanel
        column={notional}
        columnModel={columnModel}
        onChangeColumn={setColumn}
        vuuTable={table}
      />
      <Button onClick={addColumn}>Add column</Button>
      <div aria-live="polite">{added}</div>
    </>
  );
};
```

- `column` is the starting point. For a new column, pass `{ name: "::", serverDataType: "string" }`.
- `onChangeColumn` is called with the whole column on every change, including while the expression is incomplete. Keep the latest, and use it when the user saves.
- `columnModel` supplies the column names to suggest, and `vuuTable` the values.
- `columnModel.addColumn(column)` adds the result to the table, when the model comes from `useTableConfig`.

## Showing the result

A calculated column is an ordinary column with a long name. Give it a `label` and format it like any other:

```ts
const notional: ColumnDescriptor = {
  name: "notional:double:=price*quantity",
  label: "Notional",
  serverDataType: "double",
  type: { name: "number", formatting: { decimals: 0 } },
};
```

Without a label, the header shows the first part of the name, `notional`.

The definition is the column's name, so it is saved with the Table's configuration. See [Saving the user's choices](https://finos.github.io/vuu/ui-docs/Docs/Table/ColumnSettings.md#saving-the-users-choices).

### Best practices

- Offer calculated columns to users who know the data. For everyone else, add the useful ones to the table's `config` yourself.
- Choose the type that matches the result. A number typed as `string` sorts as text.
- If every user adds the same column, ask for it on the server table instead.

## Next steps

- Read what an [expression](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/CalculatedColumns.md#expressions) can contain.
- Work out a value in the browser, for display only, with a [client column](https://finos.github.io/vuu/ui-docs/Docs/Table/CellRenderers.md#values-from-several-columns).
- See more in the [Table examples](https://finos.github.io/vuu/ui-docs/Table.md), under **Columns**.
