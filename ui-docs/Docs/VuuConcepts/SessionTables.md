# Session tables

A session table is a table the server creates for one user's connection. Only
that user sees it, and the server deletes it when the user is done with it, or
when the connection closes. Vuu uses session tables for work a user does before
sharing it: editing rows, importing a file, building a basket.

To the UI, a session table is a table like any other. Its name starts with
`session`, and a data source subscribes to it in the usual way.

## Edit sessions

The most common use is editing. Rather than change a table that everyone sees,
the UI asks the server to copy the rows to edit into a session table. The user
edits the copy, then saves, and the server applies every change to the source
table at once; or cancels, and the copy is thrown away. Other users never see
half-finished changes.

A data source creates the session table, and a data source for it, with
`createSessionDataSource`:

```tsx
const sessionDataSource = await dataSource.createSessionDataSource?.("Selected");

// ... the user edits rows in sessionDataSource ...

await sessionDataSource.endEditSession?.(true); // save; false to cancel
```

The argument says which rows to copy: `"All"`, `"Selected"` or `"Empty"`, for
adding new rows. `endEditSession` ends the session, and the server deletes the
session table.

You rarely call these yourself. The components in `@vuu-ui/vuu-data-editing`
and `@vuu-ui/vuu-table-extras` manage the edit session for you. The [Data
editing guide](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/Concepts.md) covers edit sessions in full:
their states, new rows, deleted rows, saving and errors.

## Session tables from the server

A [menu action](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/RPCAndMenus.md) on the server can also create a session
table, and tell the UI to open it, for example in a form or a dialog. The
response carries an `OPEN_DIALOG_ACTION` that names the session table.

## Lifetime

A session table belongs to the websocket connection that created it. The server
deletes it when:

- the edit session ends, saved or cancelled, or
- the connection closes.

So a session table never outlives the user's connection, and a user who
reconnects starts again. See
[Tables](https://vuu.finos.org/desktop/docs/providers_tables_viewports/tables)
in the server docs.

The server offers no menus or [visual links](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/VisualLinks.md) on session
tables.
