# Data Editing

`@vuu-ui/vuu-data-editing` lets users edit Vuu table data from the UI, either
in a table or in a form. Edits are made in a temporary, server-side _session
table_ and applied to the source table only when the user saves, so other users
never see half-finished changes.

- [Getting started](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/GettingStarted.md): an editable table and a table with
  an edit form in a few lines of code.
- [Concepts and lifecycle](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/Concepts.md): edit sessions, session tables, edit
  state and the lifecycle.
- [Choosing an editing model](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/ChoosingAModel.md): staged session or direct
  edit.
- [Editable tables](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditableTables.md): `EditableTableContainer`, with inline or
  form editing, column edit metadata, generated forms, insert, delete, undo
  and cell editors.
- [Edit forms](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditForms.md): `EditForm`, `CreateRowForm`, fields,
  custom fields and validation.
- [Lookups](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/Lookups.md): dropdowns filled from a Vuu table.
- [Bulk editing](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/BulkEditing.md): edit many rows at once in a dialog.
- [Divergent edit tables](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/DivergentEditTables.md): when the edit table has a
  different schema from the view table.
- [Error handling](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/ErrorHandling.md): rejected edits, stale saves and
  `onError`.
- [Testing](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/Testing.md): testing editing code without a server.
- [Filtering while editing](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/FilteringWhileEditing.md): one filter across View and Edit
  modes, with a `FilterProvider`.
- [Import and templates](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/ImportAndTemplates.md): CSV templates and imports
  on `EditableTableContainer`, from toolbars, menus and empty states.
- [API reference](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/ApiReference.md): every component, hook and type, with
  its props and defaults.

## Layers

The API comes in four layers. Start at the top, and drop down a layer only
when you need more control.

| Layer | What you get | Exports |
| ----- | ------------ | ------- |
| Pattern components | A complete editing UI, configured with props | `EditableTableContainer`, `useBulkEditDialog` (`@vuu-ui/vuu-table-extras`); `EditForm`, `CreateRowForm` (`@vuu-ui/vuu-data-editing`) |
| Composable components | The pieces the table patterns are built from, arranged in your own layout as `children` of `EditableTableContainer` | `EditableTableMain`, `EditableTablePanel`, `EditableTablePanelHeader`, `EditableTable`, `TableEditorForm`, `TableEditorCreateForm`, `TableEditorPlaceholder`, `EditableTableFooter`, `EditableTableToolbar`, `TableEditorButtons`, `TableEditorModeToggle`, `TableEditorEditButton`, `TableEditorNewButton`, `TableEditorTemplateButton`, `TableEditorImportButton`, `TableEditorPanelCloseButton`, `useTableEditor` (`@vuu-ui/vuu-table-extras`) |
| Composable hooks | The state and handlers behind the patterns, for your own layout | `useEditableTable`, `useEditableColumns`, `useEditForm`, `useEditSessionState`, `useCustomEditField`, `useConfirmDiscard`, `useLookupOptions` |
| Primitives | The building blocks | `EditSession`, `DirectEditSession`, `DataEditingProvider`, `EditModeProvider`, `EditField`, `EditButtons`, cell renderers |

Every pattern described here has a working example in the showcase, under
**Data Editing**.
