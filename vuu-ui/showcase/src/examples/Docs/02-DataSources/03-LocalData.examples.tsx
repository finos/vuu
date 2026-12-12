import { JsonTable, TreeTable } from "@vuu-ui/vuu-datatable";
import type { JsonData, TreeSourceNode } from "@vuu-ui/vuu-utils";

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
