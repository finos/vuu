# CsvUpload Component

The `CsvUpload` component provides a dialog-based workflow for uploading, validating, and importing a CSV file into a Vuu table via RPC. It manages a server-side edit session throughout the process and exposes a lifecycle callback API so consumers can track and react to each phase.

See [CSV Export](../csv-export/README.md) for the counterpart utilities that export a table to CSV.

---

## Usage

```tsx
import { CsvUpload } from "@vuu-ui/vuu-table-extras";

<CsvUpload
  dataSource={dataSource}
  maxRows={25000}
  open={dialogOpen}
  onCancel={handleCancel}
  onClose={handleClose}
  onProcessingStarted={handleProcessingStarted}
  onImportSessionReady={handleImportSessionReady}
  onImportSessionEnded={handleImportSessionEnded}
  onImported={handleImported}
  onError={handleError}
/>
```

---

## Props

| Prop | Type | Description |
|---|---|---|
| `dataSource` | `DataSource` | **Required.** The Vuu data source for the target table. Must be subscribed (`status: "subscribed"`) and support `createSessionDataSource` (used internally with `sessionType: "import"`), `addRow`, and `endEditSession`. |
| `importSchema` | `TableSchema \| ImportTableSchema` | Schema of the import table, where it differs from the target table. Used to validate the CSV and to determine the session datasource columns. Column definitions in `ImportTableSchema` can explicitly declare some fields as `required: true`. If omitted and `importTable` is provided, the schema is fetched via `getTableSchema`. Pass a stable reference. See [Importing into a separate table](#importing-into-a-separate-table). |
| `importTable` | `VuuTable` | The import table, where it differs from the target table. Used to resolve `importSchema` when that is not supplied, and to validate the module of the session table returned by the server. |
| `embedded` | `boolean` | Renders the upload content and actions without its own `Dialog`, for use inside an existing modal. Defaults to `false`. |
| `importMode` | `"direct" \| "preview"` | Both modes create and populate an `EditSession`. `"direct"` commits it when Import is pressed; `"preview"` returns the live session through `onPreview` so the caller can edit or delete rows before ending it. Defaults to `"direct"`. |
| `maxRows` | `number` | Maximum number of data rows permitted in the CSV. Defaults to `10000`. |
| `open` | `boolean` | Controls dialog open state. When provided the component is fully controlled; when omitted it manages open state internally. |
| `dialogTitle` | `string` | Dialog header text. Defaults to `"Import CSV"`. |
| `customHeaders` | `string[]` | Optional custom column headers to use instead of reading headers from the CSV file. |
| `hasHeaderRow` | `boolean` | Whether the CSV file contains a header row. Defaults to `true`. When `false` and `customHeaders` is provided, line 0 is treated as data. |
| `headerMapping` | `Record<string, string> \| ((header: string) => string)` | Optional mapping or transform function from CSV header names to target table schema column names. |
| `serverGeneratedKey` | `boolean` | Set when the server generates the key of each imported row: the CSV does not need the table's key column. Defaults to `false`. |
| `parseOptions` | `CsvParseOptions` | Options passed to the CSV parser (see [Parse Options](#parse-options)). |
| `onProcessingStarted` | `() => void` | Fired when a file starts being parsed and validated. |
| `onImportSessionReady` | `(dataSource: DataSource) => void` | Fired when the server-side session is fully hydrated and a session `DataSource` is available for preview. |
| `onImportSessionEnded` | `(result: CsvUploadSessionEndResult) => void` | Fired when the import session closes, whether by import, cancel, or failure. |
| `onImported` | `(result: CsvUploadImportedResult) => void` | Fired after a successful import. |
| `onPreview` | `(result: CsvUploadPreviewResult) => void \| Promise<void>` | In preview mode, fired when Import is pressed with the populated `EditSession`, session datasource, and normalized table data. The dialog waits for a returned promise, and shows the error if it rejects. |
| `onError` | `(result: CsvUploadErrorResult \| undefined) => void` | Fired when any error occurs. Called with `undefined` to clear a previous error. |
| `onCancel` | `() => void` | Fired when the Cancel button is clicked. |
| `onClose` | `() => void` | Fired after a successful import completes (i.e. the Import button was clicked and the session committed). |
| `children` | `ReactNode` | Optional children rendered inside the dialog content area, below the drop zone. Typically used to display a read-only error table — see [Displaying validation errors](#displaying-validation-errors). |

---

## Headless Hook (`useCsvUpload`)

For custom upload interfaces that do not use the default `<CsvUpload />` dialog, use the headless hook directly:

```tsx
import { useCsvUpload } from "@vuu-ui/vuu-table-extras";

const {
  canImport,
  cancelImport,
  importData,
  isImporting,
  isProcessingFile,
  onDrop,
  onTriggerChange,
  sessionTable,
  schema,
  validation,
  error,
} = useCsvUpload({
  dataSource,
  importMode: "direct",
  onImported: handleImported,
  onError: handleError,
});
```

### Hook Return Values

| Property | Type | Description |
|---|---|---|
| `canImport` | `boolean` | `true` when the CSV passed validation, rows were staged without server errors, and the import can be committed. |
| `cancelImport` | `() => Promise<void>` | Discards the current staged session and resets upload state. |
| `importData` | `() => Promise<boolean>` | Commits the staged session (in `"direct"` mode) or triggers `onPreview` (in `"preview"` mode). |
| `isImporting` | `boolean` | `true` while the import commit is in progress. |
| `isProcessingFile` | `boolean` | `true` while parsing the CSV and staging rows in the session table. |
| `onDrop` | `(event, files) => void` | Event handler for file drop zones. |
| `onTriggerChange` | `(event, files) => void` | Event handler for file input elements. |
| `sessionTable` | `VuuTable \| undefined` | The active server session table descriptor. |
| `schema` | `TableSchema \| undefined` | The active validation schema. |
| `validation` | `CsvValidationResult \| undefined` | Current CSV validation state and parsed rows. |
| `error` | `CsvUploadErrorResult \| undefined` | Active error details (schema, validation, or import error). |

---

## Lifecycle & Phases

The component progresses through the following phases. Use the `CsvUploadPhase` type to track state in the consuming component.

```ts
export type CsvUploadPhase =
  | "idle"
  | "processing"
  | "preview-ready"
  | "importing"
  | "imported"
  | "failed";
```

### Phase flow

```
idle
 │
 │  user drops or selects a file
 ▼
processing          ← onProcessingStarted()
 │
 ├─ parse / schema / client validation errors ──► failed   ← onError({ errors })
 │
 ▼
preview-ready       ← onImportSessionReady(sessionDataSource)
 │
 │  user clicks Import
 ▼
importing
 │
 ├─ RPC import error ──► failed                           ← onError({ errors })
 │
 ▼
imported            ← onImportSessionEnded({ reason: "saved" })
                    ← onImported(result)
                    ← onClose()
```

If the user cancels at any point:
- `onCancel()` is called.
- `onImportSessionEnded({ reason: "discarded" })` fires if a session was open.
- Phase returns to `idle`.

### Callbacks reference

| Callback | Phase transition | Notes |
|---|---|---|
| `onProcessingStarted` | `→ processing` | Fires before parsing begins. No data available yet. |
| `onImportSessionReady` | `→ preview-ready` | Provides the populated session `DataSource`. |
| `onImportSessionEnded` | `→ imported` or `→ idle` | `reason` is `"saved"` on successful import, `"discarded"` on cancel, `"failed"` on error. `sessionTable` contains the Vuu session table reference. |
| `onImported` | `→ imported` | Provides normalized `tableData`. |
| `onError` | `→ failed` | See [Error Types](#error-types) below. |
| `onClose` | `→ imported` | The import succeeded and the dialog is closing. |
| `onCancel` | `→ idle` | User cancelled. |

---

## Error Types

`onError` receives a `CsvUploadErrorResult`:

```ts
type CsvUploadErrorResult = {
  errors: CsvUploadErrors;
};

type CsvUploadErrors = {
  schemaError?: CsvUploadError;      // CSV columns don't match table schema
  validationError?: CsvUploadError;  // Parse-level or row-level validation failure
  importError?: CsvUploadError;      // Network/RPC failure during row insertion or session commit
};

type CsvUploadError = {
  message: string;
  source: "schema" | "validation" | "import";
  parseError?: CsvParseError;
  validationError?: CsvValidationStructuredError;
};
```

Only one of `schemaError`, `validationError`, or `importError` is populated per `onError` call.

### Error maps

Errors are structured using two-level maps:

```ts
type CsvErrorMap<TError extends string> = {
  fileErrors: Record<string, TError[]>;   // keyed by column name; file-level errors (header row)
  rowErrors:  Record<number, Record<string, TError[]>>;  // keyed by 0-based row number (where row 1 is the first data row) → column name
};
```

#### Parse error codes (`CsvParseErrorEnum`)

| Code | Meaning |
|---|---|
| `EMPTY_FILE` | The file contains no content or has no data rows. |
| `INVALID_SEPARATOR` | Separator could not be detected. |
| `INVALID_FORMAT` | General CSV format violation. |
| `UNQUOTED_VALUE` | A value contains a delimiter but is not quoted (when `requireQuotedValues` is set). |
| `EMPTY_HEADER_COLUMN` | A header cell is blank. |
| `DUPLICATE_HEADER_COLUMN` | Two or more header cells share the same name. |
| `ROW_COLUMN_COUNT_MISMATCH` | A data row has a different number of columns than the header. |

#### Schema/validation error codes (`CsvValidationErrorEnum`)

| Code | Meaning |
|---|---|
| `MISSING_KEY_COLUMN` | The CSV does not contain the table's key column (internal/staging key columns such as `vuuRowNum` are exempt and generated automatically). Not raised with `serverGeneratedKey`. Reported as a `fileError`. |
| `UNKNOWN_COLUMN` | A CSV column has no matching column in the table schema. Reported as a `fileError`. |
| `MAX_ROWS_EXCEEDED` | The CSV contains more rows than the `maxRows` limit. Reported as a `fileError`. |
| `REQUIRED_FIELD_MISSING` | A required column cell is empty. Reported as a `rowError`. |
| `TYPE_MISMATCH` | A cell value cannot be coerced to the column's server data type. Reported as a `rowError`. |

## Parse Options

```ts
type CsvParseOptions = {
  requireQuotedValues?: boolean;
  // When true, any value containing the delimiter must be quoted or
  // the row is rejected with UNQUOTED_VALUE.
  customHeaders?: string[];
  // Optional custom header columns to use.
  hasHeaderRow?: boolean;
  // Whether the CSV file contains a header row. Defaults to true.
};
```

---

## Custom Headers and Header Mapping

If the CSV does not contain a header row, or if the CSV columns use external / display names that differ from schema column names, you can provide `customHeaders`, `hasHeaderRow`, and/or `headerMapping`:

### Headerless CSV

When uploading a CSV without a header row where all lines are data:

```tsx
<CsvUpload
  dataSource={dataSource}
  customHeaders={["id", "name", "price"]}
  hasHeaderRow={false}
  onImported={handleImported}
/>
```

### Header Mapping

When uploading a CSV with column names that need to be mapped to internal schema columns:

```tsx
<CsvUpload
  dataSource={dataSource}
  headerMapping={{
    "Identifier": "id",
    "Description": "name",
    "Unit Price": "price",
  }}
  onImported={handleImported}
/>
```

After headers are resolved or mapped, they are automatically validated against `tableSchema` (or `importSchema`), ensuring:
- All resolved columns exist in the table schema (raising `UNKNOWN_COLUMN` if invalid).
- The table key column is present (raising `MISSING_KEY_COLUMN` if missing), unless `serverGeneratedKey` is set.
- Data cells are coerced and validated according to the schema's column definitions.

---

## Custom Column Validators

You can supply individual validation hooks per column under the `validators` prop key.

```ts
export type CsvColumnValidator = (
  value: string,
  columnName: string,
  row: Record<string, string>
) => boolean | string;
```

If a validator function returns a string, that string is reported as a custom validation failure error message to the user. Returning `false` reports a generic validation error message.

### Example

```tsx
const customValidators = {
  price: (val: string) => {
    if (Number(val) < 0) {
      return "Price cannot be negative.";
    }
    return true;
  },
  name: (val: string, col: string, row: Record<string, string>) => {
    if (row.id === "special" && val !== "Special Name") {
      return "Special ID requires Name to be 'Special Name'.";
    }
    return true;
  }
};

<CsvUpload
  dataSource={dataSource}
  validators={customValidators}
/>
```

---

## Import session table columns

When the component opens a session for CSV import it requests a session table of type `"import"`. As well as the imported columns, that table has two more. `vuuMsg` is one of the default columns Vuu adds to every table; `vuuRowNum` must be in the session table's definition:

| Column | Type | Purpose |
|---|---|---|
| `vuuMsg` | `string` | Validation error message for this row. Empty string when the row is valid. |
| `vuuRowNum` | `int` or `string` | The row's line in the CSV file. The header is 0 and the first row of data is 1. |

Row payloads sent to `addRow` differ by validity:

- **Valid rows** — full column data plus `vuuRowNum` and `vuuMsg: ""`.
- **Error rows** — only `{ vuuRowNum, vuuMsg }` (no column data); the session table key is set to the string value of `vuuRowNum`.

### Server-side validation and `vuuMsg` detection

When rows are added to the session table, the server can validate rows against backend constraints (such as duplicate key checks or domain rules). If the server flags any row by writing an error into `vuuMsg` (e.g. `"key already exists"`):

1. `useCsvUpload` detects the populated `vuuMsg` from the session table.
2. The server-reported errors are merged into the client's `validation.errors` list.
3. The component displays **"Your file contains errors"** alongside the list of affected rows (without raising a spurious RPC failure).
4. The **Import** button remains **disabled** (`canImport` is `false` because `validation.errors.length > 0`), preventing invalid records from being committed.
5. The session table remains available so the user can inspect both valid and error rows in preview mode.

`endEditSession(save: true)` calls the `verifyPermission`, `validateData` and `submit` methods of the session table's `EndSessionRpcHandler`. Vuu does not skip rows that have a `vuuMsg`: those methods must make sure they are not saved.

The *Import and templates* chapter of the Data editing guide, in the showcase docs, describes the whole flow and what the server must provide.

---

## Importing into a separate table

By default the CSV is validated against `dataSource.tableSchema` and the session inherits the target table's columns. When uploads land in a dedicated import/export table with its own schema, declare it:

```tsx
<CsvUpload
  dataSource={targetDataSource}   // subscribed; carries the createSessionTable RPC
  importTable={IMPORT_TABLE}
  importSchema={IMPORT_SCHEMA}    // optional - fetched from importTable if omitted
/>
```

`importSchema` does double duty: its column names become the session datasource columns, and it replaces `dataSource.tableSchema` as the schema the CSV is validated against. That second role is not optional — `processFile` validates the CSV *before* the session begins. When `onImportSessionReady` fires, the session datasource can also be bound to consumer UI components (e.g. `<Table />` or `DataUploadPreview`) for interactive review. The import schema has to be known up front.

| Props | Behaviour |
|---|---|
| neither | Validates against `dataSource.tableSchema`; session inherits target columns. |
| `importTable` only | Schema fetched once via `getTableSchema`; drives validation and session columns. |
| both | `importSchema` wins; no fetch. |

Notes:

- Once `importTable` is set, the schema never falls back to `dataSource.tableSchema`. Until the fetch resolves `schema` is `undefined`, which disables the drop zone — validating against the target table's columns would be silently wrong.
- `importSchema` must be a stable reference; it feeds the `EditSession` memo, so a value constructed inline each render recreates the session.
- The import table's session table must still accept `vuuRowNum` and `vuuMsg`, which are sent on every row.

---

## Displaying validation errors

Use the `children` prop together with `onImportSessionReady` to render an inline error table. The session datasource already contains both valid and error rows; apply a `vuuMsg != ""` filter to show only error rows:

```tsx
const [sessionDataSource, setSessionDataSource] = useState<DataSource | undefined>();

const handleImportSessionReady = useCallback((sessionDs: DataSource) => {
  sessionDs.filter = { filter: 'vuuMsg != ""' };
  setSessionDataSource(sessionDs);
}, []);

const handleImportSessionEnded = useCallback(() => {
  setSessionDataSource(undefined);
}, []);

const errorTableConfig: TableConfig = {
  columns: [
    { name: "vuuRowNum", label: "Row",   width: 80,  serverDataType: "int" },
    { name: "vuuMsg",    label: "Error", width: 400, serverDataType: "string" },
  ],
};

<CsvUpload
  dataSource={dataSource}
  onImportSessionReady={handleImportSessionReady}
  onImportSessionEnded={handleImportSessionEnded}
>
  {sessionDataSource ? (
    <div style={{ height: 200, width: "100%" }}>
      <Table config={errorTableConfig} dataSource={sessionDataSource} />
    </div>
  ) : null}
</CsvUpload>
```

The `Table` is a virtualized component and requires an explicit height on its container to render rows. Since `{children}` are now rendered inside the `FileDropZone` below the trigger block, this interactive error table fits perfectly inside the upload area.

---

## Session end result

```ts
type CsvUploadSessionEndResult = {
  reason: "saved" | "discarded" | "failed";
  sessionTable?: CsvUploadSessionTable;  // VuuTable { module, table }
};
```

---

## Imported result

```ts
type CsvUploadImportedResult = {
  tableData: CsvUploadTableData;  // { columns: string[], rows: unknown[][] }
};
```
