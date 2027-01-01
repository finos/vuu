# VUU data editing design

## Purpose

`@vuu-ui/vuu-data-editing` is the home for VUU's reusable data editing
features. It coordinates edit-session state with editable data sources and
provides React integrations for edit-mode controls.

The package is organised in layers. Applications should start at the highest
layer that fits and drop down only when they need more control:

1. **Pattern components** – `EditForm`, `CreateRowForm` (this package) and
   `EditableTableContainer`, `BulkEditDialog`
   (`@vuu-ui/vuu-table-extras`).
2. **Composable hooks** – `useEditableTable`, `useEditForm`,
   `useEditableColumns`, `useEditSessionState`, `useLookupOptions`,
   `useConfirmDiscard`, `useCustomEditField`.
3. **Primitives** – `EditSession`, `DirectEditSession`, `DataEditingProvider`,
   `EditModeProvider`, `EditField`, `EditButtons`, cell renderers.

Errors raised by asynchronous edit operations are routed to an optional
`onError(error, operation)` callback (`EditErrorHandler`). When no handler is
supplied they are logged with `console.error`, so failures are never silently
swallowed.

## Architecture

`useEditableTable` creates or accepts a source data source and owns an
`EditSession`. The session calls `createSessionDataSource` with a `CopyOption`
and tracks cell edits and row changes against the returned data source.

The hook exposes `dataSource` as the lifecycle-selected active data source for
direct use by `Table`, plus `sourceDataSource` for source-only statistics,
filters, menus, and external workflows. During inline editing, React passes the
session data source to `Table`; after save or cancel succeeds it passes the
source data source back. `useDataSource` owns subscription suspend/resume and
ignores callbacks from obsolete data-source bindings.

`DataEditingProvider` makes the session available to nested controls, while
`EditButtons` reflects session state in the available editing actions.

### Direct editing

Some services allow cells to be edited directly on the source table, without a
session table. For these, use `DirectEditSession`. It has no begin/end
lifecycle and does not track edits: `commit` sends `editCell` straight to the
source data source and returns the server response.

```tsx
const editSession = useMemo(
  () => new DirectEditSession({ dataSource }),
  [dataSource],
);
<DataEditingProvider editSession={editSession}>
  <Table dataSource={dataSource} config={config} />
</DataEditingProvider>;
```

Both `EditSession` and `DirectEditSession` implement `TableEditSession`, the
subset of behaviour `Table` cells rely on (`commit`, `cancel`, `inEditMode`,
`isCellEdited` and `cellEditChanged` events).

`cancel` is invoked when the user abandons an in-progress cell edit (Escape).
Typed values are only sent to the session on commit, so cancelling never sends
an RPC. `EditSession.cancel` discards any invalid edit recorded for the cell,
restoring a previously committed valid edit if there was one.

`DataEditingProvider` accepts any `TableEditSession`. Two hooks read it:

- `useTableEditSession` returns whatever session is provided. Table cells use
  it to commit and cancel edits.
- `useEditSession` returns the session only if it is a staged `EditSession`,
  otherwise `undefined` (or throws, when called with `true`). Features that only
  a staged session supports (inline add row, undo row change, edit mode) use it.

## RPC routing

`EditSession` resolves the target of every editing RPC through its `dataSource`
getter:

```ts
get dataSource() {
  return this.#sessionDataSource ?? this.#sourceTableDataSource;
}
```

`#sessionDataSource` is assigned by `begin()`, so before an edit session starts
these operations address the source table, and once the lifecycle is `active`
they all address the session table:

| Method | Target once active |
| ------ | ------------------ |
| `deleteSelectedRows` | session data source |
| `addRow` / `addNewRow` | session data source |
| `commit` → `editCell` | session data source |
| `undoRowChange` | session data source |
| `end` → `endEditSession` | session data source |

`begin()` is the one deliberate exception: it calls
`createSessionDataSource` / `beginEditSession` on `#sourceTableDataSource`
directly rather than through the getter, because the session table does not yet
exist. The `createSessionTable` handler is therefore resolved against the source
table's viewport, and the source data source must be subscribed before edit mode
is entered.

For a remote `VuuDataSource`, the session instance issues its RPCs against its
own viewport, so it must have completed its subscription first — which is what
`isEditSessionReady` gates on. Because the server removes session tables when a
WebSocket disconnects, `ServerProxy` drops session-table viewports on
`"disconnected"` and posts `subscribe-failed` rather than attempting to
resubscribe them on reconnect. The session `VuuDataSource` then unsubscribes
itself; `EditSession` listens for `"unsubscribed"` on the active session data
source to cleanly end the session without sending an `endEditSession` RPC, and
`useEditableTable` calls `onCancel` so the table exits edit mode and resumes the
source data source.

## Divergent edit tables

The edit (session) table does not always share the view table's schema. By
default the session data source is built from the view data source config, which
would carry view-only columns — and any filter, `groupBy`, `sort`, or
aggregations that reference them — onto a table that does not have them.

`EditSession` and `useEditableTable` are deliberately unaware of this: neither
accepts a schema, an expected table, or any other transport-specific
configuration. `useEditableTable`'s contract is exactly:

```ts
useEditableTable({
  dataSource: viewDataSource, // subscribed; carries the createSessionTable RPC
  isEditMode,
  onCancel,
  onSave,
});
```

Divergence is instead configured where the view data source is constructed, via
an opaque `session` property:

```ts
new VuuDataSource({
  table: VIEW_TABLE,
  columns: VIEW_COLUMNS,
  session: {
    table: EDIT_TABLE, // stable VuuTable
    columns: EDIT_COLUMNS, // stable string[]
  },
});
```

`createSessionDataSource` / `beginEditSession` apply this internally: given
`session.columns`, the session config is built from `sessionDataSourceConfig`
rather than inheriting the view config; `session.table` is checked against the
module of the server-assigned session table. A call-time
`SessionDataSourceOverrides` argument (used by `CsvUpload`/`exportToCsv`, whose
target data source is often shared and not under the caller's construction
control) always takes precedence over the data source's own `session` config
when both are present. `EditSession.begin()` never supplies one — it calls
`createSessionDataSource(copyOption, sessionType)` with no third argument, so
for editing the effective overrides are always whatever the data source was
constructed with. The session table name itself is always server-generated.

This only affects how the session data source is constructed. Which data
source subsequent operations target is unchanged — see [RPC
routing](#rpc-routing).

Once the session table schema arrives, `reconcileWithSessionSchema` prunes
`rowDefaults` entries that the edit table does not have, and discards pending
edits if the key column differs — row edits, deletes, and undo state are all
keyed by row key and cannot cross a key-column change. The hook invokes it on
`subscribed`, since a remote session table has no schema at the point `begin()`
resolves.

The hook returns `editSchema` for consumers rendering a single `Table` across
both modes: the returned `dataSource` swaps column sets on entering edit mode,
so column descriptors must be rebuilt rather than reused. `editSchema` is the
session table's schema, limited to the columns the source DataSource's
`session.columns` asks for, if any. `useEditableColumns` shows the table
config's columns that the data shown has, with their config settings, and adds
no others: those in `schema` in view mode, in `editSchema` in edit mode. Client
and calculated columns are always shown. The session blueprint decides which
columns can be edited, the table config decides which are shown, so one config
serves both modes. This matters for cell editing in
particular: `editCell` sends a column name to the session table, so it must be
in the edit schema. `rowDefaults` naming
view-only columns are dropped by `reconcileWithSessionSchema` rather than sent.

## Filtering while editing

A session table copied with `All` holds the rows of the viewport that asks for
it, after that viewport's filter and sort. So a session begun on a filtered
table can only narrow its filter. Inside a `FilterProvider` the session copies
every row instead, and its filter follows the table's.

### Copy source

`createSessionDataSource` and `beginEditSession` take an optional `copyFrom`
data source: a viewport on the same table whose rows are copied. The RPC goes
through `copyFrom`, but the session still takes its config and its
`#sourceTableDataSource` from the data source the method is called on. That
data source is the one `Table` and `useChartOptions` suspend and resume, and
`isSessionDataSourceOf` must still match it, so the visible source keeps
ownership of the session.

`EditSession` takes a `createCopySource` factory. In `begin`, for `All` only, it
calls the factory. The copy source is passed to the session APIs with no
overrides, so the source's own session config applies. It is exposed as
`copySource` and released when `begin` fails or the session ends. `Selected`
and `Empty` sessions never build one.

A new copy source is subscribed with `NULL_RANGE`, so it holds an unfiltered
viewport but sends no rows. The server copies an `All` session table from the
viewport's keys, which it builds when the viewport first runs, not when it is
created. So `begin` waits for the copy source's first size update, which the
server sends after that first run, even when the size is 0, before sending
`createSessionTable`.

### Opt-in

`EditFilteringProvider` sets a boolean context read by `useEditFiltering`.
`FilterProvider` renders it. The flag lives here rather than in
`@vuu-ui/vuu-filters` because `vuu-filters` already depends on this package.
`useEditableTable` supplies `createCopySource` only when the flag is set and
the source has a `table`: a data source from `useData().VuuDataSource`, with
the source's config minus filter, aggregations and grouping, on the same
`session`. It is created even when the source has no filter, because a filter
applied during the session would otherwise limit the typeahead suggestions
taken from the copy source.

### Mirroring the filter

`useEditableTable` applies the source's filter to the session data source when
the session starts and on each of the source's `config` events, when there is
a copy source and the source has no `session.columns`. A divergent session
table may lack the filtered columns, so it keeps no filter. The suspended
source still emits `config`: `ArrayDataSource` emits it whatever its status.

The session filter is `(<filter>) or vuuAction in ["addRow","editCell","deleteRow"]`,
so changed rows stay visible until save or cancel. That depends on the server
setting `vuuAction` on each change; a server that sets it only on delete hides
edited and added rows that don't match.

### Suggestions

`getDataItemEditControl` renders its typeahead as `EditControlTypeahead`,
passing its `purpose`. For `edit`, it reads the copy source with
`useEditSuggestionsSource` and passes it to `useTypeaheadSuggestions`, so
suggestions come from the unfiltered viewport while the session has one, and
from the enclosing `DataSourceProvider` otherwise. For `filter`, suggestions
stay those of the filtered table.

`TypeaheadCell` in `@vuu-ui/vuu-table-extras` reads the copy source with
`useEditSuggestionsSource` and passes it to `useTypeaheadSuggestions`, falling
back to the table's own data source. The same suggestions check a typed value
before commit unless the editor has `allowFreeText`.

## Row operations lifecycle (add, delete, undo)

### Added row tracking

Newly inserted rows are tracked by key in `#addedRowKeys: Set<string>`. Keys are captured directly at `addRow()` time from the RPC response map (`response.data.key`).

Tracking keys separately from the `addCount` counter allows `EditSession` to identify inserted rows across their full lifecycle, even if their `vuuAction` is subsequently overwritten (for example, by a soft delete). Row keys are resolved synchronously upon `addRow` RPC completion without relying on cell renderers or viewport visibility.

### Deletions and selection clearing

`deleteSelectedRows` captures `selectedRowsCount` from the data source and issues the delete RPC against the active session table. On success:
1. If the server returns `response.data.deletedKeys`, `EditSession` checks each key against `#addedRowKeys`:
   - Deleting an uncommitted added row cancels out the addition (`#addedRowKeys.delete(key)`, any cell edits on that row in `#rowEdits` are discarded, and `addCount` decrements).
   - Deleting an existing source row increments `deleteCount`.
   - If `deletedKeys` is omitted, `deleteCount` increments by `selectedRowsCount` as a fallback.
2. Selection is explicitly cleared via `dataSource.select({ type: "DESELECT_ALL" })`. This ensures that rows marked for deletion do not remain selected, immediately disabling the Delete button and preventing duplicate deletions that would artificially inflate `deleteCount`.
3. In addition, `useEditableTable` exports `isRowSelectable: (row) => !isEditRowReadOnly(row)` so consumers can prevent soft-deleted rows from being re-selected in the table.

Server-side contract: when soft-deleting a row whose `vuuAction` is `"addRow"` (an uncommitted insert), the server should remove the row outright rather than mark it `"deleteRow"` — there is no prior state to restore, and a pending-delete marker would leave a ghost row that can neither be saved nor undone. The mock server (`VuuModule` in `vuu-data-test`) implements this rule.

### Undo reconciliation

When `undoRowChange(key, action)` is called on a row:
- If `action === "deleteRow"`, `deleteCount` is decremented.
- If the row was an inserted row (`action === "addRow"` or key exists in `#addedRowKeys`), `addCount` is also decremented and the key is removed from `#addedRowKeys`. In addition, if selection is active (`selectedRowsCount !== 0`), `dataSource.select({ type: "DESELECT_ROW", rowKey: key, preserveExistingSelection: true })` is dispatched so that removing the row does not leave behind a stale selection count that would keep the Delete button enabled.

This decouples the client from requiring the remote server to return an extra response flag: when an added row is soft-deleted and then undone, the client correctly decrements both counters and returns `editState` to `"clean"`.

## Files

| File                          | Responsibility                                                                                                                     |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `src/EditSession.tsx`         | Implements the edit-session lifecycle, change tracking, row operations, validation state, save, cancel, and stale-update handling. |
| `src/useEditableTable.ts`     | Connects an `EditSession` to React and a VUU data source, exposing handlers and state for editable tables.                         |
| `src/EditFilteringProvider.tsx` | Opt-in flag for filtering across View and Edit modes; rendered by `FilterProvider`.                                                |
| `src/TableEditSession.ts`     | Defines the `TableEditSession` interface implemented by both edit session types.                                                   |
| `src/DirectEditSession.ts`    | Implements direct editing against the source table, with no session table or edit tracking.                                       |
| `src/DataEditingProvider.tsx` | Provides the active `TableEditSession` through React context (`useTableEditSession`, `useEditSession`).                             |
| `src/EditModeProvider.tsx`    | Provides shared view/edit mode state for editing controls.                                                                         |
| `src/EditButtons.tsx`         | Renders save, cancel, delete, and add-row controls based on edit-session state.                                                    |
| `src/edit-utils.tsx`          | Supplies user-facing stale-update messages and per-row edit errors (`withDataRowEditErrors`).                                       |
| `src/edit-errors.ts`          | Defines `EditOperation` and `EditErrorHandler`; reports errors to `onError` or the console.                                        |
| `src/useEditableColumns.ts`   | Builds edit-mode column descriptors from column `editable`/`editor` metadata and the schema, including divergent edit schemas.    |
| `src/useEditSessionState.ts`  | Subscribes to an `EditSession` and returns its edit state, counters and lifecycle.                                                 |
| `src/useConfirmDiscard.ts`    | Returns a `confirmCancel` callback that asks before discarding unsaved edits.                                                      |
| `src/useEditForm.ts`          | Form state for editing or creating one row in its own edit session.                                                                |
| `src/edit-form/`              | `EditForm`, `CreateRowForm` and `EditFormContext` (`useEditFormContext`).                                                          |
| `src/edit-field/`             | `EditField`: a form field bound to the form's edit session; given a `column`, its control comes from `getDataItemEditControl`.     |
| `src/edit-control/`           | `getDataItemEditControl`, the single place that picks an edit control for a `DataValueDescriptor` (forms, filters, bulk edit), `EditControlTypeahead` and `useEditSuggestionsSource`. |
| `src/form-fields.ts`          | `getFormFields`: generates form field descriptors from the schema and table columns, for edit or create.                           |
| `src/useCustomEditField.ts`   | Connects a custom field control to the enclosing edit form.                                                                        |
| `src/lookup-values/`          | `useLookupValues` and `useLookupOptions`, which load options from lookup tables.                                                   |
| `src/index.ts`                | Defines the package's public API.                                                                                                  |

The pattern components built on this package live in `@vuu-ui/vuu-table-extras`:
`EditableTableContainer` (`src/editable-table/`, inline or form editing, built from the
`src/table-editor/` pieces) and `useBulkEditDialog` (`src/bulk-edit-dialog/`).

## Dependencies

Data-source and protocol contracts come from the VUU type packages. Shared
formatting, event, RPC, and React utilities remain in `@vuu-ui/vuu-utils`;
this package depends on them rather than duplicating unrelated utilities.
