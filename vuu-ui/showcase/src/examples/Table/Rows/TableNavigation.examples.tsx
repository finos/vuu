import { Switch } from "@salt-ds/core";
import { TableSchema } from "@vuu-ui/vuu-data-types";
import { Table, TableProps } from "@vuu-ui/vuu-table";
import { useData } from "@vuu-ui/core";
import { type ChangeEvent, useCallback, useMemo, useState } from "react";
import { useAutoLoginToVuuServer } from "../../utils";
import {
  ColumnDescriptor,
  SelectionChangeHandler,
  TableConfig,
  TableRowSelectHandler,
} from "@vuu-ui/vuu-table-types";
import { LocalDataSourceProvider, getSchema } from "@vuu-ui/vuu-data-test";

const TableTemplate = ({
  allowCellBlockSelection,
  columns,
  navigationStyle,
  schema = getSchema("instruments"),
}: Partial<TableProps> & {
  /** Overrides the schema columns in the table config */
  columns?: ColumnDescriptor[];
  schema?: TableSchema;
}) => {
  useAutoLoginToVuuServer();
  const { VuuDataSource } = useData();
  const dataSource = useMemo(() => {
    const { table } = schema;
    const dataSource = new VuuDataSource({
      columns: schema.columns.map((c) => c.name),
      table,
    });
    return dataSource;
  }, [VuuDataSource, schema]);

  const config = useMemo<TableConfig>(
    () => ({
      columns: columns ?? schema.columns,
    }),
    [columns, schema.columns],
  );

  console.log({ columns: schema.columns });

  const onSelect = useCallback<TableRowSelectHandler>((row) => {
    console.log("onSelect", { row });
  }, []);
  const onSelectionChange = useCallback<SelectionChangeHandler>(
    (selectionChange) => {
      console.log("onSelectionChange", { selectionChange });
    },
    [],
  );

  return (
    <Table
      allowCellBlockSelection={allowCellBlockSelection}
      config={config}
      dataSource={dataSource}
      height={625}
      navigationStyle={navigationStyle}
      onSelect={onSelect}
      onSelectionChange={onSelectionChange}
      renderBufferSize={5}
      width={715}
    />
  );
};

export const RowNavigation = () => {
  return (
    <LocalDataSourceProvider>
      <TableTemplate navigationStyle="row" />
    </LocalDataSourceProvider>
  );
};

/**
 * With cell block selection on, drag across cells, or use Shift and the
 * arrow keys, to select a block of cells.
 */
export const CellNavigation = () => {
  const [allowCellBlockSelection, setAllowCellBlockSelection] = useState(false);
  return (
    <LocalDataSourceProvider>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <Switch
          checked={allowCellBlockSelection}
          label="Cell block selection"
          onChange={(e: ChangeEvent<HTMLInputElement>) =>
            setAllowCellBlockSelection(e.target.checked)
          }
        />
        <TableTemplate
          allowCellBlockSelection={allowCellBlockSelection}
          navigationStyle="cell"
        />
      </div>
    </LocalDataSourceProvider>
  );
};

const pinnedColumns: ColumnDescriptor[] = getSchema("instruments").columns.map(
  (column) =>
    column.name === "bbg"
      ? { ...column, pin: "left" }
      : column.name === "ric"
        ? { ...column, pin: "right" }
        : column,
);

/**
 * bbg is pinned left and ric pinned right. Arrow keys scroll the columns
 * between them so the focused cell is never hidden by a pinned column.
 */
export const CellNavigationPinnedColumns = () => {
  return (
    <LocalDataSourceProvider>
      <TableTemplate columns={pinnedColumns} navigationStyle="cell" />
    </LocalDataSourceProvider>
  );
};
