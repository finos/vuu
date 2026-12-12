import {
  FlexItem,
  FlexLayout,
  SidePanel,
  SidePanelProvider,
} from "@salt-ds/core";
import { EditForm } from "@vuu-ui/vuu-data-react";
import { getSchema, LocalDataSourceProvider } from "@vuu-ui/vuu-data-test";
import { DataValueDescriptor } from "@vuu-ui/vuu-data-types";
import { Table } from "@vuu-ui/vuu-table";
import { TableConfig } from "@vuu-ui/vuu-table-types";
import { RefCallback, useCallback, useMemo } from "react";
import { useTableEditManager } from "./useTableEditManager";
import { ModalProvider } from "@vuu-ui/vuu-ui-controls";

const instrumentsTable = { module: "SIMUL", table: "instruments" };

const formFieldDescriptors: DataValueDescriptor[] = [
  { label: "BBG", name: "bbg", serverDataType: "string", editable: false },
  { label: "Currency", name: "currency", serverDataType: "string" },
  { label: "Description", name: "description", serverDataType: "string" },
  { label: "Exchange", name: "exchange", serverDataType: "string" },
  { label: "ISIN", name: "isin", serverDataType: "string", editable: false },
  {
    label: "Lot Size",
    name: "lotSize",
    serverDataType: "int",
    type: {
      name: "number",
      rules: [
        {
          name: "char-numeric",
          phase: "change",
          message: "LotSize must be numeric",
        },
        {
          name: "value-integer",
          phase: "commit",
          message: "LotSize must be an integer",
        },
      ],
    },
  },
  { label: "RIC", name: "ric", serverDataType: "string", editable: false },
  { label: "Price", name: "price", serverDataType: "double" },
  { label: "Date", name: "date", serverDataType: "long", type: "date/time" },
];

const TableWithInlineEditForm = () => {
  const { dataSource, open, onSelectionChange, sessionDataSource } =
    useTableEditManager(instrumentsTable);

  const refCallback = useCallback<RefCallback<HTMLDivElement>>((el) => {
    console.log(`el =>`, {
      el,
    });
  }, []);

  const tableConfig = useMemo<TableConfig>(() => {
    return {
      columnLayout: "fit",
      columns: getSchema("instruments").columns,
      rowSeparators: true,
      zebraStripes: true,
    };
  }, []);

  return (
    <ModalProvider>
      <SidePanelProvider open={open}>
        <FlexLayout gap={0} style={{ height: 700 }}>
          <FlexItem grow={1} style={{ minWidth: 0 }}>
            <Table
              config={tableConfig}
              dataSource={dataSource}
              height={500}
              ref={refCallback}
              renderBufferSize={20}
              navigationStyle="row"
              onSelectionChange={onSelectionChange}
              width="100%"
            />
          </FlexItem>
          <SidePanel>
            <EditForm
              dataSource={sessionDataSource}
              formFieldDescriptors={formFieldDescriptors}
            />
          </SidePanel>
        </FlexLayout>
      </SidePanelProvider>
    </ModalProvider>
  );
};

export const RightInlineEditForm = () => (
  <LocalDataSourceProvider>
    <TableWithInlineEditForm />
  </LocalDataSourceProvider>
);
