import { Button } from "@salt-ds/core";
import { getSchema } from "@vuu-ui/vuu-data-test";
import { CalculatedColumnPanel, ColumnModel } from "@vuu-ui/vuu-table-extras";
import type { ColumnDescriptor } from "@vuu-ui/vuu-table-types";
import { useMemo, useState } from "react";

const { columns, table } = getSchema("parentOrders");

const notional: ColumnDescriptor = {
  name: "notional:double:=price*quantity",
  serverDataType: "double",
};

export const ExpressionEditor = () => {
  const [column, setColumn] = useState(notional);
  const [added, setAdded] = useState("");
  const columnModel = useMemo(() => new ColumnModel(columns, columns), []);

  const addColumn = () => {
    columnModel.addColumn(column);
    setAdded(`Added ${column.name}`);
  };

  return (
    <>
      <CalculatedColumnPanel
        column={notional}
        columnModel={columnModel}
        onChangeColumn={setColumn}
        vuuTable={table}
      />
      <Button onClick={addColumn}>Add column</Button>
      <div aria-live="polite">{added}</div>
    </>
  );
};
