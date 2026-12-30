# Pickers

For a short list of fixed choices, use a Salt `Dropdown` or `ComboBox`. Use these when the user chooses several things and their order matters, or when the choices are the rows of a table.

| Picker        | The user picks                         | Where the choices come from |
| ------------- | -------------------------------------- | --------------------------- |
| `ItemPicker`  | Several items, in order                | An array                    |
| `TablePicker` | One row, from a table in a dropdown    | A Vuu table                 |
| `TableSearch` | A row, from a table that stays on view | A Vuu table                 |

## Picking items

Add a market, remove one, then drag one by its handle:

```tsx
const markets: ItemDescriptor[] = [
  { name: "XAMS", label: "Amsterdam" },
  { name: "XETR", label: "Frankfurt" },
  { name: "XLON", label: "London" },
  { name: "XMIL", label: "Milan" },
  { name: "XNYS", label: "New York" },
  { name: "XPAR", label: "Paris" },
];

export const PickMarkets = () => {
  const [selected, setSelected] = useState(markets.slice(1, 3));
  return (
    <>
      <ItemPicker
        allItems={markets}
        itemTypeName="market"
        maxSelections={4}
        onSelectedItemsChange={(items) => setSelected([...items])}
        selectedItems={selected}
        style={{ height: 360, width: 300 }}
      />
      <Text aria-live="polite">
        {selected.map(({ name }) => name).join(", ") || "No markets"}
      </Text>
    </>
  );
};
```

Each item needs a `name`, and can have a `label` to show instead. You keep the selected items and pass them back, so the picker always shows what your app has.

| Prop                                             | Effect                                                                                  |
| ------------------------------------------------ | --------------------------------------------------------------------------------------- |
| `allItems`                                       | Every item, selected or not.                                                            |
| `selectedItems`, `onSelectedItemsChange`         | The selected ones, in order, and the function to call when they change.                 |
| `itemTypeName`                                   | What an item is called, in the singular. It's used in the headings and the search box.  |
| `maxSelections`                                  | The most items the user can select.                                                     |

Don't pass more `selectedItems` than `maxSelections`: the picker throws an error.

With the keyboard, move to a handle and press Space to pick the item up. Move it with the arrow keys, and press Space again to drop it.

The picker moves the focus to its search box when it appears. That suits a panel or a dialog the user has just opened, but not a page where it's one control among many.

For the columns of a table, use the `ColumnPicker` in `@vuu-ui/vuu-table-extras`, which knows about a table's settings. See [Column settings](https://finos.github.io/vuu/ui-docs/Docs/Table/ColumnSettings.md). `@vuu-ui/vuu-ui-controls` has a control with the same name, but it isn't the one to use.

## Picking a row from a table

`TablePicker` and `TableSearch` come from `@vuu-ui/vuu-table-extras`.

`TablePicker` is an input that opens a table. Type `AA`, then press Down Arrow:

```tsx
const schema = getSchema("instruments");

const pickerConfig: TableConfig = {
  columns: [{ name: "ric", width: 90 }, { name: "description" }],
};

const getInstrumentText = ({ description, ric }: DataRow) =>
  `${ric} ${description}`;

export const PickAnInstrument = () => {
  const [ric, setRic] = useState("");
  const handleSelect: TableRowSelectHandler = (row) =>
    setRic(row ? `${row.ric}` : "");

  return (
    <>
      <TablePicker
        onSelect={handleSelect}
        rowToString={getInstrumentText}
        schema={schema}
        searchColumns={["ric"]}
        style={{ width: 320 }}
        TableProps={{ config: pickerConfig }}
      />
      <Text aria-live="polite">{ric || "Nothing picked"}</Text>
    </>
  );
};
```

| Prop            | Effect                                                                                            |
| --------------- | ------------------------------------------------------------------------------------------------- |
| `schema`        | The table to pick from. The picker creates its own data source.                                   |
| `searchColumns` | The columns to search. The default is every text column.                                          |
| `rowToString`   | The text to show in the input for the picked row.                                                 |
| `onSelect`      | Called with the row.                                                                              |
| `TableProps`    | Props for the table, such as the columns to show.                                                 |

It finds rows where a search column **starts with** what the user typed.

## Searching a table

`TableSearch` is a search box above a table, for when there's room to show the rows all the time:

```tsx
const searchConfig: TableConfig = {
  columnLayout: "fit",
  columns: [{ name: "description" }, { name: "currency", width: 80 }],
};

export const SearchInstruments = () => {
  const { VuuDataSource } = useData();
  const [ric, setRic] = useState("");
  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: ["ric", "description", "currency"],
        table: schema.table,
      }),
    [VuuDataSource],
  );

  return (
    <>
      <TableSearch
        baseFilter='currency = "EUR"'
        placeHolder="Find an instrument"
        searchColumns={["description", "ric"]}
        style={{ height: 320, width: 320 }}
        TableProps={{
          config: searchConfig,
          dataSource,
          onSelect: (row) => setRic(row ? `${row.ric}` : ""),
          selectionModel: "single",
        }}
      />
      <Text aria-live="polite">{ric || "Nothing picked"}</Text>
    </>
  );
};
```

| Prop            | Effect                                                                                            |
| --------------- | ------------------------------------------------------------------------------------------------- |
| `searchColumns` | The columns to search.                                                                            |
| `baseFilter`    | A filter that always applies, as well as the search. Here it keeps only instruments in euros.     |
| `placeHolder`   | The hint in the search box. Note the capital H.                                                   |
| `autoFocus`     | Moves the focus to the search box when it appears.                                                |
| `TableProps`    | Props for the table. They need a `config` and a `dataSource`.                                     |

It finds rows where a search column **contains** what the user typed.

The search works by setting the filter on the data source you pass. So give it a data source of its own, not one that another table uses, and use `baseFilter` for any filter you need.

### Best practices

- Search the columns users know things by. For instruments, that's the code and the description, not an internal id.
- Include the columns you search, and the ones you read in `onSelect`, in the data source.
- Show two or three columns, enough to tell similar rows apart.
- Set the height of `ItemPicker` and `TableSearch`, as the examples do. They scroll inside it.

## Next steps

- [Arrange controls in panes and toolbars](https://finos.github.io/vuu/ui-docs/Docs/Controls/Containers.md).
- [Learn the filter language](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterLanguage.md), for `baseFilter`.
