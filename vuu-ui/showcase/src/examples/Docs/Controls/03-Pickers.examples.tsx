import { Text } from "@salt-ds/core";
import { useData } from "@vuu-ui/core";
import { getSchema } from "@vuu-ui/vuu-data-test";
import type {
  DataRow,
  TableConfig,
  TableRowSelectHandler,
} from "@vuu-ui/vuu-table-types";
import { TablePicker, TableSearch } from "@vuu-ui/vuu-table-extras";
import { type ItemDescriptor, ItemPicker } from "@vuu-ui/vuu-ui-controls";
import { useMemo, useState } from "react";
import "./controls-examples.css";
import "./pickers-examples.css";

const markets: ItemDescriptor[] = [
  { name: "XAMS", label: "Amsterdam" },
  { name: "XETR", label: "Frankfurt" },
  { name: "XLON", label: "London" },
  { name: "XMIL", label: "Milan" },
  { name: "XNYS", label: "New York" },
  { name: "XPAR", label: "Paris" },
];

export const PickMarkets = () => {
  const [selected, setSelected] = useState(markets.slice(1, 3));
  return (
    <>
      <ItemPicker
        allItems={markets}
        itemTypeName="market"
        maxSelections={4}
        onSelectedItemsChange={(items) => setSelected([...items])}
        selectedItems={selected}
        style={{ height: 360, width: 300 }}
      />
      <Text aria-live="polite">
        {selected.map(({ name }) => name).join(", ") || "No markets"}
      </Text>
    </>
  );
};

const schema = getSchema("instruments");

const pickerConfig: TableConfig = {
  columns: [{ name: "ric", width: 90 }, { name: "description" }],
};

const getInstrumentText = ({ description, ric }: DataRow) =>
  `${ric} ${description}`;

export const PickAnInstrument = () => {
  const [ric, setRic] = useState("");
  const handleSelect: TableRowSelectHandler = (row) =>
    setRic(row ? `${row.ric}` : "");

  return (
    <>
      <TablePicker
        onSelect={handleSelect}
        rowToString={getInstrumentText}
        schema={schema}
        searchColumns={["ric"]}
        style={{ width: 320 }}
        TableProps={{ config: pickerConfig }}
      />
      <Text aria-live="polite">{ric || "Nothing picked"}</Text>
    </>
  );
};

const searchConfig: TableConfig = {
  columnLayout: "fit",
  columns: [{ name: "description" }, { name: "currency", width: 80 }],
};

export const SearchInstruments = () => {
  const { VuuDataSource } = useData();
  const [ric, setRic] = useState("");
  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: ["ric", "description", "currency"],
        table: schema.table,
      }),
    [VuuDataSource],
  );

  return (
    <>
      <TableSearch
        baseFilter='currency = "EUR"'
        placeHolder="Find an instrument"
        searchColumns={["description", "ric"]}
        style={{ height: 320, width: 320 }}
        TableProps={{
          config: searchConfig,
          dataSource,
          onSelect: (row) => setRic(row ? `${row.ric}` : ""),
          selectionModel: "single",
        }}
      />
      <Text aria-live="polite">{ric || "Nothing picked"}</Text>
    </>
  );
};
