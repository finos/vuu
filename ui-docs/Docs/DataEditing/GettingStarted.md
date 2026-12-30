# Getting Started with Data Editing

This guide adds editing to a table of instruments: first in the table itself,
then with a form beside the table.

## What you need

- **Packages:** `@vuu-ui/vuu-data-editing` and `@vuu-ui/vuu-table-extras`.
- **A data source** for the table, for example a `VuuDataSource` created with
  `useData()`.
- **A server table that supports editing.** Edits are made in a session table,
  so the module that owns the table must:
  - handle `createSessionTable` and `endEditSession` (the core Vuu
    session-table RPC handlers provide these), and
  - provide an edit RPC handler, for example one based on
    `EditSessionRpcHandler`, implementing the edits you want to allow:
    `editCell`, `addRow` and `deleteSelectedRows`.

You don't need a server for local development or tests. Wrap your component in
`LocalDataSourceProvider` from `@vuu-ui/vuu-data-test`, which implements all of
this in the browser. See [Testing](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/Testing.md).

## Step 1: an editable table

`EditableTableContainer` is a `Table` with a View/Edit toggle. Switching to Edit starts
an edit session. Save applies the edits; Cancel throws them away.

```tsx
import { EditableTableContainer } from "@vuu-ui/vuu-table-extras";
import type { TableConfig } from "@vuu-ui/vuu-table-types";
import { useData } from "@vuu-ui/core";
import { useMemo } from "react";

const config: TableConfig = {
  columns: [
    { name: "ric", serverDataType: "string", editable: false },
    { name: "description", serverDataType: "string" },
    { name: "currency", serverDataType: "string" },
    { name: "lotSize", serverDataType: "int" },
  ],
};

export const Instruments = () => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: ["ric", "description", "currency", "lotSize"],
        table: { module: "SIMUL", table: "instruments" },
      }),
    [VuuDataSource],
  );

  return (
    <EditableTableContainer config={config} dataSource={dataSource} />
  );
};
```

By default every column the server allows can be edited, except the
server-maintained `vuuCreatedTimestamp`, `vuuUpdatedTimestamp` and `vuuMsg`.
Edit options live on the column descriptors in `config.columns`:
`editable: false` makes `ric` read-only, and `editor` chooses how a value is
edited:

```tsx
const config: TableConfig = {
  columns: [
    { name: "ric", serverDataType: "string", editable: false },
    { name: "description", serverDataType: "string" },
    {
      name: "currency",
      serverDataType: "string",
      editor: { name: "dropdown-cell", values: ["EUR", "GBP", "USD"] },
    },
    { name: "lotSize", serverDataType: "int" },
  ],
};
```

A column can narrow what the server allows, never widen it. See
[Which columns can be edited](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditableTables.md#which-columns-can-be-edited).

## Step 2: insert, delete and undo

These props let the user add and remove rows:

```tsx
const config: TableConfig = {
  columns: [
    // the key can be set on a new row but not changed afterwards
    { name: "ric", editable: { insert: true, update: false } },
    // ...
  ],
};

<EditableTableContainer
  allowDelete
  config={config}
  dataSource={dataSource}
  showInlineAddRow
  undoColumn
/>;
```

- `showInlineAddRow` shows an empty row at the top of the table. The user
  fills it in to add a row.
- `allowDelete` adds a Delete button that marks the selected rows as deleted.
  Nothing is removed until the user saves.
- `undoColumn` adds an undo button to every changed, added or deleted row.

New rows often need several values entered together. To add them with a form
in a side panel instead, while still editing existing rows in the table, use
`createStrategy="form"`:

```tsx
<EditableTableContainer
  config={config}
  createStrategy="form"
  createTitle="New instrument"
  dataSource={dataSource}
/>
```

The form is generated from the table's schema and columns. The new row joins
the edit session and is saved with everything else.

## Step 3: a table with an edit form

Some data is easier to edit in a form. With `editStrategy="form"`,
`EditableTableContainer` shows the selected row in a form, in a side panel beside the
table. The user clicks Edit to change it, or New to add a row. The form is
generated from the columns, using the same `editable` and `editor` metadata:

```tsx
<EditableTableContainer
  config={config}
  createTitle="New instrument"
  dataSource={dataSource}
  editStrategy="form"
  formTitle={(row) => `Instrument ${row.ric}`}
  validate={({ lotSize }) =>
    typeof lotSize === "number" && lotSize <= 0
      ? { lotSize: "Lot size must be greater than zero" }
      : undefined
  }
/>
```

With `ric` as `{ insert: true, update: false }`, the create form lets the user
enter it and the edit form shows it read-only.

The panel opens when a row is selected; pass `panelVisibility="always"` to keep
it open. Row selection is locked while the form is being edited, so the user
can't lose their changes by clicking another row. Pass `allowCreate={false}`
to hide New. To choose the fields, pass `fields` (a list of
`DataValueDescriptor`). To use your own page layout or form content, for
example tabs, pass `children` that compose the pieces `EditableTableContainer` is built
from (see
[Composing your own layout](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditableTables.md#composing-your-own-layout)).

## Step 4: edit without a session

Everything above stages edits in a session and saves them together. For data
where each change should go to the server straight away, use
`editModel="direct"`. It works with every strategy:

```tsx
// Spreadsheet-style: each cell is saved as it is committed
<EditableTableContainer config={config} dataSource={dataSource} editModel="direct" />

// Form: each field is saved as it is committed; Done ends editing
<EditableTableContainer
  config={config}
  dataSource={dataSource}
  editModel="direct"
  editStrategy="form"
/>
```

See [Choosing an editing model](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/ChoosingAModel.md).

## Next steps

- Ask before saving changes, showing the changed rows: pass `confirmSubmit`. Pass a function to ask in your own way.
  Asking before discarding them is on by default. See
  [Editable tables](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditableTables.md).
- Lay out your own form with `EditForm` and `EditField`. See
  [Edit forms](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditForms.md).
- Fill dropdowns from another Vuu table. See [Lookups](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/Lookups.md).
- Show save failures to the user. See [Error handling](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/ErrorHandling.md).
- Not sure a session table is right for your data? See
  [Choosing an editing model](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/ChoosingAModel.md).
