import { Button } from "@salt-ds/core";
import { useData } from "@vuu-ui/core";
import { getSchema } from "@vuu-ui/vuu-data-test";
import { Table } from "@vuu-ui/vuu-table";
import type {
  TableConfig,
  TableRowArea,
  TableRowSelectHandler,
} from "@vuu-ui/vuu-table-types";
import { useMemo, useState } from "react";

const pinnedRowsSchema = getSchema("instrumentPrices");

const pinnedRowsConfig: TableConfig = {
  columns: [
    { name: "ric", pin: "left", width: 100 },
    { name: "description", width: 180 },
    { name: "currency", width: 80 },
    { name: "bid", type: "number" },
    { name: "ask", type: "number" },
    { name: "last", type: "number" },
  ],
  rowSeparators: true,
};

type SelectedRow = { area: TableRowArea; key: string };

export const PinnedRows = () => {
  const { VuuDataSource } = useData();
  const [keys, setKeys] = useState(["AAOP.N", "AAOT.PA"]);
  const [selected, setSelected] = useState<SelectedRow>();

  const dataSource = useMemo(
    () => new VuuDataSource({ table: pinnedRowsSchema.table }),
    [VuuDataSource],
  );

  const handleSelect: TableRowSelectHandler = (dataRow, area = "body") =>
    setSelected(dataRow ? { area, key: dataRow.key } : undefined);

  const isPinned = selected?.area === "pinned";

  const togglePinned = () => {
    if (selected) {
      setKeys((keys) =>
        isPinned
          ? keys.filter((key) => key !== selected.key)
          : keys.concat(selected.key),
      );
      setSelected(undefined);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <Button
        disabled={selected === undefined}
        onClick={togglePinned}
        style={{ alignSelf: "flex-start" }}
      >
        {isPinned ? "Unpin row" : "Pin row"}
      </Button>
      <Table
        config={pinnedRowsConfig}
        dataSource={dataSource}
        height={300}
        onSelect={handleSelect}
        pinnedRows={{ keys }}
        selectionModel="single"
        width="100%"
      />
    </div>
  );
};

const treeSchema = getSchema("TestTree");

const treeConfig: TableConfig = {
  columns: [
    { name: "name", label: "Name", width: 220 },
    { name: "maxQuantity", label: "Max quantity", type: "number" },
    { name: "maxNotional", label: "Max notional", type: "number", width: 120 },
  ],
  rowSeparators: true,
};

export const TreeRows = () => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        table: treeSchema.table,
        tree: { parentColumn: "parentId", openDepth: 2 },
      }),
    [VuuDataSource],
  );

  return (
    <Table
      config={treeConfig}
      dataSource={dataSource}
      height={300}
      width={480}
    />
  );
};
