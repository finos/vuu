# Your first table

A `Table` needs two things: a `config` that lists its columns, and a
`dataSource` that supplies its rows. This one uses an `ArrayDataSource`, so it
needs no server.

```bash
npm install @vuu-ui/vuu-table @vuu-ui/vuu-table-types @vuu-ui/vuu-data-local @vuu-ui/vuu-theme @vuu-ui/vuu-icons @salt-ds/core
```

```tsx
import { ArrayDataSource } from "@vuu-ui/vuu-data-local";
import { Table } from "@vuu-ui/vuu-table";
import type { ColumnDescriptor, TableConfig } from "@vuu-ui/vuu-table-types";
import { useMemo } from "react";

const stockColumns: ColumnDescriptor[] = [
  { name: "ric", label: "RIC", serverDataType: "string", width: 90 },
  { name: "name", label: "Name", serverDataType: "string", width: 170 },
  { name: "price", label: "Price", serverDataType: "double", width: 90 },
  // ...
];

const stockData = [
  ["AAPL.OQ", "Apple Inc", 227.52 /* ... */],
  ["MSFT.OQ", "Microsoft Corp", 438.11 /* ... */],
  // ...
];

export const BasicTable = () => {
  const config = useMemo<TableConfig>(() => ({ columns: stockColumns }), []);

  const dataSource = useMemo(
    () =>
      new ArrayDataSource({
        columnDescriptors: stockColumns,
        data: stockData,
        keyColumn: "ric",
      }),
    [],
  );

  return (
    <Table config={config} dataSource={dataSource} height={360} width={800} />
  );
};
```

Memoize both `config` and `dataSource`. A new data source on every render tears
down the subscription and starts again.

To style the table, wrap your application in the Salt provider with the Vuu
theme, as [Theming in five minutes](https://finos.github.io/vuu/ui-docs/Docs/GettingStarted/Theming.md) shows.

## Server data

To show a Vuu server table instead, change only the data source. Take
`VuuDataSource` from `useData()`, and give it the server table:

```tsx
import { useData } from "@vuu-ui/core";

const { VuuDataSource } = useData();
const dataSource = useMemo(
  () => new VuuDataSource({ table: { module: "SIMUL", table: "instruments" } }),
  [VuuDataSource],
);
```

[Connecting to a Vuu server](https://finos.github.io/vuu/ui-docs/Docs/GettingStarted/ConnectingToAServer.md) shows how the
application connects and provides `VuuDataSource`.

## Next

The [Table guide](https://finos.github.io/vuu/ui-docs/Docs/Table/GettingStarted.md) carries on from here: sizing,
server data with a table schema, and saving the user's column changes. Then
columns, formatting, selection, sorting and grouping.
