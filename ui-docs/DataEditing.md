# Data Editing patterns

`@vuu-ui/vuu-data-editing` provides the editing building blocks (edit sessions,
hooks, fields and forms). `@vuu-ui/vuu-table-extras` composes them into ready
made patterns. The examples in this folder show each pattern working against
local test data. Start with the highest level component that fits, and drop
down a layer only when you need to. To learn data editing step by step, start
with the [Data editing guide](https://finos.github.io/vuu/ui-docs/Docs/DataEditing.md).

Packages: `@vuu-ui/vuu-data-editing`, `@vuu-ui/vuu-table-extras`, `@vuu-ui/vuu-table`.

| #   | Pattern                         | Use it when                                                              | Example                                       |
| --- | ------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------- |
| 1   | View/Edit toggle                | Users browse a table and occasionally edit several cells, then Save      | `EditableTableContainer / ViewEditToggle`              |
| 1b  | View/Edit toggle outside table | The toggle belongs in the page header, away from the table               | `EditableTableContainer / ExternalModeToggle`          |
| 2   | Insert / update / delete + undo | Users maintain a reference table: add, change and remove rows            | `EditableTableContainer / InsertUpdateDelete`          |
| 2b  | Inline edit, form for new rows  | Cells are edited in a session, but new rows need several values at once  | `EditableTableContainer / SessionCreateForm`           |
| 3   | Custom cell editors             | Some columns need a dropdown or other editor; only some are editable     | `EditableTableContainer / CustomEditors`               |
| 4   | Direct edit                     | Each cell edit should be applied immediately, with no Save/Cancel        | `EditableTableContainer / DirectEdit`                  |
| 4b  | Direct edit with View/Edit      | As 4, but users switch to Edit mode first, to avoid accidental edits      | `EditableTableContainer / DirectEditWithModes`         |
| 4c  | Direct edit, form for new rows  | As 4, with new rows added through a form                                 | `EditableTableContainer / DirectCreateForm`            |
| 5   | Master–detail form              | Rows have many fields, or fields that do not fit in a cell               | `EditableTableContainer / FormEditing`, `EditForms / TableWithForm` |
| 5c  | Master–detail form, direct      | As 5, but each field is saved as it is committed                         | `EditableTableContainer / DirectFormEditing`           |
| 6   | Create row form                 | Rows are added through a form, with client and server validation         | `EditForms / CreateRowWithValidation`         |
| 7   | Custom edit field               | A field needs a non standard editor (list, picker, permissions …)        | `EditForms / CustomEditField`                 |
| 8   | Bulk edit dialog                | Users select rows and edit them together, away from the main table       | `BulkEdit / BulkEditDialog`                   |
| 9   | Unsaved changes                 | Changes must not be lost by accident: confirm discard, force save        | `EditableTableContainer / UnsavedChanges`              |
| 10  | Divergent edit schema           | The session table has different columns from the table being viewed      | `Building blocks / Editing / UseEditableTableWithEditColumns` |

## Layers

1. **Components** – `EditableTableContainer`, `useBulkEditDialog`
   (in `vuu-table-extras`); `EditForm`, `CreateRowForm`, `EditField`,
   `EditButtons` (in `vuu-data-editing`). Use these first.
2. **Hooks** – `useEditableTable`, `useEditableColumns`, `useEditForm`,
   `useCustomEditField`, `useConfirmDiscard`, `useEditSessionState`. Use these to build your own
   layout around the same behaviour.
3. **Core** – `EditSession`, `DirectEditSession`, `DataEditingProvider`,
   `EditModeToggle`, `EditModeProvider`. Use these when the hooks do not fit.

## Also in this area

- **Building blocks** – the lower layers on their own: edit sessions on a
  `Table` (`Editing`, with its own notes), inline add row, an inline edit form,
  and forms over a session table.
- **Trader limits** – a complete limits screen built from the patterns above.
