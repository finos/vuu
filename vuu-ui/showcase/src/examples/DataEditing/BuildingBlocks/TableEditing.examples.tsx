import { useData } from "@vuu-ui/core";
import { Switch } from "@salt-ds/core";
import {
  DataEditingProvider,
  DirectEditSession,
} from "@vuu-ui/vuu-data-editing";
import {
  LocalDataSourceProvider,
  VuuTableName,
  getSchema,
} from "@vuu-ui/vuu-data-test";
import { DataSource, DataValueType } from "@vuu-ui/vuu-data-types";
import { Table, TableProps } from "@vuu-ui/vuu-table";
import {
  ColumnDescriptor,
  DefaultColumnConfiguration,
  RowActionHandler,
  TableConfig,
} from "@vuu-ui/vuu-table-types";
import { applyDefaultColumnConfig, registerComponent } from "@vuu-ui/vuu-utils";
import { type ChangeEvent, useMemo, useState } from "react";
import { DataSourceStats, DropdownCell } from "@vuu-ui/vuu-table-extras";
import { IconButtonCell } from "@vuu-ui/vuu-table-extras";

registerComponent("dropdown-cell", DropdownCell, "cell-renderer", {
  userCanAssign: false,
});
registerComponent("icon-button-cell", IconButtonCell, "cell-renderer", {
  userCanAssign: false,
});

/** Applies each edit after a delay, as a server round trip would. */
class DelayedEditSession extends DirectEditSession {
  constructor(
    dataSource: DataSource,
    private delay: number,
  ) {
    super({ dataSource });
  }

  async commit(...args: Parameters<DirectEditSession["commit"]>) {
    await new Promise((resolve) => setTimeout(resolve, this.delay));
    return super.commit(...args);
  }
}

const TableTemplate = ({
  allowCellBlockEditing,
  columns: columnProps,
  commitDelay = 0,
  dataSource: dataSourceProp,
  editOptions,
  getDefaultColumnConfig,
  navigationStyle,
  rowActionHandlers,
  selectionModel = "checkbox",
  tableName = "instrumentsExtended",
  width = 9200,
}: Partial<
  Pick<
    TableProps,
    | "allowCellBlockEditing"
    | "dataSource"
    | "editOptions"
    | "navigationStyle"
    | "rowActionHandlers"
    | "selectionModel"
    | "width"
  >
> & {
  /** Milliseconds before each edit is applied. */
  commitDelay?: number;
  getDefaultColumnConfig?: DefaultColumnConfiguration;
  columns?: ColumnDescriptor[];
  tableName?: VuuTableName;
}) => {
  const schema = getSchema(tableName);
  const { VuuDataSource } = useData();
  const [dataSource, config] = useMemo<[DataSource, TableConfig]>(() => {
    const dataSource =
      dataSourceProp ?? new VuuDataSource({ table: schema.table });
    const config = {
      columns:
        columnProps ?? applyDefaultColumnConfig(schema, getDefaultColumnConfig),
      rowSeparators: true,
      zebraStripes: true,
    };

    return [dataSource, config];
  }, [
    VuuDataSource,
    columnProps,
    dataSourceProp,
    getDefaultColumnConfig,
    schema,
  ]);

  // Cells only commit edits through an edit session
  const editSession = useMemo(
    () =>
      commitDelay > 0
        ? new DelayedEditSession(dataSource, commitDelay)
        : new DirectEditSession({ dataSource }),
    [commitDelay, dataSource],
  );

  return (
    <DataEditingProvider editSession={editSession}>
      <Table
        allowCellBlockEditing={allowCellBlockEditing}
        config={config}
        dataSource={dataSource}
        editOptions={editOptions}
        height={645}
        navigationStyle={navigationStyle}
        renderBufferSize={10}
        rowActionHandlers={rowActionHandlers}
        selectionModel={selectionModel}
        width={width}
      />
      <DataSourceStats dataSource={dataSource} style={{ height: 32 }} />
    </DataEditingProvider>
  );
};

const defaultEditableString: DataValueType = {
  name: "string",
  renderer: {
    name: "input-cell",
  },
};

/**
 * With click to edit off, a click on a text or dropdown cell focuses the
 * cell, then Enter, typing or a double click starts editing. With it on, a
 * click starts editing.
 *
 * With cell block editing on, drag across cells, or use Shift and the arrow
 * keys, to select a block of cells, then type a value to set it on every
 * editable cell of the block.
 *
 * commitDelay delays each edit, as a server round trip would.
 */
export const EditableTable = ({
  commitDelay,
  width,
}: Pick<TableProps, "width"> & { commitDelay?: number }) => {
  const [clickToEdit, setClickToEdit] = useState(false);
  const [cellBlockEditing, setCellBlockEditing] = useState(false);
  const [showCopiedTooltip, setShowCopiedTooltip] = useState(true);
  const getDefaultColumnConfig = useMemo<DefaultColumnConfiguration>(
    () => (_, columnName) => {
      switch (columnName) {
        case "bbg":
          return {
            editable: true,
            type: {
              name: "string",
              rules: [
                { name: "vuu-case", value: "upper" },
                {
                  name: "vuu-pattern",
                  value: "^.{5,8}$",
                  message: "Value must contain between 5 and 8 characters",
                },
              ],
            },
          };
        case "currency":
          return {
            editable: true,
            type: {
              name: "string",
              renderer: {
                name: "dropdown-cell",
                values: ["CAD", "EUR", "GBP", "GBX", "USD"],
              },
            },
          };
        case "lotSize":
          return {
            editable: true,
            type: {
              name: "number",
              rules: [{ name: "char-numeric", phase: "change" }],
            },
          };
        case "exchange":
          return {
            editable: true,
            type: defaultEditableString,
          };
        case "ric":
          return {
            editable: true,
            type: defaultEditableString,
          };
        case "wishlist":
          return {
            editable: true,
          };
      }
    },
    [],
  );

  return (
    <LocalDataSourceProvider>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ display: "flex", gap: 24 }}>
          <Switch
            checked={clickToEdit}
            label="Click to edit"
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              setClickToEdit(e.target.checked)
            }
          />
          <Switch
            checked={cellBlockEditing}
            label="Cell block editing"
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              setCellBlockEditing(e.target.checked)
            }
          />
          <Switch
            checked={showCopiedTooltip}
            label="Copied tooltip"
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              setShowCopiedTooltip(e.target.checked)
            }
          />
        </div>
        <TableTemplate
          allowCellBlockEditing={cellBlockEditing}
          commitDelay={commitDelay}
          editOptions={{
            clickAction: clickToEdit ? "edit" : "focus",
            showCopiedTooltip,
          }}
          getDefaultColumnConfig={getDefaultColumnConfig}
          navigationStyle="editable-cell"
          width={width}
        />
      </div>
    </LocalDataSourceProvider>
  );
};

const DeleteColumn: ColumnDescriptor = {
  className: "vuuIconDeleteRow",
  label: "",
  maxWidth: 24,
  name: "delete-row",
  source: "client",
  type: {
    name: "boolean",
    renderer: {
      name: "icon-button-cell",
    },
  },
  width: 24,
};

export const DeleteRows = () => {
  const { VuuDataSource } = useData();
  const schema = getSchema("instruments");

  const columns = useMemo(() => {
    return (schema.columns as ColumnDescriptor[]).concat(DeleteColumn);
  }, [schema.columns]);

  const dataSource = useMemo(
    () => new VuuDataSource({ table: schema.table }),
    [VuuDataSource, schema.table],
  );

  const rowActionHandlers = useMemo<Record<string, RowActionHandler>>(
    () => ({
      "delete-row": (_, row) => {
        dataSource.rpcRequest?.({
          params: {
            key: row[6],
          },
          type: "RPC_REQUEST",
          rpcName: "DELETE_ROW",
        });
      },
    }),
    [dataSource],
  );

  return (
    <>
      <style>{`
      .vuuIconDeleteRow {
        --vuu-icon-svg: var(--svg-close);
      }
    `}</style>
      <LocalDataSourceProvider>
        <TableTemplate
          columns={columns}
          dataSource={dataSource}
          rowActionHandlers={rowActionHandlers}
          tableName="instruments"
        />
      </LocalDataSourceProvider>
    </>
  );
};
