# Import and templates

Users often add rows in bulk from a file: they download a CSV _template_, fill
it in, and _import_ it. `EditableTableContainer` provides both. Each one is
turned on, and configured, with its own prop:

| Prop | Turns on | Value |
| ---- | -------- | ----- |
| `csvTemplate` | Downloading a template: a CSV file with one header row, the columns an import expects. | `true`, or [template options](#template-options) |
| `csvImport` | Importing a CSV file: a dialog in which users choose a file, see any errors, and import its rows. | `true`, or [import options](#import-options) |

Set either, or both. The container then gives you a function for each, to call
from a toolbar button, a menu action or an empty state.

Exporting rows is not part of the container. An export is wanted wherever a
table is shown, not only where it is edited, so it is a feature of the table:
`useCsvExport`, described in [CSV export and upload](https://finos.github.io/vuu/ui-docs/Docs/Table/CsvExportAndUpload.md).
The second example below puts it in the same menu as import.

## The default layout

Without `children`, the container adds a **Download template** and an
**Import** button to its toolbar, for each prop you set:

```tsx
import {
  EditableTableContainer,
  type TableEditorImportOptions,
  type TableEditorTemplateOptions,
} from "@vuu-ui/vuu-table-extras";

const template: TableEditorTemplateOptions = {
  columns: ["id", "description", "quantity", "price"],
  filename: "items-template.csv",
};

const importOptions: TableEditorImportOptions = {
  dialogTitle: "Import items",
};

<EditableTableContainer
  config={config}
  csvImport={importOptions}
  csvTemplate={template}
  dataSource={dataSource}
  showInlineAddRow
/>;
```

Download the template, add a couple of rows to it, and import it.

## The functions

`useTableEditor()`, called anywhere inside the container, returns them with
the rest of the container's state:

| Property | Description |
| -------- | ----------- |
| `downloadTemplate` | `() => Promise<void>`. Downloads the template. Undefined when `csvTemplate` is not set. |
| `importItems` | `() => void`. Opens the import dialog. Undefined when `csvImport` is not set. |
| `isDownloadingTemplate` | True while the template is being prepared, a round trip to the server. |
| `isEditing` | True in edit mode. |

A function is undefined when its prop is not set, so a component can leave out
an action the container doesn't offer.

Outside a container, `useTableEditor()` logs a warning and returns `undefined`.
The `?? {}` in these examples allows for that, so a component such as an empty
state can be shared with pages that don't use `EditableTableContainer`.

Both actions are available in View and Edit mode. In View mode, imported rows
are saved to the table as soon as the user clicks **Import** in the dialog. In
Edit mode, they are added to the open edit session, like rows added by hand:
**Save** saves them with the other edits, and **Cancel** discards them. With
`editModel="direct"` there is no edit session, so the rows are saved at once.
See [What happens by default](#what-happens-by-default),
and [How an import works](#how-an-import-works) for every step.

## Actions in your own layout

An app will usually offer these actions in its own toolbar or menu, and again
in an empty state, shown while the table has no rows. Both call the same
functions. This example has an **Actions** menu with **Import items**,
**Export items** and **Download template**, and an empty state with two of
them:

```tsx
import { Button, Menu, MenuItem, MenuPanel, MenuTrigger } from "@salt-ds/core";
import {
  EditableTable,
  EditableTableContainer,
  EditableTableFooter,
  EditableTableToolbar,
  TableEditorModeToggle,
  useCsvExport,
  useTableEditor,
} from "@vuu-ui/vuu-table-extras";

/** Shown in the table while it has no rows, outside edit mode. */
const NoItems = () => {
  const { downloadTemplate, importItems } = useTableEditor() ?? {};
  return (
    <StackLayout align="center" gap={1}>
      <Text styleAs="h4">No items</Text>
      <Text>Download the template, fill it in and import it.</Text>
      <StackLayout direction="row" gap={1}>
        <Button onClick={downloadTemplate}>Download template</Button>
        <Button appearance="solid" onClick={importItems} sentiment="accented">
          Import items
        </Button>
      </StackLayout>
    </StackLayout>
  );
};

const ActionsMenu = () => {
  const { dataSource, downloadTemplate, importItems } = useTableEditor() ?? {};
  // export is the table's own feature
  const { exportCsv } = useCsvExport({ dataSource, tableConfig: config });
  return (
    <Menu>
      <MenuTrigger>
        <Button>Actions</Button>
      </MenuTrigger>
      <MenuPanel>
        <MenuItem onClick={importItems}>Import items</MenuItem>
        <MenuItem onClick={() => exportCsv({ filename: "items.csv" })}>
          Export items
        </MenuItem>
        <MenuItem onClick={downloadTemplate}>Download template</MenuItem>
      </MenuPanel>
    </Menu>
  );
};

const ItemsTable = () => {
  const { isEditing } = useTableEditor() ?? {};
  return (
    <>
      <EditableTableToolbar>
        <TableEditorModeToggle />
        <ActionsMenu />
      </EditableTableToolbar>
      <EditableTable
        EmptyDisplay={isEditing ? undefined : NoItems}
        config={config}
        showColumnHeadersWhenEmpty
        showInlineAddRow
      />
      <EditableTableFooter />
    </>
  );
};

<EditableTableContainer
  csvImport={importOptions}
  csvTemplate={template}
  dataSource={dataSource}
>
  <ItemsTable />
</EditableTableContainer>;
```

`EmptyDisplay` is rendered inside the table, so it can call `useTableEditor`
itself: it needs no props, and can be defined once, outside your page
component. In edit mode it is left out, so users see the inline add row
instead.

## Ready-made buttons

`TableEditorTemplateButton` and `TableEditorImportButton` are Salt `Button`s
that call the functions. `TableEditorTemplateButton` is disabled while the
template is being prepared. Their
labels default to "Download template" and "Import"; pass `children` to change
them, and any other `Button` prop:

```tsx
<EditableTableContainer
  csvImport={importOptions}
  csvTemplate={template}
  dataSource={dataSource}
>
  <EditableTableToolbar>
    <TableEditorModeToggle />
    <TableEditorTemplateButton />
    <TableEditorImportButton>Import items</TableEditorImportButton>
  </EditableTableToolbar>
  <EditableTable config={config} showInlineAddRow />
  <EditableTableFooter />
</EditableTableContainer>
```

## Template options

`csvTemplate` takes the options of `exportCsvTemplate`
(`TableEditorTemplateOptions`). With `true`, the template has every column of
the table.

| Option | Default | Description |
| ------ | ------- | ----------- |
| `filename` | `"template.csv"` | The name of the file. |
| `columns` | Every column of the table | The columns of the template, in order. Pass `ColumnDescriptor`s to use their `label` as the header. |
| `excludeColumns` | | Columns to leave out. `vuuMsg`, `vuuAction` and `vuuRowNum` are always left out, and so is the key when the import has `serverGeneratedKey`. |
| `headerMapping` | | Header names for the columns: a map from header name to column name, the same map the import takes. See [Header names](#header-names). |
| `overrides` | | The session table the template is made from, when the table users import into differs from the one they see. See [Matching the template and the import](#matching-the-template-and-the-import). |
| `timeout` | `10_000` | Milliseconds to wait for the server. `0` waits for ever. |
| `onError` | Logged to the console | Called if the template can't be made. |
| `onSuccess` | | Called once the download has started. |

## Import options

`csvImport` takes the options of `CsvUpload` (`TableEditorImportOptions`).
With `true`, a file is checked against the table's own schema.

| Option | Default | Description |
| ------ | ------- | ----------- |
| `dialogTitle` | `"Import CSV"` | The title of the import dialog. |
| `serverGeneratedKey` | `false` | `true` when the server generates the key of each row, so users don't provide it. See [Keys generated by the server](#keys-generated-by-the-server). |
| `importSchema` | The table's schema | The schema a file is checked against, when the import table differs from the table users see. Pass a stable reference. |
| `importTable` | | The table imported into, when it differs. Its schema is fetched if `importSchema` is not given. |
| `validators` | | A function per column, `(value, columnName, row) => boolean \| string`. Return `true` to accept the value, or a message to reject it. Rejected rows are listed in the dialog, and Import stays disabled. |
| `headerMapping` | | Maps the file's header names to column names: a map, or a function. |
| `customHeaders` | | Column names to use instead of the file's header row. |
| `hasHeaderRow` | `true` | `false` when the file has no header row; give `customHeaders`. |
| `parseOptions` | | How the file is parsed, e.g. `requireQuotedValues`. |
| `maxRows` | `10_000` | The most rows a file may have. |
| `rowDefaults` | The container's `rowDefaults` | Values for columns a file leaves out. |
| `onImported` | | Called with the imported rows, after they are saved. |
| `onError` | | Called when the file or the import fails, with what went wrong. The dialog shows the errors either way. |

## Header names

By default the headers in the file are the table's column names. To use other
names, give the template and the import the same `headerMapping`, a map from
the header in the file to the column of the table:

```tsx
// header in the file -> column of the table
const headerMapping = {
  "Item Id": "id",
  "Item Description": "description",
  Qty: "quantity",
  "Unit Price": "price",
};

const template: TableEditorTemplateOptions = {
  columns: ["id", "description", "quantity", "price"],
  filename: "items-template.csv",
  headerMapping,
};

const importOptions: TableEditorImportOptions = {
  dialogTitle: "Import items",
  headerMapping,
};

<EditableTableContainer
  config={config}
  csvImport={importOptions}
  csvTemplate={template}
  dataSource={dataSource}
  showInlineAddRow
/>;
```

- `columns` takes the table's column names, not the headers. It sets which
  columns are in the template, and their order.
- Share a map, not a function: the template calls a function with a column
  name, and the import calls it with a header.
- If `columns` has `ColumnDescriptor`s, the template uses each `label` as the
  header. The import does not read the labels, so give it a `headerMapping`
  for each label that differs from the column name.

## Keys generated by the server

An imported file must include the table's key column. When users don't provide
the key, because the server generates it, set `serverGeneratedKey`:

```tsx
const importOptions: TableEditorImportOptions = {
  dialogTitle: "Import items",
  serverGeneratedKey: true,
};

<EditableTableContainer
  config={config}
  csvImport={importOptions}
  csvTemplate
  dataSource={dataSource}
/>;
```

The file no longer needs the key, and the template leaves it out. Rows are sent
to the server without one, so your import service must create it. If a file does
have the key column, its values are sent.

## Matching the template and the import

A template is only useful if the file it becomes imports without errors. Keep
the two in step:

- Give the template the columns the import needs: the key, unless the server
  generates it, and every column that must have a value. Leave out columns the
  server fills in.
- Use the same `headerMapping` for both, if the headers are not the column
  names. See [Header names](#header-names).

When rows are imported into a different table from the one users see (see
[Divergent edit tables](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/DivergentEditTables.md)), the template comes
from that table too, through `overrides`, and the import is checked against
its schema:

```tsx
const limitsTemplate: TableEditorTemplateOptions = {
  filename: "limits-template.csv",
  overrides: {
    columns: LIMIT_DEFINITION_COLUMNS,
    sessionTableName: "import-limitDefinitions",
  },
};

const limitsImport: TableEditorImportOptions = {
  dialogTitle: "Import limits",
  importSchema: limitsImportSchema,
  validators: limitsCsvValidators,
};

<EditableTableContainer
  csvImport={limitsImport}
  csvTemplate={limitsTemplate}
  dataSource={dataSource}
>
  …
</EditableTableContainer>;
```

The Trader limits example (Data editing › Trader limits) is configured this
way, and shows the empty state with both actions.

## What happens by default

With `csvImport` set to `true`, and no other options:

| | Default |
| - | ------- |
| Headers | The first line has the names of the table's columns, in any order. Columns can be left out, except the key. |
| Unknown columns | The file is rejected. |
| Values | Each is checked against its column's data type. Nothing else is checked in the browser. |
| Blank cells | Left out of the row, so the container's `rowDefaults` apply. |
| Size | Up to 10,000 rows. |
| Errors | Listed in the dialog. If there are any, nothing in the file can be imported. |
| Saving | All the rows are sent to be saved when the user clicks **Import**, not one at a time. |
| While editing | Rows are added to the edit session, to be saved or cancelled with it. |

What happens to the rows after that is up to the server. Vuu manages the
```ts
class ItemsModule extends VuuModule<"items"> {
  #nextKey = 1;

  protected createRowKey() {
    return `ITEM-${this.#nextKey++}`;
  }
}
```
```scala
SessionTableDef(
  name = "import-items",
  keyField = VuuRowNum,
  customColumns = itemColumns ++ new ColumnBuilder().addString(VuuRowNum).build()
)
```
