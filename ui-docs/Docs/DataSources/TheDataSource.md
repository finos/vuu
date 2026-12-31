# The DataSource interface

Every data source implements the `DataSource` interface, from
`@vuu-ui/vuu-data-types`. Most applications only create one, hand it to a
`Table`, and change its sort or filter. This page covers the rest, for when you
write a component that reads data itself.

## Create one

A data source starts with a table, and optionally the config it should open
with:

```tsx
const dataSource = new VuuDataSource({
  table: { module: "SIMUL", table: "instruments" },
  columns: ["ric", "description", "currency"],
  sort: { sortDefs: [{ column: "ric", sortType: "A" }] },
  filterSpec: { filter: 'currency = "USD"' },
});
```

Nothing is requested until something subscribes. A data source has one
subscriber, so give each component its own, even when two of them show the same
table.

## Subscribe

`subscribe` takes the first range of rows to send, and a callback for the
messages that follow. This component shows the first four rows of a table
without using a `Table`:

```tsx
import { Card, StackLayout, Text } from "@salt-ds/core";
import { useData } from "@vuu-ui/core";
import { type DataRowFunc, dataRowFactory } from "@vuu-ui/vuu-table";
import type { DataRow } from "@vuu-ui/vuu-table-types";
import { Range } from "@vuu-ui/vuu-utils";
import { useEffect, useState } from "react";

const table = { module: "SIMUL", table: "instrumentPrices" };

const PriceCards = () => {
  const { VuuDataSource } = useData();
  const [rows, setRows] = useState<DataRow[]>([]);

  useEffect(() => {
    const dataSource = new VuuDataSource({
      columns: ["ric", "bid", "ask"],
      table,
    });
    let toDataRow: DataRowFunc;

    dataSource.subscribe({ range: Range(0, 4) }, (message) => {
      if (message.type === "subscribed") {
        const { columns, tableSchema } = message;
        [toDataRow] = dataRowFactory([...columns], tableSchema.columns);
      } else if (message.type === "viewport-update" && message.rows) {
        const updates = message.rows.map((row) => toDataRow(row));
        setRows((current) => {
          const next = current.slice();
          for (const row of updates) {
            next[row.index] = row;
          }
          return next;
        });
      }
    });

    return () => dataSource.unsubscribe();
  }, [VuuDataSource]);

  return (
    <StackLayout direction="row" gap={1}>
      {rows.map(({ ask, bid, key, ric }) => (
        <Card key={key}>
          <Text styleAs="label">{ric}</Text>
          <Text>
            {Number(bid).toFixed(2)} / {Number(ask).toFixed(2)}
          </Text>
        </Card>
      ))}
    </StackLayout>
  );
};
```

The messages to handle are:

| Message            | Meaning                                                                                                   |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| `subscribed`       | The subscription is open. Carries the subscribed `columns` and the `tableSchema`.                         |
| `viewport-update`  | Carries `rows`, the new row count as `size`, or both. After the first, `rows` may hold only the rows that changed, so place each one by its row index. |
| `viewport-clear`   | The connection has closed. Remove every row. New ones follow if it is restored.                           |
| `subscribe-failed` | The subscription could not be opened, or a session table has gone. `msg` says why.                        |

## Range

Set `range` as the rows in view change. Use `Range`, from `@vuu-ui/vuu-utils`.
`to` is not included:

```tsx
dataSource.range = Range(20, 40);
```

The data source sends the rows the component doesn't already have. A third
argument asks for extra rows either side, which a `Table` uses for its
`renderBufferSize`.

## Config

`config` holds the columns, sort, filter, grouping and aggregations together.
Read it to save the user's view, and set it to restore one:

```tsx
save(dataSource.config);

dataSource.config = { ...dataSource.config, ...savedConfig };
```

Each part is also a property: `columns`, `sort`, `groupBy`, `aggregations`. Set
the filter with `setFilter` and `clearFilter`.
[Viewports](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/Viewports.md) shows each of them, and
[Filtering a DataSource](https://finos.github.io/vuu/ui-docs/Docs/Filtering/DataSourceFiltering.md) covers filters
and base filters.

## Events

The subscriber's callback gets the data. Anything else that cares about the data
source, such as a footer or a toolbar, listens for events:

```tsx
useEffect(() => {
  const handleResize = (size: number) => setRowCount(size);
  dataSource.on("resize", handleResize);
  return () => {
    dataSource.removeListener("resize", handleResize);
  };
}, [dataSource]);
```

| Event                                        | Emitted when                                                           |
| -------------------------------------------- | ---------------------------------------------------------------------- |
| `subscribed`, `unsubscribed`                 | The subscription opens or closes.                                      |
| `resize`                                     | The number of rows changes.                                            |
| `range`, `page-count`                        | The range in view, or the number of pages of that size, changes.       |
| `config`                                     | The columns, sort, filter, grouping or aggregations change. The fourth argument says which, as in `filterChanged`. |
| `row-selection`                              | The selection changes. Passes the number of selected rows.             |
| `suspended`, `resumed`, `disabled`, `enabled` | The data source is paused or restarted.                               |
| `freeze`                                     | The data source is frozen or unfrozen.                                 |
| `busy`                                       | The data source starts or stops being busy. Passes `busy`, a boolean. A Table does not respond to the user while its data source is busy: see [Busy state](https://finos.github.io/vuu/ui-docs/Docs/Table/Layout.md#busy-state). |
| `visual-link-created`, `visual-link-removed` | A [visual link](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/VisualLinks.md) changes.         |

Unsubscribing removes every listener, so add them again if you subscribe again.

## Dispose of it

A `Table` subscribes to the data source you give it, but never unsubscribes.
When the `Table` unmounts, it suspends the data source, so that a table moved
from one part of a layout to another carries on where it was. If nothing resumes
it, a `VuuDataSource` is disabled after three seconds: the server stops sending
updates, but keeps the viewport.

When you create a data source that lives as long as the page, there is nothing
to do. When you create them as the user works, for example one for each dialog
they open, unsubscribe when you've finished with each one. Wait until the
`Table` has unmounted:

```tsx
const [dataSource, setDataSource] = useState<DataSource>();

useEffect(() => {
  const ds = new VuuDataSource({ table });
  setDataSource(ds);
  return () => {
    setDataSource(undefined);
    setTimeout(() => ds.unsubscribe(), 0);
  };
}, [VuuDataSource, table]);
```

## Optional methods

Many members of the interface are optional, because not every data source can do
them. TypeScript makes you check, as in `dataSource.rpcRequest?.(…)`. The main
ones are RPC calls (`rpcRequest`), freezing (`freeze`, `unfreeze`) and editing
(`editCell`, `addRow`, `createSessionDataSource`).
[Local data](https://finos.github.io/vuu/ui-docs/Docs/DataSources/LocalData.md) lists what each local data source supports.
