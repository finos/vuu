import { getSchema, LocalDataSourceProvider } from "@vuu-ui/vuu-data-test";
import { TableSearch } from "@vuu-ui/vuu-table-extras";
import type { TableSchema } from "@vuu-ui/vuu-data-types";
import { DragDropProvider } from "@vuu-ui/vuu-utils/react";
import { useMemo, useState } from "react";
import { useData, VuuDataSourceProvider } from "@vuu-ui/core";
import { Table, TableProps, useTableRowDrop } from "@vuu-ui/vuu-table";
import {
  Accordion,
  AccordionGroup,
  AccordionHeader,
  AccordionPanel,
  FlexLayout,
} from "@salt-ds/core";
import type { DataRow, TableConfig } from "@vuu-ui/vuu-table-types";

const TableSearchTemplate = ({
  schema,
  TableProps: TablePropsProp,
}: {
  schema: TableSchema;
  TableProps?: Partial<TableProps>;
}) => {
  const { VuuDataSource } = useData();
  const { table } = schema;

  const TableProps = useMemo<TableProps>(
    () => ({
      config: {
        columns: [
          {
            name: "description",
            width: 200,
            type: {
              name: "string",
              renderer: {
                name: "search-cell",
              },
            },
          },
        ],
        ...TablePropsProp?.config,
      },
      dataSource: new VuuDataSource({
        columns: schema.columns.map((c) => c.name),
        table,
      }),
      ...TablePropsProp,
    }),
    [TablePropsProp, VuuDataSource, schema.columns, table],
  );

  return (
    <TableSearch
      TableProps={TableProps}
      autoFocus
      searchColumns={["description"]}
      style={{ height: 400, width: 250 }}
    />
  );
};

export const DefaultInstrumentSearch = () => {
  const schema = getSchema("instruments");
  return (
    <LocalDataSourceProvider>
      <TableSearchTemplate schema={schema} />
    </LocalDataSourceProvider>
  );
};

export const InstrumentSearchVuuInstruments = () => {
  const schema = getSchema("instruments");
  return (
    <VuuDataSourceProvider>
      <TableSearchTemplate schema={schema} />;
    </VuuDataSourceProvider>
  );
};

const InstrumentDropTarget = () => {
  const [instrument, setInstrument] = useState<DataRow>();
  const { isDropTarget, ref } = useTableRowDrop({
    id: "drop-target",
    onDrop: ({ row }) => setInstrument(row),
  });

  return (
    <div
      data-testid="drop-target"
      ref={ref}
      style={{
        background: isDropTarget ? "lightgreen" : "yellow",
        flex: 1,
      }}
    >
      {instrument ? `${instrument.ric} - ${instrument.description}` : null}
    </div>
  );
};

export const InstrumentSearchDragDrop = () => {
  const schema = getSchema("instruments");
  return (
    <LocalDataSourceProvider>
      <DragDropProvider>
        <FlexLayout gap={0}>
          <TableSearchTemplate
            schema={schema}
            TableProps={{ allowDragDrop: "drag-copy", id: "source-table" }}
          />
          <InstrumentDropTarget />
        </FlexLayout>
      </DragDropProvider>
    </LocalDataSourceProvider>
  );
};

const EnhancedInstrumentSearch = () => {
  const { VuuDataSource } = useData();
  const schema = getSchema("instruments");
  const pinnedConfig = useMemo<TableConfig>(
    () => ({
      columns: [{ name: "description", serverDataType: "string" }],
    }),
    [],
  );
  const pinnedDataSource = useMemo(
    () => new VuuDataSource({ table: schema.table }),
    [VuuDataSource, schema.table],
  );

  const searchTableProps = useMemo<Partial<TableProps>>(
    () => ({
      config: {
        columns: [
          { name: "description" },
          { name: "pinned", serverDataType: "boolean", width: 60 },
        ],
        columnLayout: "fit",
      },
    }),
    [],
  );
  return (
    <AccordionGroup>
      <Accordion
        className={"accordion"}
        defaultExpanded
        value={"mountains-and-hills"}
        id="1"
      >
        <AccordionHeader>Pinned Instruments</AccordionHeader>
        <AccordionPanel>
          <Table
            config={pinnedConfig}
            dataSource={pinnedDataSource}
            maxViewportRowLimit={10}
            showColumnHeaders={false}
          />
        </AccordionPanel>
      </Accordion>
      <Accordion
        className={"accordion"}
        defaultExpanded
        value={"mountains-and-hills"}
        id="1"
      >
        <AccordionHeader>Instrument Search</AccordionHeader>
        <AccordionPanel>
          <TableSearchTemplate schema={schema} TableProps={searchTableProps} />
        </AccordionPanel>
      </Accordion>
    </AccordionGroup>
  );
};

export const InstrumentSearchFavourites = () => {
  return (
    <LocalDataSourceProvider>
      <EnhancedInstrumentSearch />
    </LocalDataSourceProvider>
  );
};
