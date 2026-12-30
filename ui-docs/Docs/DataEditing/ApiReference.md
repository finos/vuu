# API reference

This page lists the components, hooks and types for editing data. The patterns and their parts come from `@vuu-ui/vuu-table-extras`; edit sessions, forms and the building blocks come from `@vuu-ui/vuu-data-editing`. For explanations and examples, follow the links to the topic pages.

```tsx
import {
  EditableTable,
  EditableTableContainer,
  TableEditorForm,
  useBulkEditDialog,
  useTableEditor,
} from "@vuu-ui/vuu-table-extras";
import {
  CreateRowForm,
  DataEditingProvider,
  EditForm,
  useEditableTable,
} from "@vuu-ui/vuu-data-editing";
```

Unless a table says otherwise, a component also takes the HTML attributes of its root element (`className`, `style`, `id` and so on).

## EditableTableContainer

A `Table` with editing: the edit session, editable columns, row styling, forms, Save, Cancel and Delete buttons, and the inline add row. Without `children` it renders a default layout; with `children` you compose the parts below. It fills its parent. See [Editable tables](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditableTables.md).

Which props it takes depends on three choices. Props that don't apply to a combination are type errors.

| Prop             | Type                   | Default     | Description                                                                                                              |
| ---------------- | ---------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------ |
| `editModel`      | `"session" \| "direct"` | `"session"` | `session`: edits are staged in a session table and applied on Save. `direct`: each committed edit is sent straight to `dataSource`, with no Save or Cancel. See [Choosing an editing model](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/ChoosingAModel.md). |
| `editStrategy`   | `"inline" \| "form"`    | `"inline"`  | `inline`: cells are edited in the table. `form`: the selected row is edited in a form in a side panel.                   |
| `createStrategy` | `"inline" \| "form"`    | `"inline"`  | `inline`: new rows are added in the table. `form`: new rows are added with a form in a side panel. Always `form` with `editStrategy="form"`. |

### All combinations

| Prop             | Type                                                       | Default    | Description                                                                                                         |
| ---------------- | ---------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------- |
| `dataSource`     | `DataSource`                                               |            | Required. The source (view) data source.                                                                            |
| `config`         | `TableConfig`                                              |            | Required in the default layout, not allowed with `children`. Each column's `editable` and `editor` control what can be edited, and how. |
| `children`       | `ReactNode`                                                |            | Your own layout. See [Composing your own layout](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditableTables.md#composing-your-own-layout).                |
| `mode`           | [`EditableTableMode`](#editabletablemode)                  |            | Controlled mode. Pair with `onModeChange`.                                                                          |
| `defaultMode`    | `EditableTableMode`                                        | See text   | Uncontrolled initial mode: `"edit"` for inline direct editing, otherwise `"view"`.                                  |
| `onModeChange`   | `(mode: EditableTableMode) => void`                        |            | Called when the mode changes.                                                                                       |
| `onSaved`        | `() => void`                                               |            | Called once changes, or a new row, have been saved.                                                                 |
| `onCancelled`    | `() => void`                                               |            | Called once changes, or a new row, have been discarded.                                                             |
| `onError`        | [`EditErrorHandler`](#editerrorhandler)                    | `console.error` | Called when begin, save, cancel or delete fails. See [Error handling](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/ErrorHandling.md).                 |
| `confirmCancel`  | `() => boolean \| Promise<boolean>`                        |            | Asked before unsaved changes are discarded, instead of the `confirmDiscard` Prompt.                                 |
| `confirmDiscard` | `boolean \|` [`ConfirmDiscardOptions`](#confirmdiscardoptions) | `true` | Ask, in a Prompt, before unsaved changes are discarded. Options change its text or icon. Ignored when `confirmCancel` is set. |
| `deleteMode`     | `"soft" \| "hard"`                                         | `"soft"`   | How deleted rows are deleted. See [Deleting rows](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/Concepts.md#deleting-rows).                                 |
| `editSessionApi` | `"createSessionDataSource" \| "beginEditSession"`          | `"createSessionDataSource"` | How the session table is created on the server.                                                    |
| `rowDefaults`    | `Record<string, VuuRowDataItemType>`                       |            | Values for columns the user doesn't fill in when adding a row. Pass a stable reference: a new object recreates the edit session. |
| `csvTemplate`    | `boolean \|` [`TableEditorTemplateOptions`](#tableeditortemplateoptions) |  | Lets users download a CSV template. See [Import and templates](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/ImportAndTemplates.md).                 |
| `csvImport`      | `boolean \|` [`TableEditorImportOptions`](#tableeditorimportoptions) |    | Lets users add rows from a CSV file. See [Import and templates](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/ImportAndTemplates.md).                       |
| `testId`         | `string`                                                   | `""`       | Suffix for the built-in test ids (`edit-table`, `toggle-edit` and so on).                                           |
| `className`, `style` |                                                        |            | For the container.                                                                                                  |

Inside a `DataEditingModeProvider`, `mode`, `defaultMode` and `onModeChange` are ignored: set them on the provider. A development build logs a warning when they are passed.

In the default layout, other `Table` props are passed to the table, except `customHeader`, `isRowSelectable` and `selectionModel`.

### Inline session editing

| Prop               | Type                                                                                    | Default  | Description                                                                                                     |
| ------------------ | --------------------------------------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------- |
| `allowDelete`      | `boolean`                                                                               | `false`  | Show a checkbox column and a Delete button in edit mode.                                                         |
| `confirmSubmit`    | `boolean \|` [`ConfirmSubmitOptions`](#confirmsubmitoptions) `\|` [`ConfirmSubmitHandler`](#confirmsubmithandler) |  | Confirms a save. `true` or options show the built-in "Submit changes" Prompt; a function replaces it. See [Asking before saving changes](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditableTables.md#asking-before-saving-changes). |
| `copyOption`       | `"All" \| "Selected" \| "Empty"`                                                        | `"All"`  | Rows copied into the edit session.                                                                               |
| `saveLabel`        | `string`                                                                                | `"Save"` | Default layout only. The label of the Save button.                                                               |
| `undoColumn`       | `boolean`                                                                               | `false`  | Default layout only. Add a column with an undo button for edited rows. To customise the column, compose your own layout and pass a partial `ColumnDescriptor` to `EditableTable`. |
| `showInlineAddRow` | `boolean`                                                                               | `false`  | Default layout only, and not with `createStrategy="form"`. Show a row above the column headers for adding rows.  |

### Inline editing

| Prop                 | Type      | Default                        | Description                                       |
| -------------------- | --------- | ------------------------------ | ------------------------------------------------- |
| `showEditModeToggle` | `boolean` | `true`, `false` for direct     | Default layout only. Show a View/Edit toggle above the table. |

### Form editing

All of these are for the default layout only.

| Prop              | Type                                                       | Default                            | Description                                                                         |
| ----------------- | ---------------------------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------- |
| `fields`          | `readonly DataValueDescriptor[]`                           | Generated                          | Fields for the edit form, in tab order. See [Choosing the fields](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditableTables.md#choosing-the-fields). |
| `validate`        | [`EditFormValidator`](#editformvalidator)                  |                                    | Validates the edit form.                                                            |
| `formTitle`       | `string \| ((dataRow: DataRow) => string)`                 |                                    | Title of the side panel for the selected row.                                       |
| `allowCreate`     | `boolean`                                                  | `true`                             | Show a New button and a form for adding rows.                                       |
| `placeholder`     | `string`                                                   | `"Select a row to see its details"` | Shown in the side panel while no row is selected.                                  |
| `panelVisibility` | [`EditableTablePanelVisibility`](#editabletablepanelvisibility) | `"on-select"`                 | When the side panel is shown. Not used for inline editing, where the panel is open only while creating a row. |

### With a create form

For `editStrategy="form"`, or `createStrategy="form"` with inline editing. All of these are for the default layout only.

| Prop             | Type                               | Default                       | Description                                                            |
| ---------------- | ---------------------------------- | ----------------------------- | ---------------------------------------------------------------------- |
| `createFields`   | `readonly DataValueDescriptor[]`   | `fields`, or generated        | Fields for the create form.                                            |
| `validateCreate` | `EditFormValidator`                | `validate`                    | Validates the create form.                                             |
| `createTitle`    | `string`                           | `"New"`                       | Title of the side panel while creating a row.                          |
| `panelClassName` | `string`                           |                               | Added to the `SidePanel`, e.g. to set `--saltSidePanel-width`.         |

### What the default layout renders

| Combination                         | Layout                                                                                                                    |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Inline                              | A toolbar, when it has something to show (the mode toggle, the CSV buttons), then `EditableTable` and `EditableTableFooter`. |
| Inline, with `createStrategy="form"` | The same, with a New button in the toolbar, inside `EditableTableMain`, and an `EditableTablePanel` holding `TableEditorCreateForm`. |
| Form                                | In `EditableTableMain`, a toolbar with Edit, New (with `allowCreate`) and the CSV buttons, then `EditableTable`. An `EditableTablePanel` holds `TableEditorPlaceholder`, `TableEditorForm` and `TableEditorCreateForm`. There is no footer. |

The root element has the class `vuuEditableTableContainer`, with the modifiers `vuuEditableTableContainer-view`, `-edit` or `-create` for the mode, `-editing`, `-withPanel` and `-panelOpen`.

## Parts of an editable table

The components you compose as `children` of `EditableTableContainer`. Each reads the container's state; `EditableTable` throws outside one. See [Composing your own layout](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditableTables.md#composing-your-own-layout).

### EditableTable

The `Table` of the container, bound to its data source and mode. Generated forms take their labels and editors from its `config.columns`. Takes `Table` props except `customHeader`, `dataSource` and `isRowSelectable`.

| Prop               | Type                                        | Default  | Description                                                                                                         |
| ------------------ | ------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------- |
| `config`           | `TableConfig`                               |          | Required.                                                                                                           |
| `selectionModel`   | `TableSelectionModel`                       | `"none"` | Inline session editing: selection in view mode. While editing, rows are checked for deletion with `allowDelete`, otherwise they can't be selected. Form editing always uses `"single"`. |
| `showInlineAddRow` | `boolean`                                   | `false`  | Inline session editing: show a row above the column headers for adding rows.                                         |
| `undoColumn`       | `boolean \| Partial<ColumnDescriptor>`      | `false`  | Inline session editing: add a column with an undo button for edited rows. A partial descriptor customises the column. |
| `renderBufferSize` | `number`                                    | `10`     | As for `Table`.                                                                                                     |

With inline direct editing, `showInlineAddRow` and `undoColumn` are ignored. With form editing, `onSelect` is called after the row is selected for the form, and the selection is locked while the form is being edited.

### Layout

| Component                  | Props                                     | Use with                  | Description                                                                                                                |
| -------------------------- | ----------------------------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `EditableTableToolbar`     | `div` attributes                          | Any                       | A row of controls. Works outside a container too.                                                                          |
| `EditableTableFooter`      | `saveLabel?: string`, `div` attributes    | Inline                    | Save, Cancel (and Delete) while a session is being edited, `children` otherwise. `children` default to the row count. With direct editing it always shows `children`. |
| `EditableTableMain`        | `div` attributes                          | A side panel              | A flex column beside the `EditableTablePanel`, holding the table and whatever goes above or below it.                       |
| `EditableTablePanel`       | Salt `SidePanelProps`, without `position` | A side panel              | The Salt `SidePanel`, on the right, that holds the form. The container opens and closes it. Compose `SidePanelHeader` (or `EditableTablePanelHeader`) and `SidePanelContent` in it. |
| `EditableTablePanelHeader` | Salt `SidePanelHeaderProps`, `canClose?: boolean` (default `true`) | A side panel | The panel's header. Its first child fills the width; a close button follows unless `canClose` is `false`. The button is hidden while the panel can't be closed. |
| `TableEditorPlaceholder`   | `div` attributes                          | Form editing              | Renders its `children` while no row is selected and no row is being created.                                               |

"A side panel" means `editStrategy="form"` or `createStrategy="form"`.

### TableEditorForm

Form editing: the form for the selected row, read-only in view mode and editable in edit mode. It renders nothing while no row is selected, and in create mode. Without `children` or `fields`, a field is generated for each schema column. With direct editing, each field is validated and sent as it is committed, and Done returns the form to read-only. See [Form editing](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditableTables.md#form-editing).

| Prop          | Type                                    | Default                                 | Description                                                                                          |
| ------------- | --------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `children`    | `ReactNode`                             | An `EditField` per entry in `fields`    | The form's content: `EditField`s (which need no `dataRow`), custom editors, tabs and so on. Read the selected row with `useTableEditor`. |
| `fields`      | `readonly DataValueDescriptor[]`        | Generated                               | Fields for the default content, in tab order.                                                        |
| `showButtons` | `boolean`                               | `true` without `children`, `false` with | Render Save and Cancel. With `children`, render `TableEditorButtons` where you want them.            |
| `validate`    | [`EditFormValidator`](#editformvalidator) |                                       | Validates the form.                                                                                  |
| `title`       | `ReactNode`                             |                                         | A title above the fields.                                                                            |
| `saveLabel`   | `string`                                | `"Save"`, or `"Done"` with direct editing | The label of the Save button.                                                                      |
| `hideCancel`  | `boolean`                               | `false`                                 | Hide the Cancel button.                                                                              |
| `onSaved`     | `() => void`                            |                                         | Called once changes have been saved.                                                                 |
| `onCancelled` | `() => void`                            |                                         | Called once the form has been cancelled.                                                             |

Takes the attributes of its `form` element, except `onSubmit`.

### TableEditorCreateForm

The form for a new row, shown in create mode (see `TableEditorNewButton`), with a side panel. It renders an `EditField` per entry in `fields`, followed by `children`. Custom editors in `children` stage their values with `setValue` from `useEditFormContext`. With inline session editing the row is added to the edit session, the button reads Add, and the row is saved with the rest of the session.

It takes the props of [`CreateRowForm`](#createrowform) except `editSession` and the props the container owns (`dataSource`, `confirmCancel`, `deleteMode`, `editSessionApi`, `onError`, `rowDefaults`).

Without `children` or `fields`, a field is generated for each schema column that can be set on a new row, and is required only when the schema or column says so. Fields you pass in `fields` are required unless they set `required: false`.

### Buttons

Each button takes Salt `ButtonProps` except `onClick`, and is disabled, on top of its own `disabled`, when its action isn't available.

| Component                     | Label               | Use with                 | Description                                                                                                        |
| ----------------------------- | ------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `TableEditorButtons`          |                     | Any                      | Save and Cancel, and Delete for inline editing with `allowDelete`. Takes `saveLabel` and `hideCancel` only. Disabled outside edit mode; renders nothing for inline direct editing. Inside a form, they are the form's buttons. |
| `TableEditorModeToggle`       | View, Edit          | Any                      | The View/Edit toggle: `EditModeToggle`, with its props. Switching to View discards changes, asking `confirmCancel` first. Disabled while creating a row and, with form editing, until a row is selected. |
| `TableEditorEditButton`       | `"Edit"`            | Form editing             | Makes the selected row's form editable. Disabled while editing and while no row is selected.                       |
| `TableEditorNewButton`        | `"New"`             | A side panel             | Starts a new row in `TableEditorCreateForm`. Disabled while editing in a form, or already creating.                |
| `TableEditorUndoButton`       | `"Undo"`            | Inline session editing   | Undoes the latest change, one cell or several edited together, as Ctrl+Z (Cmd+Z on a Mac) does in the table. Disabled when there is nothing to undo. |
| `TableEditorTemplateButton`   | `"Download template"` | `csvTemplate`          | Downloads the CSV template. Disabled while it is being prepared.                                                    |
| `TableEditorImportButton`     | `"Import"`          | `csvImport`              | Opens the import dialog.                                                                                           |
| `TableEditorPanelCloseButton` |                     | A side panel             | A Salt `SidePanelCloseButton`, rendered only while the panel can be closed, i.e. not while editing.                 |

Pass `children` to change a label. See [Ready-made buttons](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/ImportAndTemplates.md#ready-made-buttons).

### useTableEditor

```ts
const tableEditor = useTableEditor();
```

The state and actions of the enclosing `EditableTableContainer`, as a [`TableEditorState`](#tableeditorstate). Outside a container it returns `undefined` and logs a warning the first time, so a component can be used both inside and outside one.

### useTableEditorColumns

```ts
const columns = useTableEditorColumns();
```

The columns of the container's `EditableTable`, hidden columns included, as `readonly DataValueDescriptor[]`. A cell renderer, which is given only its own column, can use them to show another column's label. `undefined` outside a container, or before the table has registered its columns.

### TableEditorState

| Field                   | Type                                     | Description                                                                                                        |
| ----------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `mode`                  | [`EditableTableMode`](#editabletablemode) | The current mode.                                                                                                 |
| `isEditing`             | `boolean`                                | True in edit and create modes.                                                                                     |
| `editModel`             | `"session" \| "direct"`                  | As passed to the container.                                                                                        |
| `editStrategy`          | `"inline" \| "form"`                     | As passed to the container.                                                                                        |
| `createStrategy`        | `"inline" \| "form"`                     | As passed to the container, or `"form"` with form editing.                                                         |
| `dataSource`            | `DataSource`                             | As passed to the container.                                                                                        |
| `selectedRow`           | `DataRow \| undefined`                   | Form editing: a snapshot of the selected row, updated with the saved values after a save.                          |
| `canCreate`             | `boolean`                                | Whether a new row can be started now.                                                                              |
| `panelOpen`             | `boolean`                                | Whether the side panel is open.                                                                                    |
| `canClosePanel`         | `boolean`                                | Whether the side panel can be closed. False while editing, and with `panelVisibility="always"`.                    |
| `setPanelOpen`          | `(open: boolean) => void`                | Opens or closes the side panel. Closing is ignored while `canClosePanel` is false.                                 |
| `startEdit`             | `() => void`                             | Enters edit mode. Form editing needs a selected row.                                                               |
| `startCreate`           | `() => void`                             | With a create form: shows an empty form for a new row.                                                             |
| `save`                  | `() => Promise<void>`                    | Saves the edit session as the Save button does, asking `confirmSubmit` first. Inline session editing only; does nothing otherwise. |
| `cancel`                | `() => Promise<void>`                    | Leaves edit or create mode, discarding changes, asking `confirmCancel` first. With direct editing, edits are already committed, so it only makes the table read-only. |
| `downloadTemplate`      | `(() => Promise<void>) \| undefined`     | Downloads the CSV template. Undefined without `csvTemplate`.                                                       |
| `isDownloadingTemplate` | `boolean`                                | True while the template is being prepared.                                                                         |
| `importItems`           | `(() => void) \| undefined`              | Opens the import dialog. Undefined without `csvImport`. Imported rows are saved to the table or, while an edit session is open, added to it. |

### TableEditorImportOptions

The options of `csvImport`: how a CSV file is read, checked and added to the table. They are the options of `CsvUpload`. All are optional. See [Import options](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/ImportAndTemplates.md#import-options).

| Option               | Type                                                          | Default        | Description                                                                                         |
| -------------------- | ------------------------------------------------------------- | -------------- | --------------------------------------------------------------------------------------------------- |
| `dialogTitle`        | `string`                                                      | `"Import CSV"` | The title of the import dialog.                                                                     |
| `hasHeaderRow`       | `boolean`                                                     | `true`         | Whether the file has a header row. When false and `customHeaders` is set, the first row is data.    |
| `customHeaders`      | `string[]`                                                    |                | Header names to use instead of those in the file.                                                   |
| `headerMapping`      | `CsvHeaderMapping`                                            |                | Maps the file's header names to column names: an object, or a function. See [Header names](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/ImportAndTemplates.md#header-names). |
| `serverGeneratedKey` | `boolean`                                                     | `false`        | The server generates each imported row's key, so the file needs no key column. See [Keys generated by the server](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/ImportAndTemplates.md#keys-generated-by-the-server). |
| `rowDefaults`        | `Record<string, VuuRowDataItemType>`                          | The container's `rowDefaults` | Values for columns the file leaves out. Pass a stable reference.                     |
| `validators`         | `Record<string, CsvColumnValidator>`                          |                | Validation for each column.                                                                         |
| `maxRows`            | `number`                                                      | `10000`        | The most data rows a file may have.                                                                 |
| `importTable`        | `VuuTable`                                                    |                | The expected import table, to check the session table the server returns.                           |
| `importSchema`       | `TableSchema`                                                 |                | The schema of the import table, where it differs from the target table. Fetched when omitted and `importTable` is set. Pass a stable reference. |
| `parseOptions`       | `CsvParseOptions`                                             |                | Options for the CSV parser.                                                                          |
| `onImported`         | `(result: CsvUploadImportedResult) => void`                   |                | Called after a successful import, including one added to an edit session.                           |
| `onError`            | `(result: CsvUploadErrorResult \| undefined) => void`         |                | Called when an error occurs, and with `undefined` when errors are cleared.                          |

### TableEditorTemplateOptions

The options of `csvTemplate`: the template that is downloaded. They are the options of `exportCsvTemplate`. All are optional. See [Template options](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/ImportAndTemplates.md#template-options).

| Option           | Type                                      | Default          | Description                                                                                              |
| ---------------- | ----------------------------------------- | ---------------- | -------------------------------------------------------------------------------------------------------- |
| `filename`       | `string`                                  | `"template.csv"` | The name of the downloaded file.                                                                         |
| `columns`        | `readonly (string \| ColumnDescriptor)[]` | All columns      | The columns to include, in order. A descriptor's `label` is used as the header.                          |
| `excludeColumns` | `string[]`                                |                  | Columns to leave out. The key is left out too when `csvImport` has `serverGeneratedKey`.                  |
| `headerMapping`  | `CsvHeaderMapping`                        |                  | Header names: the map `csvImport` takes, or a function given a column name that returns its header.      |
| `overrides`      | `SessionDataSourceOverrides`              |                  | Schema overrides for a divergent table, passed to `createSessionDataSource`.                             |
| `timeout`        | `number`                                  | `10000`          | Milliseconds before preparing the template times out. `0` for none.                                      |
| `onSuccess`      | `() => void`                              |                  | Called once the download has started.                                                                    |
| `onError`        | `(error: Error) => void`                  |                  | Called when the template can't be prepared.                                                              |

## Prompts

### ConfirmDiscardOptions

The options of `confirmDiscard`: the Prompt shown before unsaved changes are discarded. See [Asking before discarding changes](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditableTables.md#asking-before-discarding-changes).

| Option               | Type        | Default                                                                                    |
| -------------------- | ----------- | ------------------------------------------------------------------------------------------ |
| `title`              | `string`    | `"Discard changes"`                                                                        |
| `message`            | `ReactNode` | `"All your changes will be lost. Do you want to discard changes and exit Edit mode ?"`      |
| `icon`               | `string`    | `"warn-triangle"`. The name of a Vuu icon; an empty string shows none.                     |
| `confirmButtonLabel` | `string`    | `"Confirm"`                                                                                |
| `cancelButtonLabel`  | `string`    | `"Cancel"`                                                                                 |
| `className`          | `string`    | Added to the Prompt's `className`.                                                         |

### ConfirmSubmitOptions

The options of `confirmSubmit`: the Prompt shown when the user saves an edit session, with a table of the changed rows. It takes the options of `ConfirmDiscardOptions`, with these defaults, and two more. See [Asking before saving changes](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditableTables.md#asking-before-saving-changes).

| Option       | Type          | Default                                                       | Description                                                                         |
| ------------ | ------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `title`      | `string`      | `"Submit changes"`                                            |                                                                                     |
| `message`    | `ReactNode`   | `"Are you sure you want to change the following <entityName>s"` |                                                                                   |
| `icon`       | `string`      | `"info-circle"`                                               |                                                                                     |
| `entityName` | `string`      | `"row"`                                                       | What a row is, used in the default `message`.                                       |
| `config`     | `TableConfig` | The columns of the `EditableTable`                            | The table of changed rows. Every column is shown read only.                         |

### ConfirmSubmitHandler

```ts
type ConfirmSubmitHandler = (
  context: ConfirmSubmitContext,
) => boolean | Promise<boolean>;
```

A `confirmSubmit` function, in place of the Prompt: resolve `true` to save, `false` to keep editing. `context.editSession` is the session being saved, and `context.force` is true when the save will be forced because the session is stale. See [Asking in your own way](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditableTables.md#asking-in-your-own-way).

### ConfirmSubmitPrompt

The built-in Prompt, to extend: render it from your own `confirmSubmit` function, with `children` below the changed rows, such as a field for a reason. It takes the `ConfirmSubmitOptions` and Salt `Prompt` props, plus:

| Prop       | Type                            | Description                                                     |
| ---------- | ------------------------------- | --------------------------------------------------------------- |
| `editSession` | `EditSession`                | Required. The session being saved, from the `ConfirmSubmitContext`. |
| `onSettle` | `(confirmed: boolean) => void`  | Required. Called once per answer: true for Confirm, false for Cancel or close. |
| `children` | `ReactNode`                     | Shown below the changed rows.                                   |

`usePromptRequest()` holds a pending request while the Prompt is open. It returns `{ ask, request, settle }`: pass `ask` as the `confirmSubmit` function, render the Prompt while there is a `request` (its `value` is the `ConfirmSubmitContext`), and answer with `settle`. See [Extending the built-in Prompt](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditableTables.md#extending-the-built-in-prompt).

## useBulkEditDialog

```ts
const { editSelectedRows, insertRows, isEditing, editSession } =
  useBulkEditDialog({ dataSource });
```

Edits many rows at once in a modal dialog. Edits are staged in a session table and applied on Save. Needs a `ModalProvider` above the calling component. See [Bulk editing](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/BulkEditing.md).

| Option               | Type                                | Default       | Description                                                       |
| -------------------- | ----------------------------------- | ------------- | ----------------------------------------------------------------- |
| `dataSource`         | `DataSource`                        |               | Required.                                                         |
| `title`              | `string`                            | `"Edit rows"` | The title of the dialog.                                          |
| `saveLabel`          | `string`                            | `"Save"`      | The label of the Save button.                                     |
| `confirmCancel`      | `() => boolean \| Promise<boolean>` |               | Asked before an edit session with unsaved changes is discarded.   |
| `onSaved`            | `() => void`                        |               | Called once changes have been saved.                              |
| `onCancelled`        | `() => void`                        |               | Called once changes have been discarded.                          |
| `bulkEditPanelProps` | `Partial<BulkEditPanelProps>`       |               | Passed to the `BulkEditPanel` in the dialog, except `parentDs`, `sessionDs` and `rowClassNameGenerators`. |
| `deleteMode`, `editSessionApi`, `onError`, `rowDefaults` |  |     | As for [`EditableTableContainer`](#all-combinations).             |

| Returns            | Type          | Description                                          |
| ------------------ | ------------- | ---------------------------------------------------- |
| `editSelectedRows` | `() => void`  | Opens the dialog with the rows selected in `dataSource`. |
| `insertRows`       | `() => void`  | Opens the dialog to add new rows.                    |
| `isEditing`        | `boolean`     | True while the dialog is open.                       |
| `editSession`      | `EditSession` | The edit session of the dialog.                      |

## Mode and providers

These come from `@vuu-ui/vuu-data-editing`.

### DataEditingModeProvider

Owns the mode of an editable component inside it, such as an `EditableTableContainer`, and shares it with controls anywhere inside, such as an `EditModeToggle` in a page header. See [The View/Edit toggle outside the table](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditableTables.md#the-viewedit-toggle-outside-the-table).

| Prop           | Type                                       | Default  | Description                                    |
| -------------- | ------------------------------------------ | -------- | ---------------------------------------------- |
| `children`     | `ReactNode`                                |          | Required.                                      |
| `mode`         | [`DataEditingMode`](#dataeditingmode)      |          | Controlled mode. Pair with `onModeChange`.     |
| `defaultMode`  | `DataEditingMode`                          | `"view"` | Uncontrolled initial mode.                     |
| `onModeChange` | `(mode: DataEditingMode) => void`          |          | Called when the mode changes.                  |

It controls one editable component. When more than one registers, the last one is controlled, and a development build logs a warning.

### useDataEditing

```ts
const { mode, isEditing, canChangeMode, startEdit, cancel } = useDataEditing();
```

The state of the enclosing `DataEditingModeProvider`. Throws outside one; `useDataEditingControl()` returns `undefined` instead.

| Returns         | Type                                  | Description                                                                                       |
| --------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `mode`          | `DataEditingMode`                     | The current mode.                                                                                 |
| `isEditing`     | `boolean`                             | True in edit and create modes.                                                                    |
| `canChangeMode` | `boolean`                             | Whether the mode can be changed now. False, for example, while a new row is being created.        |
| `startEdit`     | `() => void`                          | Enters edit mode.                                                                                 |
| `cancel`        | `() => Promise<void>`                 | Leaves edit or create mode, discarding changes in the editable component's way, such as asking first. |

### EditModeToggle

A View/Edit toggle for the editable component inside the enclosing `DataEditingModeProvider`, placed anywhere inside it. Switching to View discards changes as the editable component does. Disabled while the mode can't be changed. Takes Salt `ToggleButtonGroupProps` except `children`, `onChange` and `value`; `aria-label` defaults to `"Mode"`. Throws outside a `DataEditingModeProvider`.

| Prop     | Type     | Default | Description                                                 |
| -------- | -------- | ------- | ----------------------------------------------------------- |
| `testId` | `string` | `""`    | Suffix for the `toggle-view` and `toggle-edit` test ids.    |

Inside an `EditableTableContainer` it is `TableEditorModeToggle`.

### DataEditingProvider

Provides an edit session to the edit controls inside it: the cells of a `Table`, or an `EditField`.

| Prop          | Type                                    | Description |
| ------------- | --------------------------------------- | ----------- |
| `children`    | `ReactNode`                             | Required.   |
| `editSession` | [`TableEditSession`](#tableeditsession) | Required. An `EditSession` or a `DirectEditSession`. |

`useEditSession()` returns the `EditSession` of an enclosing `DataEditingProvider`, or the one registered with an enclosing `DataEditingModeProvider`, and `undefined` otherwise, including when the provider holds a `DirectEditSession`. `useEditSession(true)` throws instead of returning `undefined`. `useTableEditSession()` returns whichever session the provider holds.

### EditModeProvider

Shares a view/edit flag between components rendered apart, such as a toolbar toggle and an `EditForm`. Read and change it with `useEditMode()`, which returns `{ isEditMode, setEditMode }`. Without a provider, `isEditMode` is always false.

| Prop         | Type        | Default | Description                                                    |
| ------------ | ----------- | ------- | -------------------------------------------------------------- |
| `children`   | `ReactNode` |         | Required.                                                      |
| `isEditMode` | `boolean`   | `false` | The initial mode. The mode is reset whenever this changes.     |

## Forms

From `@vuu-ui/vuu-data-editing`. See [Edit forms](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditForms.md).

### EditForm

A form that edits one row of `dataSource`, or creates one. It owns an edit session, provides it to the `EditField`s inside, and renders an error banner and Save and Cancel buttons. `EditField`s inside pick up the form's row, so need no `dataRow`. Takes the attributes of its `form` element except `onSubmit`. See [EditForm](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditForms.md#editform).

| Prop              | Type                                                         | Default                    | Description                                                                                    |
| ----------------- | ------------------------------------------------------------ | -------------------------- | ---------------------------------------------------------------------------------------------- |
| `dataSource`      | `DataSource`                                                 |                            | Required. The source table.                                                                    |
| `children`        | `ReactNode \| ((form: EditFormHookResult) => ReactNode)`      |                            | Required. The fields, usually `EditField`s. A function is given the [form state](#useeditform), e.g. to render fields conditionally. |
| `mode`            | `"edit" \| "create"`                                         | `"edit"`                   | `edit` edits `dataRow`. `create` adds a row, and is always editable.                           |
| `dataRow`         | `DataRow`                                                    |                            | Edit mode: the row being edited.                                                               |
| `editModel`       | `"session" \| "direct"`                                      | `"session"`                | Edit mode only. `direct`: each field is validated and sent as it is committed, and Save becomes Done. |
| `isEditMode`      | `boolean`                                                    | From the `EditModeProvider` | Edit mode only: whether the form is editable.                                                 |
| `columns`         | `readonly string[]`                                          |                            | Create mode: the form's fields, in tab order.                                                  |
| `requiredColumns` | `readonly string[]`                                          | `columns` in create mode   | Fields that need a value. With direct editing, an empty value for one of these isn't sent.     |
| `editSession`     | `EditSession`                                                |                            | Create mode only: add the row to this session, owned by someone else, without saving it. The button reads Add. |
| `validate`        | [`EditFormValidator`](#editformvalidator)                    |                            | Cross-field validation before the form is saved. See [Validation](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditForms.md#validation). |
| `title`           | `ReactNode`                                                  |                            | Shown as a heading.                                                                            |
| `saveLabel`       | `string`                                                     | `"Save"`, `"Done"`, `"Create"` or `"Add"` | The label of the Save button.                                                   |
| `showButtons`     | `boolean`                                                    | `true`                     | Set false to render the buttons yourself, with `EditFormButtons`.                              |
| `hideCancel`      | `boolean`                                                    | `false`                    | Hide the Cancel button.                                                                        |
| `confirmCancel`   | `() => boolean \| Promise<boolean>`                          |                            | Asked before unsaved changes are discarded. Resolve false to keep editing.                     |
| `onSaved`         | `() => void`                                                 |                            | Called once changes have been saved.                                                           |
| `onCancelled`     | `() => void`                                                 |                            | Called once the form has been cancelled.                                                       |
| `onError`         | [`EditErrorHandler`](#editerrorhandler)                      | `console.error`            | Called when begin, save or cancel fails.                                                       |
| `deleteMode`, `editSessionApi`, `rowDefaults` |                                  |                            | As for [`EditableTableContainer`](#all-combinations).                                          |

The buttons are rendered only while the form is editable.

### CreateRowForm

A form that adds one row to `dataSource` or, given an `editSession`, to that session. It renders an `EditField` per entry in `fields`, then `children`, and adds the row on Create once required fields, `validate` and the server all pass. It is single use: close it from `onSaved` or `onCancelled`, or change its `key` to create another row. See [CreateRowForm](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditForms.md#createrowform).

It takes the props of `EditForm` except `children`, `columns`, `dataRow`, `isEditMode`, `mode` and `requiredColumns`, plus:

| Prop       | Type                             | Description                                                                                                         |
| ---------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `fields`   | `readonly DataValueDescriptor[]` | The fields, in tab order. Each is required unless it sets `required: false`. The control comes from its `editor` and `serverDataType`. |
| `children` | `ReactNode`                      | Rendered after the fields. Custom editors stage their values with `setValue` from `useEditFormContext`.            |

### EditFormButtons

The Save (or Create) and Cancel buttons of the enclosing `EditForm`, for a form with `showButtons={false}`: to place them elsewhere in the form, or to show them, disabled, outside edit mode. Takes `saveLabel`, `hideCancel` and `confirmCancel`, as `EditForm` does. Throws outside an `EditForm`.

### useEditFormContext

```ts
const form = useEditFormContext();
```

The state of the enclosing `EditForm`, as returned by [`useEditForm`](#useeditform), or `undefined` outside a form. Use it in custom fields to read `fieldErrors`, `mode` or `saving`, or to stage a value with `setValue`.

### EditField

A labelled field bound to the edit session of the enclosing `DataEditingProvider`, usually an `EditForm`. Read only unless the enclosing `EditModeProvider` is in edit mode. It commits on Enter or blur for text, on selection for a dropdown, and on toggle for a checkbox. See [Fields](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditForms.md#fields).

Describe it with a column descriptor, as a table column is:

| Prop                            | Type                         | Default                      | Description                                                                                    |
| ------------------------------- | ---------------------------- | ---------------------------- | ---------------------------------------------------------------------------------------------- |
| `column`                        | `DataValueDescriptor`        |                              | Required. The control is chosen from its `editor` and `serverDataType`; its `editable` and `required` are respected. |
| `label`                         | `string`                     | `column.label`, then `name`  | The field's label.                                                                             |
| `dataRow`                       | `DataRow`                    | The row of the enclosing `EditForm` | The row being edited. Use `{ key: EditSession.newRowKey }` for a new row.               |
| `deferNewRow`                   | `boolean`                    | `true` in a create-mode `EditForm` | New rows only. True: values are staged and the row is added by `editSession.addNewRow()`. False: the row is added once the last required field is committed. |
| `clientSideEditValidationCheck` | `DataValueValidationChecker` |                              | Validation run on change and before commit. Invalid values aren't sent.                        |

Or with these props instead of `column`, with `dataRow`, `deferNewRow` and `clientSideEditValidationCheck` as above:

| Prop             | Type                                                  | Default    | Description                                                                         |
| ---------------- | ----------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------- |
| `name`           | `string`                                              |            | Required. The column.                                                               |
| `label`          | `string`                                              |            | Required.                                                                           |
| `type`           | `"checkbox" \| "dropdown" \| "email" \| "password"`  | A text input | The control.                                                                       |
| `serverDataType` | `VuuColumnDataType`                                   | `"string"`, or `"boolean"` for a checkbox | How typed values are converted before commit.                      |
| `readOnly`       | `boolean`                                             | `false`    |                                                                                     |
| `required`       | `boolean`                                             |            | Marks the field as required.                                                        |
| `optionMap`      | [`OptionMap`](#optionmap)                             |            | Required with `type="dropdown"`: how rows of `table` become options.                |
| `table`          | `VuuTable`                                            |            | Required with `type="dropdown"`: the lookup table.                                  |

### useEditForm

```ts
const form = useEditForm({ dataSource, dataRow });
```

The hook behind `EditForm`, for a form of your own. It takes the props of `EditForm` that aren't about rendering: `dataSource`, `mode`, `dataRow`, `editModel`, `isEditMode`, `columns`, `requiredColumns`, `editSession`, `validate`, `onSaved`, `onCancelled`, `onError`, `deleteMode`, `editSessionApi` and `rowDefaults`. Wrap the fields in a `DataEditingProvider` with the returned `fieldEditSession`. See [Building your own form](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditForms.md#building-your-own-form).

| Returns            | Type                                                        | Description                                                                                           |
| ------------------ | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `fieldEditSession` | `EditSession \| DirectEditSession`                          | The session fields commit to. Provide it with `DataEditingProvider`.                                  |
| `editSession`      | `EditSession`                                               | The form's edit session.                                                                              |
| `dataRow`          | `DataRow \| undefined`                                      | The row being edited, or a new-row placeholder in create mode. With direct editing, includes the values sent so far. |
| `mode`             | `"edit" \| "create"`                                        |                                                                                                       |
| `editModel`        | `"session" \| "direct"`                                     |                                                                                                       |
| `isEditMode`       | `boolean`                                                   | Whether the form is editable.                                                                         |
| `isSharedSession`  | `boolean`                                                   | Create mode: rows are added to a session owned by someone else.                                       |
| `canSave`          | `boolean`                                                   | Whether Save can be clicked now.                                                                      |
| `isDirty`          | `boolean`                                                   | Whether there are unsaved changes. Always false with direct editing.                                  |
| `saving`           | `boolean`                                                   | True while a save is in progress.                                                                     |
| `fieldErrors`      | [`EditFormFieldErrors`](#editformvalidator)                 | Errors from `validate`, by field name.                                                                |
| `error`            | `Error \| undefined`                                        | The latest error.                                                                                     |
| `rowAdded`         | `boolean`                                                   | Create mode: the row was added, but saving the session failed.                                        |
| `submit`           | `(force?: boolean) => Promise<boolean>`                     | Validates and saves. Resolves true when saved. Ignored while a save is in progress.                   |
| `cancel`           | `() => Promise<void>`                                       | Discards changes and ends the edit session.                                                           |
| `getValues`        | `() => EditFormValues`                                      | The form's values, with edits.                                                                        |
| `setValue`         | `(name: string, value: VuuRowDataItemType \| undefined) => void` | Create mode: stages a value without an `EditField`.                                              |

It also returns the fields of [`useEditSessionState`](#useeditsessionstate).

### useCustomEditField

```ts
const { value, setValue, reset, isDirty, committing, error } =
  useCustomEditField({ rowKey, name, originalValue });
```

Adapts a control of your own, such as a picker or a list editor, to an edit session. It tracks the value, reverts the edit when the user restores the original value, and commits `serialize(value)` to the session. See [Custom fields](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditForms.md#custom-fields).

| Option          | Type                                   | Default                         | Description                                                                         |
| --------------- | -------------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------- |
| `rowKey`        | `string`                               |                                 | Required. The key of the row being edited.                                          |
| `name`          | `string`                               |                                 | Required. The column the value is saved to.                                         |
| `originalValue` | `T \| undefined`                       |                                 | Required. The saved value. The field resets to it when it changes, and when the session ends. |
| `equals`        | `(a: T, b: T) => boolean`              | `Object.is`                     | Compares an edited value with `originalValue`. When equal, the edit is reverted.   |
| `serialize`     | `(value: T) => VuuRowDataItemType`     |                                 | Converts the value to what is sent to the server. Required when `T` is an object.   |
| `editSession`   | `EditSession`                          | From the `DataEditingProvider`  |                                                                                     |
| `onError`       | `(error: Error) => void`               |                                 | Called when a commit fails.                                                         |

| Returns      | Type                            | Description                                              |
| ------------ | ------------------------------- | -------------------------------------------------------- |
| `value`      | `T \| undefined`                | The current value.                                       |
| `setValue`   | `(value: T) => Promise<void>`   | Sets the value and commits it to the edit session.       |
| `reset`      | `() => void`                    | Restores the original value, without committing.         |
| `isDirty`    | `boolean`                       | Whether the value differs from `originalValue`.          |
| `committing` | `boolean`                       | True while a commit is in progress.                      |
| `error`      | `Error \| undefined`            | The latest commit error.                                 |

### useLookupOptions

```ts
const { options, loading, error } = useLookupOptions({ table, optionMap });
```

Subscribes to a small lookup table and maps its rows to options, for a dropdown of your own. Pass stable values for `optionMap`, `columns` and `mapRow`. See [Your own controls](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/Lookups.md#your-own-controls-uselookupoptions).

| Option      | Type                        | Default                       | Description                                                       |
| ----------- | --------------------------- | ----------------------------- | ----------------------------------------------------------------- |
| `table`     | `VuuTable`                  |                               | The lookup table.                                                 |
| `optionMap` | [`OptionMap`](#optionmap)   |                               | Maps rows to `{ value, label, metadata }`. Either this, or `columns` with `mapRow`, is required. |
| `columns`   | `readonly string[]`         | The columns in `optionMap`    | The columns to subscribe to.                                      |
| `mapRow`    | `(row: LookupRow) => T`     |                               | Maps a row, column name to value, to an option. Overrides `optionMap`. |
| `filter`    | `string`                    |                               | A Vuu filter expression, e.g. `ccy = "EUR"`.                      |
| `maxRows`   | `number`                    | `100`                         | The most rows read.                                               |
| `enabled`   | `boolean`                   | `true`                        | Set false to skip the subscription.                               |

It returns `options: T[]`, `loading: boolean` and `error?: Error`.

### useConfirmDiscard

```ts
const confirmDiscard = useConfirmDiscard();
```

Returns a function that asks the user, in a Prompt, to confirm discarding unsaved changes, and resolves true if they do. Pass it as `confirmCancel`, or call it before changing the selection or closing a form. Needs a `ModalProvider`. `EditableTableContainer` doesn't need it: it asks with `confirmDiscard`.

| Option               | Type     | Default                                     |
| -------------------- | -------- | ------------------------------------------- |
| `title`              | `string` | `"Discard changes?"`                        |
| `message`            | `string` | `"You have unsaved changes. Discard them?"` |
| `confirmButtonLabel` | `string` | `"Discard"`                                 |
| `cancelButtonLabel`  | `string` | `"Keep editing"`                            |

## Your own editable table

From `@vuu-ui/vuu-data-editing`. For a table that `EditableTableContainer` doesn't cover. See [Building your own editable table](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditableTables.md#building-your-own-editable-table).

### useEditableTable

```ts
const editableTable = useEditableTable({ dataSource, onSave, onCancel });
```

Owns the edit session of a table: begins it when edit mode is entered, and switches the table to the session table.

| Option           | Type                                  | Default                       | Description                                                                     |
| ---------------- | ------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------- |
| `dataSource`     | `DataSource`                          |                               | The source table. Either this or `table` is required.                           |
| `table`          | `VuuTable`                            |                               | Without `dataSource`, a data source is created for this table.                  |
| `columns`        | `string[]`                            | `"*"`                         | With `table`: the columns to subscribe to.                                      |
| `onSave`         | `() => void`                          |                               | Required. Called once the session has been saved.                               |
| `onCancel`       | `() => void`                          |                               | Required. Called once the session has been cancelled.                           |
| `isEditMode`     | `boolean`                             | From the `EditModeProvider`   | Begins (true) or ends (false) the edit session.                                 |
| `copyOption`     | `"All" \| "Selected" \| "Empty"`      | `"All"`                       | Rows copied into the session table when editing begins.                         |
| `deleteMode`, `editSessionApi`, `onError`, `rowDefaults` |  |                    | As for [`EditableTableContainer`](#all-combinations).                           |

| Returns                  | Type                                                 | Description                                                                              |
| ------------------------ | ---------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `dataSource`             | `DataSource`                                         | The data source to show: the session table's while a session is active, otherwise the source. |
| `sourceDataSource`       | `DataSource`                                         | The source table.                                                                        |
| `sessionDataSource`      | `DataSource \| undefined`                            | The session table, while a session is active.                                            |
| `editSession`            | `EditSession`                                        | Provide it with `DataEditingProvider`.                                                   |
| `editSchema`             | `TableSchema \| undefined`                           | The schema of the session table. Pass it to `useEditableColumns`.                        |
| `isEditMode`             | `boolean`                                            |                                                                                          |
| `isEditSessionReady`     | `boolean`                                            | True once the session table is subscribed and has its schema. Pass it to `useEditableColumns` as `isEditing`. |
| `editState`, `lifecycle` | [`EditState`](#editstate), [`EditLifecycle`](#editlifecycle) | The session's state.                                                             |
| `canSave`, `canCancel`   | `boolean`                                            | Whether Save and Cancel can be clicked.                                                  |
| `hasSelection`           | `boolean`                                            | Whether rows are selected, for Delete.                                                   |
| `onSave`                 | `(force?: boolean) => Promise<void>`                 | Saves the session.                                                                       |
| `onCancel`               | `() => Promise<void>`                                | Cancels the session.                                                                     |
| `onDelete`               | `() => Promise<void>`                                | Deletes the selected rows.                                                               |
| `onUndoRowChange`        | `(key: string, action: EditActionType) => void`      | Undoes the change to a row.                                                              |
| `isRowSelectable`        | `((dataRow: DataRow) => boolean) \| undefined`       | For `Table`, in edit mode: rows deleted in the session can't be selected.                |
| `rowClassNameGenerators` | `string[] \| undefined`                              | For `Table`, in edit mode: styles added and deleted rows.                                |

### useEditableColumns

```ts
const columns = useEditableColumns({
  columns: config.columns,
  editSchema,
  isEditing: isEditSessionReady,
  schema: dataSource.tableSchema,
});
```

Maps view-mode column descriptors to edit-mode ones, and adds the action and undo columns. A column can be edited when the schema allows it and its `editable` doesn't narrow that; its `editor` becomes its cell editor. Returns `readonly ColumnDescriptor[]`. `getEditableColumns` does the same outside React.

| Option         | Type                                    | Default | Description                                                                                         |
| -------------- | --------------------------------------- | ------- | --------------------------------------------------------------------------------------------------- |
| `columns`      | `readonly ColumnDescriptor[]`           |         | Required. The columns, in view and edit mode.                                                       |
| `isEditing`    | `boolean`                               |         | Required. Whether the table shows the edit session. When false, no column can be edited.            |
| `schema`       | `TableSchema`                           |         | The schema of the table. In view mode, columns it doesn't have aren't shown.                        |
| `editSchema`   | `TableSchema`                           |         | The schema of the session table. In edit mode, columns it doesn't have aren't shown.                |
| `undoColumn`   | `boolean \| Partial<ColumnDescriptor>`  | `false` | Add the undo column while editing. A partial descriptor overrides its defaults, such as `width`.    |
| `actionColumn` | `"hidden" \| "visible" \| false`        | `false` | Add the session table's `vuuAction` column while editing, hidden (it still styles rows) or visible. Not added when `editSchema` has no `vuuAction`. |

The server-maintained columns `vuuCreatedTimestamp`, `vuuUpdatedTimestamp` and `vuuMsg` (`DEFAULT_READ_ONLY_COLUMNS`) are never editable. Client columns are passed through unchanged.

### EditButtons

Delete, Save and Cancel buttons for an edit session. After a save is rejected as stale, Save becomes "Save (force)".

| Prop            | Type                                              | Default                    | Description                                                                 |
| --------------- | ------------------------------------------------- | -------------------------- | --------------------------------------------------------------------------- |
| `onSave`        | `(force?: boolean) => void`                       |                            | Required.                                                                   |
| `editSession`   | `EditSession`                                     |                            | The session the buttons act on.                                             |
| `onCancel`      | `() => void`                                      |                            | Cancel is shown only with this.                                             |
| `onDelete`      | `() => void`                                      |                            | Delete is shown only with this.                                             |
| `hasSelection`  | `boolean`                                         | `false`                    | Enables Delete.                                                             |
| `canSave`       | `boolean`                                         |                            | An extra condition for Save, which also needs `editSession.canSave`.        |
| `canCancel`     | `boolean`                                         | `editSession.canCancel`    | Overrides whether Cancel is enabled.                                        |
| `saveLabel`     | `string`                                          | `"Save"`                   |                                                                             |
| `confirmSave`   | [`ConfirmSubmitHandler`](#confirmsubmithandler)   |                            | Resolve false to abort the save.                                            |
| `confirmCancel` | `() => boolean \| Promise<boolean>`               |                            | Asked before a session with unsaved changes is cancelled. Resolve false to keep editing. |
| `onError`       | `EditErrorHandler`                                | `console.error`            | Called when `confirmSave` fails.                                            |

### useEditSessionState

```ts
const { canSave, canCancel, isDirty, editState } =
  useEditSessionState(editSession);
```

A snapshot of an edit session's state, updated as it changes. Prefer it to listening to the session's events yourself. With no session it returns an idle, clean snapshot.

| Returns       | Type                                | Description                                                    |
| ------------- | ----------------------------------- | -------------------------------------------------------------- |
| `editState`   | [`EditState`](#editstate)           |                                                                |
| `lifecycle`   | [`EditLifecycle`](#editlifecycle)   |                                                                |
| `canSave`     | `boolean`                           | True when there are valid, unsaved changes, or a stale save to force. |
| `canCancel`   | `boolean`                           | True when the session can be cancelled: active, or after a failed save. |
| `isDirty`     | `boolean`                           | True when there are unsaved changes.                           |
| `inEditMode`  | `boolean`                           | True while a session is active, including while it is ending.  |
| `isActive`, `isStarting`, `isEnding` | `boolean`    | The lifecycle status.                                          |
| `newRowState` | `NewRowState`                       | The new-row draft.                                             |
| `error`       | `Error \| undefined`                | The error from the latest failed begin or end.                 |

Smaller hooks follow one part of a session: `useEditState(editSession)` returns its `EditState`, `useCanUndo(editSession)` whether `undoLastChange` can revert a change, `useRowAction(editSession, key)` the change made to a row, and `useCellEdited(editSession, key, columnName)` whether a cell has been edited.

## Edit sessions

From `@vuu-ui/vuu-data-editing`. See [Concepts and lifecycle](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/Concepts.md).

### EditSession

A staged edit session: edits are made in a session table on the server, and applied to the source table when the session ends with save. `useEditableTable`, `useEditForm` and `EditableTableContainer` create one for you.

```ts
const editSession = new EditSession({ dataSource });
await editSession.begin("All");
await editSession.end(true);
```

| Constructor option | Type                                              | Default                     | Description                                                                         |
| ------------------ | ------------------------------------------------- | --------------------------- | ----------------------------------------------------------------------------------- |
| `dataSource`       | `DataSource`                                      |                             | Required. The source table.                                                         |
| `deleteMode`       | `"soft" \| "hard"`                                | `"soft"`                    |                                                                                     |
| `editSessionApi`   | `"createSessionDataSource" \| "beginEditSession"` | `"createSessionDataSource"` |                                                                                     |
| `rowDefaults`      | `Record<string, VuuRowDataItemType>`              |                             | Values for columns an added row leaves out. Pass a stable reference.                |
| `createCopySource` | `() => DataSource`                                |                             | A data source on the source table without its filter, so an `"All"` session copies every row. |

| Member                                                    | Description                                                                                          |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `begin(copyOption = "All"): Promise<DataSource>`          | Starts the session, copying `"All"`, `"Selected"` or `"Empty"` rows into the session table. Resolves to the session data source. |
| `end(saveChanges = false, force = false): Promise<void>`  | Ends the session, saving or discarding the changes. `force` saves a stale session.                   |
| `addRow(rowData?): Promise<RpcResult>`                    | Adds a row, with `rowDefaults` for the columns it leaves out.                                        |
| `deleteSelectedRows(): Promise<RpcResult>`                | Deletes the rows selected in the session table.                                                      |
| `undoLastChange(): Promise<RpcResult>`                    | Reverts the latest change, one cell or several edited together.                                      |
| `undoRowChange(key, action)`                              | Undoes the change to one row.                                                                        |
| `commitChange(edits, { extendLastChange }?)`              | Commits the edits of several cells as one change, undone together.                                   |
| `getRowAction(key)`                                       | The change made to a row: `"addRow"`, `"editCell"`, `"deleteRow"`, or undefined.                     |
| `getEditedValues(key)`                                    | A row's edited values, by column name, including invalid ones.                                       |
| `changedRowKeys`                                          | The keys of the rows added, deleted or edited.                                                       |
| `editState`, `lifecycle`                                  | See [EditState](#editstate) and [EditLifecycle](#editlifecycle).                                     |
| `isDirty`, `canSave`, `canCancel`, `canUndo`, `inEditMode` | Flags.                                                                                              |
| `editCount`, `addCount`, `deleteCount`, `invalidCount`    | Counts of changes.                                                                                   |
| `dataSource`, `sourceDataSource`, `sessionDataSource`     | The session data source while active, otherwise the source; the source; the session's.               |
| `EditSession.newRowKey`                                   | The key of the new-row draft, `"__vuu_new_row__"`.                                                   |

It has methods for the new-row draft too, such as `setNewRowValue`, `addNewRow` and `clearNewRow`, used by `EditField` and `useEditForm`.

| Event              | Listener                                  | Fired when                                            |
| ------------------ | ----------------------------------------- | ----------------------------------------------------- |
| `editState`        | `(editState: EditState) => void`          | The edit state changes.                               |
| `lifecycle`        | `(lifecycle: EditLifecycle) => void`      | The session begins, ends or fails.                    |
| `cellEditChanged`  | `(key: string, columnName: string) => void` | A cell is edited, or its edit is undone.            |
| `rowActionChanged` | `(key: string) => void`                   | A row is added or deleted, or that change is undone.  |
| `newRow`           | `(newRowState: NewRowState) => void`      | The new-row draft changes.                            |
| `historyChanged`   | `(canUndo: boolean) => void`              | A change is recorded or undone.                       |

Listen with `on`, and stop with `removeListener`.

### DirectEditSession

A session for services that let cells be edited on the source table. There is no session table, no begin or end, and no Save: each committed edit is sent with the data source's `editCell` RPC. See [Direct edit](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/ChoosingAModel.md#direct-edit).

```ts
const editSession = new DirectEditSession({ dataSource, validate });
```

| Constructor option | Type                                                                    | Description                                                    |
| ------------------ | ----------------------------------------------------------------------- | -------------------------------------------------------------- |
| `dataSource`       | `DataSource`                                                            | Required.                                                      |
| `validate`         | `(key: string, columnName: string, value: EditValue) => string \| undefined` | Checks a value before it is sent. Return a message to reject it. |

### TableEditSession

The interface of both session classes that `Table` and its cells use: `commit`, `cancel`, `commitChange`, `isCellEdited`, `inEditMode` and `dataSource`, with `undoLastChange` and `getCommittedValue` only on a staged `EditSession`.

## Column edit metadata

These properties of a column descriptor (`DataValueDescriptor`, which `ColumnDescriptor` extends) control editing, in a table cell or a form field. See [Which columns can be edited](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditableTables.md#which-columns-can-be-edited).

| Property       | Type                                                            | Description                                                                                         |
| -------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `editable`     | `boolean \| { insert: boolean; update: boolean }`               | Whether the value can be edited, for new rows and existing ones. On a column it can only narrow what the server schema allows. |
| `editor`       | `DataValueEditor`                                               | How the value is edited. See below.                                                                 |
| `required`     | `boolean`                                                       | Whether a value is needed.                                                                          |
| `unique`       | `boolean`                                                       | Each row has its own value, so it is never set on several rows at once, by a block or bulk edit. The key column is always unique. |
| `editableBulk` | `"bulk" \| "read-only" \| false`                                | In a bulk edit: editable, shown read only, or not shown.                                            |
| `label`        | `string`                                                        | The label of a form field, as of a column heading.                                                  |
| `type.rules`   | `EditValidationRule[]`                                          | Validation rules, by the name of a registered validator. See [Validation](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditableTables.md#validation). |

`editor` names a registered cell editor, which is also used in a form. Import the package that registers it before you use it. See [Editors](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditableTables.md#editors).

| `editor`                                                      | Package                    | Use for                                                                       |
| ------------------------------------------------------------- | -------------------------- | ----------------------------------------------------------------------------- |
| `"input-cell"`                                                | `@vuu-ui/vuu-table`        | Text and numbers, the default.                                                |
| `"checkbox-cell"`, `"toggle-cell"`                            | `@vuu-ui/vuu-table`        | Booleans.                                                                     |
| `"temporal-input-cell"`                                       | `@vuu-ui/vuu-table`        | Dates and times.                                                              |
| `{ name: "dropdown-cell", values: string[] }`                 | `@vuu-ui/vuu-table-extras` | A fixed list of values.                                                       |
| `{ name: "dropdown-cell", lookup: { table, labelColumn, valueColumn } }` | `@vuu-ui/vuu-table-extras` | The rows of a lookup table. See [Lookups](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/Lookups.md).        |
| `{ name: "typeahead", allowFreeText?, minCharacterCountToTriggerSuggestions? }` | `@vuu-ui/vuu-table-extras` | Strings, with suggestions from the values already in the column. `allowFreeText` (default `false`) accepts a value that isn't one of them. `minCharacterCountToTriggerSuggestions` (`0` to `3`, default `1`) is how many characters are typed before suggestions show. See [Typeahead](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditableTables.md#typeahead). |

## More types

### DataEditingMode

`"view" | "edit" | "create"`. `create` is for adding a row in a form.

### EditState

`"clean" | "dirty" | "invalid" | "stale"`. `invalid` while any edit is invalid; `stale` after a save is rejected because the source rows have changed. See [Edit state](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/Concepts.md#edit-state).

### EditLifecycle

The `status` of a session: `"idle"`, `"starting"`, `"active"` or `"ending"`, each with the `sessionDataSource` once there is one, or `"error"`, with the failed `operation` (`"begin"` or `"end"`) and the `error`. See [Lifecycle](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/Concepts.md#lifecycle).

### EditErrorHandler

```ts
type EditErrorHandler = (error: Error, operation: EditOperation) => void;
type EditOperation = "begin" | "cancel" | "delete" | "save";
```

Without a handler, the error is logged to the console. See [Error handling](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/ErrorHandling.md).

### EditFormValidator

```ts
type EditFormValidator = (
  values: EditFormValues,
) => EditFormFieldErrors | undefined;
type EditFormValues = Readonly<Record<string, EditSessionValue | undefined>>;
type EditFormFieldErrors = Readonly<Record<string, string>>;
```

Cross-field validation, run before a form is saved. Return messages by field name, or nothing when the values are valid.

### OptionMap

```ts
type OptionMap = {
  value: string;
  label: string;
  additionalFields?: readonly string[];
};
```

The columns of a lookup table that give an option its `value` and `label`, and any more columns to put in its `metadata`.

### EditableTableMode

`"view" | "edit" | "create"`. `create` is only used with a create form. Also exported as `TableEditorMode`.

### EditableTablePanelVisibility

`"on-select" | "always"`. Also exported as `TableEditorPanelVisibility`.

- `on-select`: the side panel opens when a row is selected, Edit or New is clicked, and closes when the selection is cleared or its close button is clicked.
- `always`: the side panel is always shown, with the placeholder while no row is selected, and no close button.

### Other aliases

`EditableTableEditModel` and `TableEditorEditModel` are `"session" | "direct"`. `EditableTableEditStrategy`, `TableEditorEditStrategy`, `EditableTableCreateStrategy` and `TableEditorCreateStrategy` are `"inline" | "form"`. `EditableTableField` and `TableEditorField` are `DataValueDescriptor`.

## Other exports

Both packages also export the parts the components above are built from, and functions for working with sessions:

- From `@vuu-ui/vuu-data-editing`:
  - the edit controls `EditControlCheckbox`, `EditControlDropdown`, `EditControlLookupDropdown` and `getDataItemEditControl`;
  - `UndoCellRenderer`, `useEditable`, `useEditField` and `useLookupValues`;
  - `saveEditSession`, `runExclusive`, `getFormFields`, `getDataRowValues` and `narrowEditable`;
  - `buildValidationChecker` and `getEditValidationRules`, which turn a column's `type.rules` into a validation check;
  - the errors `EditError`, `SupersededEditError` and `StaleUpdateError`.
- From `@vuu-ui/vuu-table-extras`: `InlineAddRow`, `SessionEditingForm`, `CsvUpload`, `exportCsvTemplate` and the cell edit validators.

Most applications don't need them, and they aren't described here.
