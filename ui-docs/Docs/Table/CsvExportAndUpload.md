# CSV export and upload

Users can take a table's rows away as a CSV file, and bring rows in from one. Both are in `@vuu-ui/vuu-table-extras`.

Both use a [session table](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/SessionTables.md), a temporary copy on the server. The server table must support them, and `ArrayDataSource` can't upload.

## Export

`useCsvExport` gives you a function that downloads the rows. Pass it the Table's `config`, and the file has the same columns, order, labels and number formats as the Table:

```tsx
const { columns, table } = getSchema("instruments");

const config: TableConfig = {
  columns: [
    { name: "ric", label: "RIC", serverDataType: "string" },
    {
      name: "description",
      label: "Description",
      serverDataType: "string",
      width: 180,
    },
    { name: "currency", label: "Currency", serverDataType: "string" },
    { name: "lotSize", label: "Lot size", serverDataType: "int" },
  ],
  rowSeparators: true,
};

const useInstruments = () => {
  const { VuuDataSource } = useData();
  return useMemo(
    () => new VuuDataSource({ columns: columns.map(toColumnName), table }),
    [VuuDataSource],
  );
};

export const Export = () => {
  const dataSource = useInstruments();
  const { error, exportCsv, isExporting } = useCsvExport({
    dataSource,
    tableConfig: config,
  });

  return (
    <>
      <FlowLayout gap={1}>
        <Button
          disabled={isExporting}
          onClick={() =>
            exportCsv({ filename: "instruments.csv", maxRows: 50_000 })
          }
        >
          Export all
        </Button>
        <Button
          disabled={isExporting}
          onClick={() =>
            exportCsv({ copyOption: "Selected", filename: "selected.csv" })
          }
        >
          Export selected
        </Button>
      </FlowLayout>
      <Table
        config={config}
        dataSource={dataSource}
        height={280}
        selectionModel="checkbox"
        width={560}
      />
      <div aria-live="polite">{error?.message}</div>
    </>
  );
};
```

The main options of `exportCsv`:

| Option           | Default        | Effect                                                              |
| ---------------- | -------------- | ------------------------------------------------------------------- |
| `filename`       | `"export.csv"` | The name of the file.                                               |
| `copyOption`     | `"All"`        | `"Selected"` exports only the selected rows.                        |
| `columns`        | from `config`  | The columns to export, by name or as column descriptors.            |
| `excludeColumns` | none           | Columns to leave out.                                               |
| `maxRows`        | `10000`        | The export fails if there are more rows than this.                  |
| `timeout`        | `30000`        | How long to wait for the rows, in milliseconds. `0` waits forever.  |

The rows are collected in the browser before the file is written, so raise `maxRows` with care. For very large exports, use a service on the server.

If an export fails, `error` says why, and `onError` is called. Show the user one or the other.

`exportToCsv(dataSource, options)` does the same without a hook.

### Columns in the file

Hidden and system columns are left out, and so are [client columns](https://finos.github.io/vuu/ui-docs/Docs/Table/CellRenderers.md#values-from-several-columns), such as a column of buttons. Change this on the column:

- **exportable**: `false` leaves the column out.
- **exportFormatter**: a function that receives the value and the row, and returns the text to write. It also gives a client column a value to export.

```ts
const columns: ExportColumnDescriptor[] = [
  { name: "ric", label: "RIC" },
  {
    name: "notional",
    label: "Notional",
    source: "client",
    exportFormatter: (_, row) =>
      String((row.price as number) * (row.quantity as number)),
  },
];
```

A function can't be saved as JSON, so keep `exportFormatter` out of a configuration that you save and restore.

## Upload

`CsvUpload` is a dialog that reads a file, checks it, and adds its rows to the table. For an editable table, `EditableTableContainer` sets this up for you, with a template download beside it: see [Import and templates](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/ImportAndTemplates.md).

Download the template, fill in a row or two, and upload it:

```tsx
export const Upload = () => {
  const dataSource = useInstruments();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const { exportTemplate } = useCsvExport({ dataSource, tableConfig: config });

  const handleImported = useCallback(
    ({ tableData }: CsvUploadImportedResult) =>
      setMessage(`Imported ${tableData.rows.length} rows`),
    [],
  );

  return (
    <>
      <FlowLayout gap={1}>
        <Button
          onClick={() => exportTemplate({ filename: "instruments-template.csv" })}
        >
          Download template
        </Button>
        <Button onClick={() => setOpen(true)}>Upload CSV</Button>
      </FlowLayout>
      <Table
        config={config}
        dataSource={dataSource}
        height={280}
        width={560}
      />
      <div aria-live="polite">{message}</div>
      <CsvUpload
        dataSource={dataSource}
        dialogTitle="Upload instruments"
        headerMapping={{
          RIC: "ric",
          Description: "description",
          Currency: "currency",
          "Lot size": "lotSize",
        }}
        onCancel={() => setOpen(false)}
        onClose={() => setOpen(false)}
        onImported={handleImported}
        open={open}
      />
    </>
  );
};
```

The upload goes through these steps:

1. The user chooses or drops a file.
2. The browser checks it against the table's schema.
3. The rows go straight into a session table, where the server can check them too.
4. The user presses **Import**, and the rows are saved to the table. If they cancel, nothing is saved.

**Import** stays disabled while there are errors, so a file with errors is not imported.

[How an import works](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/ImportAndTemplates.md#how-an-import-works) describes each step in full, and what the server must provide.

### Matching the columns

The names in the header row must be columns of the table. When users see labels, use `headerMapping` to turn each label into a column name. The template in the example has labels for headers, because `useCsvExport` was given the Table's `config`.

The file must include the table's key column, unless the server generates the keys: then set `serverGeneratedKey`. For a file with no header row, set `hasHeaderRow={false}` and give the names in `customHeaders`.

### Checking the values

Every value is checked against its column's data type. Add your own checks with `validators`. Return `true` if the value is good, or a message if it isn't:

```tsx
<CsvUpload
  dataSource={dataSource}
  validators={{
    lotSize: (value) => Number(value) > 0 || "Lot size must be more than 0",
  }}
/>
```

These checks help the user, but they don't protect the data. The server must make its own.

### Other options

| Prop          | Effect                                                                              |
| ------------- | ----------------------------------------------------------------------------------- |
| `maxRows`     | The most rows a file can have. The default is 10,000.                               |
| `rowDefaults` | Values for columns that aren't in the file.                                         |
| `importMode`  | `"preview"` passes the rows to `onPreview` before they are saved, so users can check or edit them. `DataUploadPreview` shows them in a table. |
| `importTable` | Loads into a table with its own schema, not the one the user is viewing.            |
| `embedded`    | Leaves out the dialog, to put the upload in one of your own.                        |

`useCsvUpload` has all of this with no user interface, for when you design your own.

### Best practices

- Offer a template beside the upload button. Most failed uploads are caused by wrong column names.
- Say how many rows were imported. The new rows may be out of view.
- Handle `onError` and log it, so you can see what users struggle with.

## Next steps

- Learn how a session table works in [Session tables](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/SessionTables.md).
- Add and change rows by hand in the [Data editing guide](https://finos.github.io/vuu/ui-docs/Docs/DataEditing.md).
- See more in the [Table examples](https://finos.github.io/vuu/ui-docs/Table.md), under **Import export**.
