# Local data

`@vuu-ui/vuu-data-local` has three data sources that hold their data in the
browser: one for rows, one for JSON and one for trees.

## ArrayDataSource

Use `ArrayDataSource` for a fixed set of rows: a lookup list, the result of a
REST call, or sample data.

```tsx
import { ArrayDataSource } from "@vuu-ui/vuu-data-local";

const columns: ColumnDescriptor[] = [
  { name: "ric", serverDataType: "string" },
  { name: "name", serverDataType: "string" },
  { name: "price", serverDataType: "double" },
];

const dataSource = new ArrayDataSource({
  columnDescriptors: columns,
  data: [
    ["AAPL.OQ", "Apple Inc", 227.52],
    ["MSFT.OQ", "Microsoft Corp", 438.11],
  ],
  keyColumn: "ric",
});
```

- `data` is an array of rows, each an array of values in the order of
  `columnDescriptors`. If your values are in another order, pass a `dataMap` from
  column name to position.
- `keyColumn` names the column with a unique value for each row. The default is
  the first column.
- Give every column a `serverDataType`. Without one it is treated as a string.

It sorts, filters, groups and aggregates in the browser, through the same
properties as a `VuuDataSource`, and it can be selected, paged and frozen.
Freezing works by filtering on creation time, so it needs a
`vuuCreatedTimestamp` column.

### Changing the rows

The rows are fixed once the data source is created. When you have new data,
create a new data source:

```tsx
const dataSource = useMemo(
  () => new ArrayDataSource({ columnDescriptors: columns, data, keyColumn: "ric" }),
  [data],
);
```

The new one starts with no sort or filter. To keep the user's, spread the old data
source's `config` into the new one's options.

For rows that tick, or that can be edited, use a
[test module](https://finos.github.io/vuu/ui-docs/Docs/DataSources/LocalDevelopment.md) in development, and a Vuu server
in production.

## JsonDataSource

`JsonDataSource` shows any JSON as rows that open and close, one column for each
level. `JsonTable`, from `@vuu-ui/vuu-datatable`, creates it for you:

```tsx
import { JsonTable } from "@vuu-ui/vuu-datatable";
import type { JsonData } from "@vuu-ui/vuu-utils";

const order: JsonData = {
  id: "ORD-001",
  side: "BUY",
  instrument: { ric: "VOD.L", currency: "GBP" },
  fills: [
    { quantity: 500, price: 74.62 },
    { quantity: 250, price: 74.65 },
  ],
};

export const Json = () => <JsonTable height={260} source={order} width={600} />;
```

Values must be strings, numbers, booleans, arrays or objects. A `null` throws an
error, so replace any before you pass the JSON in.

## TreeDataSource

`TreeDataSource` shows a tree of nodes, such as a navigation menu. `TreeTable`,
also from `@vuu-ui/vuu-datatable`, creates it from a `source`:

```tsx
import { TreeTable } from "@vuu-ui/vuu-datatable";
import type { TreeSourceNode } from "@vuu-ui/vuu-utils";

const desks: TreeSourceNode[] = [
  {
    id: "equities",
    label: "Equities",
    expanded: true,
    childNodes: [
      { id: "cash", label: "Cash" },
      { id: "derivatives", label: "Derivatives" },
    ],
  },
  {
    id: "rates",
    label: "Rates",
    childNodes: [{ id: "swaps", label: "Swaps" }],
  },
];

export const Tree = () => (
  <TreeTable
    height={200}
    showColumnHeaders={false}
    source={desks}
    width={300}
  />
);
```

- A node's row key is its path of labels: `$root|Equities|Cash`. Labels must
  therefore be unique among siblings. To keep a key the same when the label
  changes, set `keySegment` on the node.
- `nodeData` carries your own data with a node.
- To search the tree, create the `TreeDataSource` yourself, pass it as
  `dataSource`, and call `filterNodes` with a function that tests a node. The
  nodes that pass are shown with their ancestors:

```tsx
const dataSource = new TreeDataSource({ data: desks });

dataSource.filterNodes(({ label }) => label.startsWith("Cash"));
dataSource.filterNodes(); // show every node again
```

## What each one supports

|                                | `ArrayDataSource` | `JsonDataSource` | `TreeDataSource` |
| ------------------------------ | ----------------- | ---------------- | ---------------- |
| Scrolling                      | Yes               | Yes              | Yes              |
| Selection                      | Yes               | Yes              | Yes              |
| Sort                           | Yes               | No               | No               |
| Filter                         | Yes               | No               | By label, or with `filterNodes` |
| Group by and aggregate         | Yes               | No               | No               |
| Open and close nodes           | When grouped      | Yes              | Yes              |
| Edit, RPC, menus, suggestions  | No                | No               | No               |

Setting a sort, filter or grouping on a data source that doesn't support it has
no effect, and gives no error.
