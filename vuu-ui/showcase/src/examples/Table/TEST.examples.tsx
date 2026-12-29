import { Table, TableProps } from "@vuu-ui/vuu-table";
import { useMemo, useState } from "react";
import { TestTableName, getSchema } from "@vuu-ui/vuu-data-test";
import { useVuuMenuActions } from "@vuu-ui/vuu-table-extras";
import { SchemaColumn } from "@vuu-ui/vuu-data-types";
import { ColumnDescriptor } from "@vuu-ui/vuu-table-types";
import { DemoTableContainer } from "./DemoTableContainer";
import { ContextMenuProvider } from "@vuu-ui/vuu-context-menu";
import { useData } from "@vuu-ui/core";
import { getMaxScrollHeight } from "@vuu-ui/vuu-utils";
import { ArrayDataSource } from "@vuu-ui/vuu-data-local";
import { TableConfig } from "@vuu-ui/vuu-table-types";
import { generateStockData, stockColumns } from "../Docs/Table/sample-data";

const extendColumnConfig = (
  columns: readonly SchemaColumn[],
  config: Partial<ColumnDescriptor>,
) => columns.map<ColumnDescriptor>((col) => ({ ...col, ...config }));

const TestTable = ({
  tableName,
  ...props
}: Partial<TableProps> & { tableName: TestTableName }) => {
  const schema = getSchema(tableName);
  const { VuuDataSource } = useData();

  const tableProps = useMemo<Pick<TableProps, "config" | "dataSource">>(
    () => ({
      ...props,
      config: {
        columns: extendColumnConfig(schema.columns, {
          width: 150,
        }),
        rowSeparators: true,
        zebraStripes: true,
      },
      dataSource: new VuuDataSource({ table: schema.table }),
    }),
    [VuuDataSource, props, schema],
  );

  const { menuBuilder, menuActionHandler } = useVuuMenuActions({
    dataSource: tableProps.dataSource,
  });

  return (
    <ContextMenuProvider
      menuActionHandler={menuActionHandler}
      menuBuilder={menuBuilder}
    >
      <DemoTableContainer>
        <Table {...tableProps} renderBufferSize={50} />
      </DemoTableContainer>
    </ContextMenuProvider>
  );
};

export const TwoHundredColumns = (props: Partial<TableProps>) => (
  <TestTable tableName="TwoHundredColumns" {...props} width={914} />
);

export const MaxScrollHeight = () => {
  const [maxScrollHeight] = useState(() => getMaxScrollHeight());
  return <div data-testid="max-scroll-height">{maxScrollHeight}</div>;
};

/**
 * Columns sized badly for their content: Name is too narrow for the company
 * names, Ccy far wider than its three letter codes. 1,000 rows, so only some
 * are rendered.
 */
export const AutoSizeColumns = (props: Partial<TableProps>) => {
  const config = useMemo<TableConfig>(
    () => ({
      columns: stockColumns.map((column) =>
        column.name === "name"
          ? { ...column, width: 60 }
          : column.name === "currency"
            ? { ...column, width: 200 }
            : column,
      ),
    }),
    [],
  );
  const dataSource = useMemo(
    () =>
      new ArrayDataSource({
        columnDescriptors: stockColumns,
        data: generateStockData(1_000),
        keyColumn: "ric",
      }),
    [],
  );
  return (
    <Table
      {...props}
      config={config}
      dataSource={dataSource}
      height={400}
      width={1000}
    />
  );
};
