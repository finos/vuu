# Editable Tables

`EditableTableContainer` (`@vuu-ui/vuu-table-extras`) is a `Table` whose rows can be
edited. One component covers every way of editing a table. Three props choose
how:

| Prop | Values | Meaning |
| ---- | ------ | ------- |
| `editStrategy` | `"inline"` (default) | Values are edited in the table's cells. |
| | `"form"` | The selected row is edited in a form, in a side panel beside the table. Rows are added through a form too. |
| `createStrategy` | `"inline"` (default with inline editing) | Rows are added with the inline add row (`showInlineAddRow`). |
| | `"form"` | Rows are added through a form in a side panel. Always `"form"` with `editStrategy="form"`. |
| `editModel` | `"session"` (default) | Edits are staged in an edit session, then saved or cancelled together. See [Choosing a model](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/ChoosingAModel.md). |
| | `"direct"` | Each edit is validated, then sent to the server as soon as it is committed. No Save, no Cancel. |

Every strategy works with both models.

The simplest editable table needs nothing but a `config` and a `dataSource`:

```tsx
import { EditableTableContainer } from "@vuu-ui/vuu-table-extras";

<EditableTableContainer config={config} dataSource={dataSource} />;
```

The simplest master–detail form needs one more prop. The form is generated
from the columns:

```tsx
<EditableTableContainer config={config} dataSource={dataSource} editStrategy="form" />
```

## Which columns can be edited

The server decides first. Each column in the table's schema
(`dataSource.tableSchema`) may carry an `editable` flag, a `DataEditable`:

- `true` or `false`, or
- `{ insert, update }`, when a value can be set on a new row but not changed
  afterwards (or the reverse).

Everything else about editing a column lives on the column itself, on its
`ColumnDescriptor` in `config.columns`, next to its label, width and renderer.
`ColumnDescriptor` extends `DataValueDescriptor`, which carries the edit
metadata, because how a value is edited applies equally whether it is shown in
a table cell or a form field:

```ts
interface DataValueDescriptor {
  /** Can narrow, never widen, the server's `editable`. Default: inherit. */
  editable?: DataEditable;
  /** How the value is edited, in a table cell or a form field. */
  editor?: ColumnTypeRendering | LookupRenderer | ValueListRenderer | TypeaheadEditor;
  required?: boolean;
  // label, name, serverDataType, type ...
}
```

A column is editable when:

1. **the server allows it**: the schema column's `editable` is the upper
   limit. A column with no flag is treated as editable. The server-maintained
   `vuuCreatedTimestamp`, `vuuUpdatedTimestamp` and `vuuMsg` never are;
2. **the column doesn't opt out**: `editable` on the `ColumnDescriptor`
   narrows it, for example `false`, or `{ insert: true, update: false }`;
3. **and the table is editing**: in view mode `EditableTableContainer` gives `Table`
   columns with editing turned off, so the same `config` works in both modes.

```tsx
// Server schema: ric { insert: true, update: false }, exchange false,
// everything else editable.

const config: TableConfig = {
  columns: [
    { name: "ric", label: "RIC" }, // insert only, from the server
    { name: "description" },
    {
      name: "currency",
      editor: { name: "dropdown-cell", values: ["EUR", "GBP", "USD"] },
    },
    { name: "lotSize", editable: false }, // never edited in this table
    { name: "exchange", editable: true }, // ignored: the server says no
  ],
};

<EditableTableContainer config={config} dataSource={dataSource} />;
```

- `ric` can be set on a new row and is read-only afterwards.
- `lotSize` is read-only here, though the server would allow it.
- `exchange` stays read-only: a column can't widen what the server allows.

To allow only a few columns, set `editable: false` on the others.

### Editors

`editor` is separate from `type.renderer` because a column is often rendered
one way and edited another: currency shown as text, but chosen from a
dropdown. In view mode the table uses `type.renderer`; while editing, `editor`
takes its place. In a form, `editor` picks the field control (see
[Generated forms](#generated-forms)).

| `editor` | Package | Use for |
| -------- | ------- | ------- |
| `"input-cell"` | `@vuu-ui/vuu-table` | text and numbers (the default) |
| `"checkbox-cell"`, `"toggle-cell"` | `@vuu-ui/vuu-table` | booleans |
| `"temporal-input-cell"` | `@vuu-ui/vuu-table` | dates and times |
| `{ name: "dropdown-cell", values }` | `@vuu-ui/vuu-table-extras` | a fixed list of values |
| `{ name: "dropdown-cell", lookup }` | `@vuu-ui/vuu-table-extras` | values from a lookup table (see [Lookups](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/Lookups.md)) |
| `{ name: "typeahead", allowFreeText, minCharacterCountToTriggerSuggestions }` | `@vuu-ui/vuu-table-extras` | string values, with suggestions from values already in the column (see [Typeahead](#typeahead)) |

Import the package that registers a cell editor before you use it by name.

### Validation

To check values as the user edits a cell, give the column's `type` a list of
`rules`. Each rule names a validator:

```tsx
const columns: ColumnDescriptor[] = [
  {
    name: "bbg",
    editable: true,
    type: {
      name: "string",
      rules: [
        { name: "vuu-case", value: "upper" },
        {
          name: "vuu-pattern",
          value: "^.{5,8}$",
          message: "Value must contain between 5 and 8 characters",
        },
      ],
    },
  },
  {
    name: "lotSize",
    editable: true,
    type: {
      name: "number",
      rules: [{ name: "char-numeric", phase: "change" }],
    },
  },
];
```

| Rule field | Description |
| ---------- | ----------- |
| `name` | Required. The name of a registered validator. |
| `value` | Passed to the validator, e.g. the case for `vuu-case` or the pattern for `vuu-pattern`. |
| `message` | The message shown when the value fails, for validators that use it, such as `vuu-pattern`. |
| `phase` | `"commit"` (default): checked when the user commits the value, with Enter or Tab. `"change"`: checked on every keystroke too. |

Invalid values are never sent to the server. The cell shows the message and,
in a session, the session is in the `invalid` state, which disables Save. When
several cells are edited at once, no cell changes unless the value is valid for
all of them.

These validators are built in:

| Validator | Registered by | Checks |
| --------- | ------------- | ------ |
| `char-numeric` | `@vuu-ui/vuu-data-editing` | Only digits and `.` are typed. Use it with `phase: "change"`. |
| `value-integer` | `@vuu-ui/vuu-data-editing` | The value is a whole number. |
| `vuu-case` | `@vuu-ui/vuu-table-extras` | `value: "upper"` or `"lower"`: the text is all that case. |
| `vuu-pattern` | `@vuu-ui/vuu-table-extras` | `value`: a regular expression the text must match. Shows `message`, or a default. |

Each passes an empty value: use `required` for values that must be given.
`@vuu-ui/vuu-table-extras` registers its validators when it is imported, so
`EditableTableContainer` always has them.

Register a validator of your own with `registerComponent`, before a table
uses it. A rule that names a validator that isn't registered throws an error
when a value is checked.

```ts
import { registerComponent } from "@vuu-ui/vuu-utils";
import type { EditRuleValidator } from "@vuu-ui/vuu-data-types";

const maxLength: EditRuleValidator = (rule, value) =>
  typeof value === "string" && value.length > Number(rule.value)
    ? { ok: false, message: rule.message ?? `At most ${rule.value} characters` }
    : { ok: true };

registerComponent("max-length", maxLength, "data-edit-validator", {});
```

Rules are applied in table cells, including the [bulk edit](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/BulkEditing.md)
dialog. Forms don't apply them: give a form `validate`, or an `EditField` a
`clientSideEditValidationCheck`. See [Validation in forms](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditForms.md#validation).

## Inline editing

### View/Edit with a session (the default)

The table opens in View mode. Edit begins an edit session and shows the
session table; changes show in the table and are saved, or cancelled,
together from the footer. Saving or cancelling returns to View.

```tsx
// Add, change and delete rows, with an undo button per changed row
<EditableTableContainer
  allowDelete
  config={config}
  dataSource={dataSource}
  rowDefaults={ROW_DEFAULTS}
  showInlineAddRow
  undoColumn
/>
```

With `showInlineAddRow`, an empty row above the table adds a row to the
session once its last required field is committed. Rows added during a session
are tracked by key, so undoing an added row removes it again.

#### Asking before discarding changes

By default, Cancel (or switching to View) with unsaved changes asks the user
to confirm in a Vuu `Prompt`: "Discard changes", with Cancel and Confirm
buttons. It is not shown when there is nothing to lose. Change its text or
icon with `confirmDiscard`, or pass `false` to discard without asking.

```tsx
<EditableTableContainer
  config={config}
  confirmDiscard={{
    cancelButtonLabel: "Keep editing",
    confirmButtonLabel: "Discard",
    icon: "error",
    message: "Your edits to these instruments have not been saved.",
    title: "Unsaved instruments",
  }}
  dataSource={dataSource}
/>
```

To ask in some other way, pass your own `confirmCancel`, which is used instead
of the Prompt. `useConfirmDiscard` returns one that shows a dialog through a
`ModalProvider`.

#### Asking before saving changes

`confirmSubmit` sets what Save does first. It applies to inline session
editing, with either `createStrategy`:

| `confirmSubmit` | On Save |
| --------------- | ------- |
| not set / `false` | Saves at once. |
| `true` | Shows the built-in "Submit changes" Prompt. |
| `ConfirmSubmitOptions` | Shows the built-in Prompt, with options. |
| `(context) => boolean \| Promise<boolean>` | Calls your function. There is no built-in Prompt, unless you [render it yourself](#extending-the-built-in-prompt). |

The built-in Prompt is a Vuu `Prompt`:
"Submit changes", which shows the changed rows, read only, with Cancel and
Confirm buttons. Rows get the same row class names as in the edit session
(`vuuTableRow-inserted`, `vuuTableRow-deleted`). The table has the columns of the `EditableTable` unless you give
it a `config` of its own.

```tsx
<EditableTableContainer
  config={config}
  confirmSubmit={{
    // "Are you sure you want to change the following instruments"
    entityName: "instrument",
  }}
  dataSource={dataSource}
/>
```

`confirmSubmit` options, all optional:

| Option | Default |
| ------ | ------- |
| `title` | `"Submit changes"` |
| `message` | `"Are you sure you want to change the following <entityName>s"` |
| `entityName` | `"row"` |
| `icon` | `"info-circle"`. A Vuu icon name; `""` for none. |
| `cancelButtonLabel` | `"Cancel"` |
| `confirmButtonLabel` | `"Confirm"` |
| `config` | The `EditableTable`'s columns. Every column is read only. |
| `className` | None. Added to the Prompt's className. |

`confirmDiscard` takes the same text, icon and `className` options, with defaults
`"Discard changes"`, `"All your changes will be lost. Do you want to discard
changes and exit Edit mode ?"` and `"warn-triangle"`. Set
`--vuuConfirmSubmit-tableHeight` (default `240px`) or
`--vuuConfirmSubmit-minWidth` (default `600px`) to size the Submit prompt.

#### Asking in your own way

Pass a function, a `ConfirmSubmitHandler`, to replace the Prompt with your own
step: a dialog, a reason, a server call. Resolve `true` to save, or `false` to
keep editing.

```tsx
const askReason = useReasonDialog(); // resolves the reason, or undefined on Back

<EditableTableContainer
  confirmSubmit={async ({ editSession }) => {
    const reason = await askReason(editSession.changedRowKeys);
    if (!reason) return false;
    await sendRpc("setLimitChangeReason", { reason });
    return true;
  }}
  config={config}
  dataSource={dataSource}
/>
```

The function is passed a `ConfirmSubmitContext`:

| Property | Description |
| -------- | ----------- |
| `editSession` | The `EditSession` being saved. Use `changedRowKeys`, `getRowAction(key)` and `getEditedValues(key)` to see what changed. |
| `force` | `true` when the save will be forced, because the last one was rejected as [stale](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/ErrorHandling.md#stale-updates). |

- If the function throws or rejects, nothing is saved, the session stays open and
  `onError` is called with operation `"save"`.
- If the save itself fails, `onError` is called and the session stays open.
  Saving again calls the function again.
- While it is pending, Save, Cancel and the View/Edit toggle are ignored, so
  always settle the promise, however your dialog is closed.
- If the session ends, or an edit becomes invalid, before the function
  resolves, nothing is saved.

Both types are exported from `@vuu-ui/vuu-data-editing`.

#### Extending the built-in Prompt

`ConfirmSubmitPrompt` is the built-in "Submit changes" Prompt, with its table of
changed rows. Render it yourself to add to it: its `children` are shown below the
table. `usePromptRequest` opens it and passes the answer back: `ask` is the
`confirmSubmit` function, there is a `request` while it is waiting, and
`settle` answers it.

```tsx
import type { ConfirmSubmitContext } from "@vuu-ui/vuu-data-editing";
import {
  ConfirmSubmitPrompt,
  EditableTableContainer,
  usePromptRequest,
} from "@vuu-ui/vuu-table-extras";

const { ask, request, settle } = usePromptRequest<ConfirmSubmitContext>();
const [agreed, setAgreed] = useState(false);

<EditableTableContainer
  config={config}
  confirmSubmit={(context) => {
    setAgreed(false);
    return ask(context);
  }}
  dataSource={dataSource}
/>
{request ? (
  <ConfirmSubmitPrompt
    config={config}
    confirmButtonProps={{ disabled: !agreed }}
    editSession={request.value.editSession}
    onSettle={settle}
  >
    <Checkbox
      checked={agreed}
      label="I have checked these changes"
      onChange={(e) => setAgreed(e.target.checked)}
    />
  </ConfirmSubmitPrompt>
) : null}
```

| Prop | Description |
| ---- | ----------- |
| `editSession` | Required. The session being saved, from the `ConfirmSubmitContext`. |
| `onSettle` | Required. Called once per answer: `true` for Confirm, `false` for Cancel, Escape or the close button. |
| `children` | Shown below the table of changed rows. |
| `config` | The table of changed rows. Inside an `EditableTableContainer`, defaults to the `EditableTable`'s columns; outside, to those of the edit session. |

It also takes the other `confirmSubmit` options above, and `Prompt` props such as
`confirmButtonProps`, `customAction` and `headerTag`. Confirm is focused when it
opens, unless it has `children`; set `initialFocusedItem` to choose. The
`ConfirmSubmitReason` example adds a required reason.

### Direct editing

Each committed cell edit is sent straight to `dataSource`, through its
`editCell` RPC. There is no session table, no Save and no Cancel. The table is
always editable unless you ask for View/Edit modes.

```tsx
// Always editable, like a spreadsheet
<EditableTableContainer config={config} dataSource={dataSource} editModel="direct" />
```

```tsx
// Users switch to Edit first, to avoid accidental edits
<EditableTableContainer
  config={config}
  dataSource={dataSource}
  defaultMode="view"
  editModel="direct"
  showEditModeToggle
/>
```

Switching back to View just makes the cells read-only again; there is nothing
to save or discard. Session-only props (`allowDelete`, `showInlineAddRow`,
`undoColumn`, `confirmCancel`, `saveLabel`, ...) are type errors with
`editModel="direct"`.

### Inline editing, form for new rows

Editing cells suits changing a value or two; a new row usually needs several
values entered together, some of them required. `createStrategy="form"` keeps
inline editing for existing rows and adds rows with a form in a side panel,
the same generated (or composed) create form the form strategy uses.

```tsx
// Spreadsheet-style edits, committed as they are made; a form for new rows
<EditableTableContainer
  config={config}
  createStrategy="form"
  createTitle="New instrument"
  dataSource={dataSource}
  editModel="direct"
  validateCreate={validateInstrument}
/>
```

```tsx
// View/Edit session for existing rows; a form for new rows
<EditableTableContainer config={config} createStrategy="form" dataSource={dataSource} />
```

- The default layout adds a New button to the toolbar and a side panel holding
  the create form. The panel is open only while creating, and mode `"create"`
  becomes valid.
- Where the new row goes depends on `editModel`:
  - `"direct"`: the row is inserted when the user clicks Create.
  - `"session"`: the row joins the table's edit session. New in View mode
    begins the session and opens the form; the form's button reads Add. The
    added row shows in the table as a new, unsaved row, and is saved or
    cancelled with every other change in the session. It can be edited inline
    like any other row, and the undo column removes it.
- The create form validates its own fields (`validateCreate`, `required`)
  before Add or Create; the session validates as usual on Save.
- `createStrategy="form"` replaces `showInlineAddRow`; using both is a type
  error.

### Undoing changes

In a session, the edits made to cells are kept in order. **Ctrl**+**Z**
(**⌘**+**Z** on a Mac) in the table undoes the latest change: one cell, or
several cells edited together. Pressed while a cell is being edited, it undoes
typing in the cell instead. There is no redo.

The default layout has no Undo button. Compose a `TableEditorUndoButton` into
your own toolbar: it does what **Ctrl**+**Z** does, and is disabled when there
is nothing to undo.

```tsx
import {
  EditableTable,
  EditableTableContainer,
  EditableTableFooter,
  EditableTableToolbar,
  TableEditorModeToggle,
  TableEditorUndoButton,
} from "@vuu-ui/vuu-table-extras";

<EditableTableContainer dataSource={dataSource}>
  <EditableTableToolbar>
    <TableEditorModeToggle />
    <TableEditorUndoButton />
  </EditableTableToolbar>
  <EditableTable config={config} undoColumn />
  <EditableTableFooter />
</EditableTableContainer>;
```

Undo and the undo column do different things:

| | **Ctrl**+**Z**, `TableEditorUndoButton` | The undo column |
| - | -------------------------------------- | --------------- |
| What it undoes | The latest change to cells, whichever row it was in. | Everything done to one row. |
| Added and deleted rows | Not undone: adding or deleting a row isn't a change to cells. | An added row is removed; a deleted row is restored. |
| Afterwards | The change before becomes the latest. | The row's edits are dropped from the changes **Ctrl**+**Z** undoes. |

Changes are kept only for the session: saving or cancelling clears them.
With direct editing, each edit is sent as it is made, so there is nothing to
undo, and the button stays disabled.

Outside an `EditableTableContainer`, `EditSession.undoLastChange()` does the
same, and `useCanUndo(editSession)` says when there is a change to undo.

### Editing several cells at once

Set `allowCellBlockEditing` on `EditableTableContainer`, or on `EditableTable`
in your own layout, to let users set one value on many cells. They select a
block by dragging, or with **Shift** and the arrow keys, and add more cells
with **Ctrl**+click (**⌘**+click on a Mac), then type the value. It works with
inline editing, staged or direct, and only in Edit mode: in View mode, a block
of cells can only be copied.

```tsx
<EditableTableContainer
  allowCellBlockEditing
  config={config}
  dataSource={dataSource}
/>
```

In a session, the edit is one change, which **Ctrl**+**Z** undoes. With direct
editing, each cell is sent to the server, and an edit that fails leaves the
others made.

A selection that starts in an editable cell keeps to that column. A selection
with a cell that can't be edited, or of a column marked `unique`, or of the key
column, can be copied but not edited. See
[Cell block selection](https://finos.github.io/vuu/ui-docs/Docs/Table/Selection.md#cell-block-selection) for every
gesture.

## Form editing

With `editStrategy="form"`, selecting a row shows it, read-only, in a form in
a side panel to the right of the table. Edit makes the form editable; New
replaces it with a form for adding a row. While a form is being edited, row
selection is locked and the panel can't be closed. With `editModel="session"`
(the default), the form's Save applies the change to the source table.

### Generated forms

With no form of your own, `EditableTableContainer` builds one from the table's schema.
Each field's control comes from `getDataItemEditControl`
(`@vuu-ui/vuu-data-editing`), the one place that decides how a
`DataValueDescriptor` is edited. Filters, the bulk edit insert row, `EditField`
and generated forms all use it, so a value is edited the same way wherever it
appears.

- **One field per schema column**, except the server-maintained
  `vuuCreatedTimestamp`, `vuuUpdatedTimestamp` and `vuuMsg`. A form can't
  depend on `config.columns`, because users can hide, remove or reorder table
  columns. Columns that are also in `config.columns` come first, in that
  order, then the rest in schema order.
- **Each field's descriptor** is the schema column, overlaid with the matching
  column from `config.columns` when there is one, so `label`, `editor`, `type`
  and a narrowed `editable` carry over from the table.
- **`getDataItemEditControl`** picks the control:

  | Descriptor | Control |
  | ---------- | ------- |
  | not editable for this operation | read-only input |
  | `editor: "checkbox-cell"` or `"toggle-cell"`, or a `boolean` column | checkbox |
  | `editor` with `values` (e.g. `dropdown-cell`) | dropdown of those values |
  | `editor` with `lookup` | dropdown of values from the lookup table |
  | `editor: { name: "typeahead", ... }` | `VuuTypeaheadInput` (see below) |
  | date, datetime or timestamp type | `VuuDatePicker` |
  | time type | `VuuTimePicker` |
  | anything else | `VuuInput` |

- **Edit or create:** the edit form treats each field as an update, the create
  form as an insert, so a column that is `{ insert: true, update: false }` can
  be set on a new row and is read-only afterwards. Create forms leave out
  columns that can't be set on insert. Create form fields are required unless
  they have `required: false`.

Each control is bound to the form's edit session, so a generated field is
validated, saved and cancelled exactly like an `EditField`.

#### Typeahead

A typeahead suggests values already in the column, from the server's
typeahead service. That suits codes, not free text, so it is used only when a
descriptor asks for it:

```ts
// Few distinct values: suggestions show on focus, like a dropdown
{ name: "currency", editor: { name: "typeahead", minCharacterCountToTriggerSuggestions: 0 } }

// Many distinct values: the user types the first characters
{ name: "orderId", editor: { name: "typeahead", minCharacterCountToTriggerSuggestions: 2 } }

// Any text, with existing values suggested
{ name: "exchange", editor: { name: "typeahead", allowFreeText: true } }
```

In a table cell, the column is edited with `typeahead-cell`, registered by
`@vuu-ui/vuu-table-extras`. It behaves like the default input cell: typing
starts editing, Enter or Tab commits and Escape restores the value. While the
list of suggestions is open, Enter or a click commits the highlighted
suggestion, and Escape closes the list and keeps the text.

With `minCharacterCountToTriggerSuggestions: 0`, suited to a column with few
distinct values, the cell behaves like a dropdown. It shows a caret, and
starting an edit (Enter, a double-click, or a click with `clickAction:
"edit"`) lists the column's values with the current one highlighted. Typing
narrows the list.

- **`allowFreeText`** (default `false`): without it, a typed value is
  committed only if the column already has it. A value that differs only in
  case is committed in the column's case; any other value shows an error and
  is not committed. With it, any text is committed.
- The server returns at most 10 suggestions, and the check uses them, so a
  valid value that is not among the first 10 matches of what was typed is
  refused. Prefer a dropdown with a [lookup](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/Lookups.md) where every
  value must be reachable.
- The server suggests values for string columns only. A typeahead on any
  other column is edited in the default input cell.
- Several typeahead cells edited together (`allowCellBlockEditing`) take the
  typed text as it is, without suggestions or the check.

In a form, the field is a `VuuTypeaheadInput`. Forms don't read
`allowFreeText` yet: a form field accepts any text.

Suggestions come from the table's data source, or, in a form, from the data
source of the enclosing `DataSourceProvider`, so they respect its filter.
Inside a `FilterProvider` they come from the whole table during an edit
session, in cells and forms, so the user can choose a value the filter hides.
See [Filtering while editing](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/FilteringWhileEditing.md).

The showcase example is **Data Editing › Editable Table › Typeahead Editors**.

#### Choosing the fields

To keep the generated form but choose the fields, pass `fields` (and
`createFields`, which default to `fields`). They are `DataValueDescriptor`s,
the same type columns build on, and each is overlaid on its schema column:

```tsx
const fields: DataValueDescriptor[] = [
  { label: "RIC", name: "ric" },
  { label: "Description", name: "description" },
  { label: "Lot size", name: "lotSize" },
  {
    label: "Exchange",
    name: "exchange",
    editor: {
      name: "dropdown-cell",
      lookup: {
        labelColumn: "description",
        table: { module: "SIMUL", table: "exchanges" },
        valueColumn: "code",
      },
    },
  },
];

<EditableTableContainer
  config={config}
  createTitle="New instrument"
  dataSource={dataSource}
  editStrategy="form"
  fields={fields}
  formTitle={(row) => `Instrument ${row.ric}`}
  validate={validateInstrument}
/>;
```

Fields still respect the server schema: a field for a column the server won't
let you edit is read-only, whatever `fields` says.

### Direct form editing

With `editModel="direct"`, Edit makes the form's fields editable and each field
is saved when its value is committed (Enter, Tab, blur or a selection), not on
every keystroke. The value is validated first (`validate`, `required`, type);
an invalid value is shown with its error and not sent. There is no Save or
Cancel; Done returns the form to read-only.

```tsx
<EditableTableContainer
  config={config}
  dataSource={dataSource}
  editModel="direct"
  editStrategy="form"
  validate={validateInstrument}
/>
```

### Panel options

```tsx
// The panel is always shown, with a placeholder when no row is selected
<EditableTableContainer
  config={config}
  dataSource={dataSource}
  editStrategy="form"
  panelClassName="instrumentPanel" /* --saltSidePanel-width: min(460px, 45%) */
  panelVisibility="always"
  placeholder="Select an instrument"
/>
```

```tsx
// Edit existing rows only: no New button, no create form
<EditableTableContainer
  allowCreate={false}
  config={config}
  dataSource={dataSource}
  editStrategy="form"
/>
```

## Props

Every prop, with its type and default, is in the [API reference](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/ApiReference.md#editabletablecontainer).

### All strategies

| Prop | Description |
| ---- | ----------- |
| `config`, `dataSource` | As for `Table`. `config.columns` carry the per-column edit metadata. |
| `editStrategy` | How existing rows are edited: `"inline"` (default) or `"form"`. |
| `createStrategy` | How rows are added: `"inline"` (default with inline editing) or `"form"`. |
| `editModel` | `"session"` (default) or `"direct"`. |
| `mode`, `defaultMode`, `onModeChange` | `"view"`, `"edit"`, or (with a create form) `"create"`. Use `mode` with `onModeChange` to control the mode from the parent. `defaultMode` is `"edit"` for inline direct editing, otherwise `"view"`. Within a `DataEditingModeProvider`, set these on the provider instead. |
| `onSaved`, `onCancelled` | Called after a successful save or cancel. |
| `onError` | Called when begin, save, cancel or delete fails. See [Error handling](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/ErrorHandling.md). |
| `className`, `style` | For the container. |
| `testId` | Suffix for the `data-testid` of the parts, for tests. |

Other `Table` props are passed through.

### Inline only

| Prop | Description |
| ---- | ----------- |
| `showEditModeToggle` | Show the View/Edit toggle. Default `true`, or `false` for direct editing. |
| `allowDelete` | Session only. Adds checkbox selection and a Delete button. |
| `undoColumn` | Session only. Adds a column with an undo button on each changed row. To customise the column, compose your own layout and pass a partial column descriptor to `EditableTable`. |
| `showInlineAddRow` | Session only; not with `createStrategy="form"`. |
| `copyOption` | Session only. Rows copied into the session table: `All` (default), `Selected` or `Empty`. |
| `saveLabel` | Session only. Label for the Save button. |

### Form only

| Prop | Description |
| ---- | ----------- |
| `fields` | Edit form fields. Default: generated. |
| `validate` | Client-side validation on Save (or, with direct editing, on each commit). |
| `formTitle` | Panel title for the selected row: a string, or a function of the row. |
| `allowCreate` | Show New and the create form. Default `true`. |
| `placeholder` | Text shown in the panel when no row is selected. |
| `panelVisibility` | `"on-select"` (default): the panel opens with the selection, Edit or New, and closes when the selection is cleared or its close button is clicked. `"always"`: always shown, with no close button. With inline editing and a create form, the panel is open only while a row is being created. |

### With a create form (`editStrategy="form"` or `createStrategy="form"`)

| Prop | Description |
| ---- | ----------- |
| `createFields` | Create form fields. Default: `fields`, or generated. |
| `validateCreate` | Validation on Create or Add. Defaults to `validate`. |
| `createTitle` | Panel title while creating. Default `"New"`. |
| `panelClassName` | Class for the `SidePanel`, e.g. to set `--saltSidePanel-width` (default `320px`). Any CSS length works, including a percentage; the form keeps its width while the panel slides open. |

### Edit session (session model)

| Prop | Description |
| ---- | ----------- |
| `confirmCancel` | `() => Promise<boolean>`, called before discarding unsaved changes, instead of the `confirmDiscard` Prompt. |
| `confirmDiscard` | Ask before discarding unsaved changes, in a Prompt. Default `true`; options change its text and icon. See [Asking before discarding changes](#asking-before-discarding-changes). |
| `confirmSubmit` | Ask before saving: `true` or options for a Prompt that shows the changed rows, or your own function. Inline editing. See [Asking before saving changes](#asking-before-saving-changes). |
| `deleteMode` | `soft` (default) or `hard`. See [Concepts](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/Concepts.md#deleting-rows). |
| `editSessionApi` | `createSessionDataSource` (default) or `beginEditSession`. |
| `rowDefaults` | Values for columns the user doesn't fill in when adding a row. Pass a stable reference. |

## Composing your own layout

Give `EditableTableContainer` `children` to lay out the pieces yourself. It still
renders its container and owns all the editing state: mode, selected row, side
panel and edit session; you decide where things go. With `children`,
`EditableTableContainer` takes only the editing props (`editStrategy`,
`createStrategy`, `editModel`, `mode`, `allowDelete`, `confirmCancel`,
`confirmDiscard`, `confirmSubmit`, `panelVisibility`, `rowDefaults`, `onSaved`, ...) and `className`/`style`.
Table props, plus `undoColumn` and `showInlineAddRow`, go on
`EditableTable`; per-column edit options stay in its `config`. All the
pieces are in `@vuu-ui/vuu-table-extras`.

### Pieces

| Component | Strategy | Role |
| --------- | -------- | ---- |
| `EditableTable` | all | The table. Fills the space left in its flex column. In session edit mode it shows the session table, with editable cells and row styling for changes. With a form, selecting a row selects it for the form. |
| `EditableTableToolbar` | all | A row for controls. |
| `TableEditorModeToggle` | all | View/Edit toggle. The same component as `EditModeToggle`, which can also go outside the table. |
| `TableEditorButtons` | all | Save and Cancel (Done with direct form editing). Nothing with inline direct editing. Render inside a composed `TableEditorForm`, or a `TableEditorCreateForm` with `showButtons={false}`. |
| `EditableTableFooter` | inline | Save/Cancel/Delete while a session is being edited; otherwise `children`, by default the row count. Styled with `--vuuTableFooter-height`, `--vuuTableFooter-background` and `--vuuTableFooter-borderTop`; scope them to `.vuuEditableTableContainer-view` or `.vuuEditableTableContainer-edit` for a different style per mode. |
| `EditableTableMain` | form, or create form | The column beside the side panel, holding the table and anything above or below it. |
| `EditableTablePanel` | form, or create form | The Salt `SidePanel` that holds the form, on the right. Takes `SidePanel` props; set its width with `--saltSidePanel-width`. |
| `EditableTablePanelHeader` | form, or create form | The panel's `SidePanelHeader`. Its first child fills the width and a close button follows; pass `canClose={false}` to leave it out. |
| `TableEditorForm` | form | The form for the selected row. Generated when it has no `children` or `fields`. Takes `EditForm` props such as `validate` and `title`. Renders nothing when no row is selected. |
| `TableEditorCreateForm` | form, or create form | The form for a new row, shown in create mode. Generated when it has no `children` or `fields`. Takes `CreateRowForm` props. |
| `TableEditorPlaceholder` | form | Its `children`, shown only when no row is selected and no row is being created. |
| `TableEditorEditButton` | form | Start editing the selected row. |
| `TableEditorNewButton` | form, or create form | Start a new row. |
| `TableEditorPanelCloseButton` | form, or create form | Closes the panel; not rendered while it can't be closed. |

`EditableTableContainer` provides the Salt `SidePanelProvider`, so `EditableTablePanel`
opens and closes with the selection. Any component inside `EditableTableContainer` can
call `useTableEditor()` for the state and actions: `mode`, `editStrategy`,
`createStrategy`, `editModel`, `isEditing`, `selectedRow`, `panelOpen`,
`canClosePanel`, `startEdit()`, `startCreate()`, `save()`, `cancel()` and
`setPanelOpen()`. `save()` does what the Save button does, including
`confirmSubmit`, so your own toolbar can save. It is for inline session editing,
and does nothing otherwise. Outside an `EditableTableContainer`,
`useTableEditor()` logs a warning and returns `undefined`.

`useTableEditorColumns()` returns the columns of the container's
`EditableTable`, hidden columns included. A cell renderer, which is given only
its own column, can use it to show another column's label.

### Inline: your own toolbar

```tsx
import {
  EditableTableContainer,
  EditableTableFooter,
  TableEditorModeToggle,
  EditableTable,
  EditableTableToolbar,
} from "@vuu-ui/vuu-table-extras";

<EditableTableContainer allowDelete dataSource={dataSource}>
  <EditableTableToolbar>
    <H2>Instruments</H2>
    <TableEditorModeToggle />
  </EditableTableToolbar>
  <EditableTable config={config} showInlineAddRow />
  <EditableTableFooter saveLabel="Apply" />
</EditableTableContainer>;
```

### Inline with a create form

```tsx
<EditableTableContainer createStrategy="form" dataSource={dataSource}>
  <EditableTableMain>
    <EditableTableToolbar>
      <TableEditorModeToggle />
      <TableEditorNewButton>New instrument</TableEditorNewButton>
    </EditableTableToolbar>
    <EditableTable config={config} />
    <EditableTableFooter />
  </EditableTableMain>
  <EditableTablePanel>
    <EditableTablePanelHeader canClose={false}>New instrument</EditableTablePanelHeader>
    <TableEditorCreateForm />
  </EditableTablePanel>
</EditableTableContainer>
```

### Form: your own page, generated forms

Lay out the page; leave the forms to `EditableTableContainer`. A `TableEditorForm` or
`TableEditorCreateForm` with no `children` and no `fields` is generated, as
with the default layout.

```tsx
const InstrumentTitle = () => {
  const { mode, selectedRow } = useTableEditor() ?? {};
  return (
    <SidePanelTitle>
      {mode === "create" ? "New instrument" : selectedRow?.description}
    </SidePanelTitle>
  );
};

<EditableTableContainer dataSource={dataSource} editStrategy="form">
  <EditableTableMain>
    <PageHeader title="Instruments">
      <TableEditorNewButton>New instrument</TableEditorNewButton>
    </PageHeader>
    <EditableTable config={config} />
  </EditableTableMain>
  <EditableTablePanel>
    <EditableTablePanelHeader>
      <InstrumentTitle />
    </EditableTablePanelHeader>
    <SidePanelContent>
      <TableEditorForm validate={validateInstrument} />
      <TableEditorCreateForm validate={validateInstrument} />
    </SidePanelContent>
  </EditableTablePanel>
</EditableTableContainer>;
```

### Form: your own form content

Give `TableEditorForm` `children` for tabs, custom editors or anything else.

```tsx
<EditableTableContainer dataSource={dataSource} editStrategy="form">
  <EditableTableMain>
    <EditableTable config={config} />
  </EditableTableMain>
  <EditableTablePanel>
    <EditableTablePanelHeader>
      <InstrumentTitle />
    </EditableTablePanelHeader>
    <SidePanelContent>
      <TableEditorPlaceholder>Select an instrument</TableEditorPlaceholder>
      <TableEditorForm validate={validateInstrument}>
        <TableEditorModeToggle />
        <Tabs defaultValue="details">
          {/* TabBar ... */}
          <TabPanel value="details">
            <EditField label="Description" name="description" />
          </TabPanel>
          <TabPanel value="trading">
            <EditField label="Lot size" name="lotSize" serverDataType="int" />
            <TagsField name="tags" />
          </TabPanel>
        </Tabs>
        <TableEditorButtons />
      </TableEditorForm>
      {/* generated */}
      <TableEditorCreateForm validate={validateInstrument} />
    </SidePanelContent>
  </EditableTablePanel>
</EditableTableContainer>
```

- `EditField`s inside `TableEditorForm` edit the selected row; they don't need
  a `dataRow`. They are read-only until the form is in edit mode, and still
  respect the server schema.
- A custom editor, such as a picker that edits a non-field value, should use
  `useCustomEditField` (see [Custom fields](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditForms.md#custom-fields)).
  It commits to the form's edit session, so its changes are saved, or
  discarded, with the fields, and it resets itself when editing ends.
- After a save, `selectedRow` holds the saved values, so headers built from it
  update immediately.
- `TableEditorForm` and `TableEditorCreateForm` take `onSaved` and
  `onCancelled`, for side effects such as a notification. They run before the
  panel is updated, so there's no need to close or reset anything yourself.
- To pick a different form for each row, use `useEditFormContext().dataRow`
  inside `TableEditorForm`, as the user-admin `RolesPage` does.

### Form: a custom create form

When a new row's values aren't one input per column, render your own editors
as `children` of `TableEditorCreateForm`. Stage each value with `setValue`
from `useEditFormContext()`; staged values are what `validate` receives and
what is added when the user clicks Create.

```tsx
const NewGroupValues = ({ groupName, roleAssignments }) => {
  const { fieldErrors, setValue } = useEditFormContext();
  useEffect(() => setValue("group_name", groupName), [groupName, setValue]);
  useEffect(
    () => setValue("role_assignments", roleAssignments),
    [roleAssignments, setValue],
  );
  return fieldErrors.group_name ? (
    <p role="alert">{fieldErrors.group_name}</p>
  ) : null;
};

const CreateGroupForm = () => {
  const [suffix, setSuffix] = useState("");
  // ... other local state
  return (
    <TableEditorCreateForm onSaved={notifyCreated} validate={validateGroup}>
      <Input value={suffix} onChange={(e) => setSuffix(e.target.value)} />
      <NewGroupValues groupName={groupName} roleAssignments={roleAssignments} />
    </TableEditorCreateForm>
  );
};
```

- `setValue(name, value)` also clears a validation error keyed by `name`, so
  keying errors to the value they describe clears them as the user edits.
  `EditField`s in a create form go through `setValue` too.
- If the row is added but the save then fails, the error is shown and Create
  stays enabled. Clicking it again retries the save without adding the row a
  second time.
- Local state in the create form survives between creates unless it remounts.
  Render it only while `useTableEditor()?.mode === "create"` to start each new
  row from a blank form.

### Controlling the mode

```tsx
const [mode, setMode] = useState<EditableTableMode>("view");

<EditableTableContainer
  dataSource={dataSource}
  editStrategy="form"
  mode={mode}
  onModeChange={setMode}
>
  {/* ... */}
</EditableTableContainer>;
```

### The View/Edit toggle outside the table

To put the View/Edit toggle somewhere else on the page, such as a page
header, wrap the page in a `DataEditingModeProvider` and place an
`EditModeToggle` anywhere inside it. The provider holds the mode; the
`EditableTableContainer` inside it uses that, rather than a mode of its own.

```tsx
import {
  DataEditingModeProvider,
  EditModeToggle,
} from "@vuu-ui/vuu-data-editing";

<DataEditingModeProvider>
  <PageHeader>
    <EditModeToggle />
  </PageHeader>
  <EditableTableContainer dataSource={dataSource}>
    <EditableTable config={config} />
    <EditableTableFooter />
  </EditableTableContainer>
</DataEditingModeProvider>;
```

The toggle behaves as the table's own toggle does: switching to View asks
before discarding changes, and the toggle is disabled while a
row is being created and, with form editing, until a row is selected. It
works through portals too, so it can be rendered into a shell toolbar.

Set `mode`, `defaultMode` and `onModeChange` on the provider, not the table.
`useDataEditing()` returns the provider's state and actions to any component
inside it: `mode`, `isEditing`, `canChangeMode`, `startEdit()` and
`cancel()`. `useEditSession()` returns the table's edit session.

See `EditableTableContainer / ExternalModeToggle` in the showcase.

## Building your own editable table

When you need more control than the components give, use the hooks they are
built from.

```tsx
import {
  DataEditingProvider,
  EditButtons,
  useEditableColumns,
  useEditableTable,
} from "@vuu-ui/vuu-data-editing";

const MyEditableTable = ({ config, dataSource }) => {
  const [isEditMode, setIsEditMode] = useState(false);
  const stopEditing = useCallback(() => setIsEditMode(false), []);

  const {
    canCancel,
    canSave,
    dataSource: activeDataSource,
    editSchema,
    editSession,
    isEditSessionReady,
    onCancel,
    onSave,
    rowClassNameGenerators,
  } = useEditableTable({
    dataSource,
    isEditMode,
    onCancel: stopEditing,
    onSave: stopEditing,
  });

  const columns = useEditableColumns({
    columns: config.columns,
    editSchema,
    isEditing: isEditSessionReady,
    undoColumn: true,
  });

  return (
    <>
      <button onClick={() => setIsEditMode(true)}>Edit</button>
      <DataEditingProvider editSession={editSession}>
        <Table
          config={{ ...config, columns, rowClassNameGenerators }}
          dataSource={activeDataSource}
        />
      </DataEditingProvider>
      {isEditSessionReady ? (
        <EditButtons
          canCancel={canCancel}
          canSave={canSave}
          editSession={editSession}
          onCancel={onCancel}
          onSave={onSave}
        />
      ) : null}
    </>
  );
};
```

Things to know:

- Always pass the `dataSource` returned by `useEditableTable` to `Table`. It is
  the source in view mode and the session table while editing. Use
  `sourceDataSource` for anything that should always show the source, such as
  row counts or filters.
- Wait for `isEditSessionReady` before showing edit columns and buttons.
- `useEditableColumns` applies the column edit metadata described in
  [Which columns can be edited](#which-columns-can-be-edited): it narrows by
  the schema, turns `editor` into the cell renderer while editing, and turns
  editing off in view mode.
- When `isEditMode` is omitted, `useEditableTable` reads it from the nearest
  `EditModeProvider`.
- `useEditableTable` also returns `onDelete`, `hasSelection`,
  `isRowSelectable` and `onUndoRowChange` for delete and undo.

## Migrating

`TableWithEditForm` has been folded into `EditableTableContainer`, and the separate
`editable`/`readOnly` props have moved onto the column descriptors.

| Before | After |
| ------ | ----- |
| `<TableWithEditForm ...>` | `<EditableTableContainer editStrategy="form" ...>` |
| `TableWithEditFormTablePanel` | `EditableTableMain` |
| `TableWithEditFormPanel` | `EditableTablePanel` |
| `TableWithEditFormPanelHeader` | `EditableTablePanelHeader` |
| `fields` required for a default form | `fields` optional: generated from the schema and columns |
| `TableWithEditFormMode` | `EditableTableMode` (includes `"create"`) |
| Field (`TableEditorField`, `CreateRowFormField`) with `readOnly: true` | Fields are now `DataValueDescriptor`s: `editable: false` |
| `editable={{ currency: { renderer: "dropdown-cell", values } }}` | `editor: { name: "dropdown-cell", values }` on the `currency` column |
| `editable={{ lotSize: false }}`, `readOnly={["lotSize"]}` | `editable: false` on the `lotSize` column |
| `editable={{ "*": false, description: true }}` | `editable: false` on every column except `description` |

```tsx
// Before
<TableWithEditForm dataSource={dataSource}>
  <TableWithEditFormTablePanel className="page">
    <EditableTable config={config} />
  </TableWithEditFormTablePanel>
  <TableWithEditFormPanel>...</TableWithEditFormPanel>
</TableWithEditForm>

// After
<EditableTableContainer dataSource={dataSource} editStrategy="form">
  <EditableTableMain className="page">
    <EditableTable config={config} />
  </EditableTableMain>
  <EditableTablePanel>...</EditableTablePanel>
</EditableTableContainer>
```

See the showcase examples under `DataEditing / EditableTableContainer` (one per
pattern, including `SessionCreateForm`, `DirectCreateForm`, `FormEditing` and
`DirectFormEditing`) and `DataEditing / EditForms`, and the user-admin
`UsersPage`, `GroupsPage` and `RolesPage`.
