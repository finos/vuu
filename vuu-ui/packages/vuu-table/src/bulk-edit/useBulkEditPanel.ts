import { buildValidationChecker } from "@vuu-ui/vuu-data-editing";
import type { VuuRpcServiceRequest } from "@vuu-ui/vuu-protocol-types";
import type {
  DataValueTypeDescriptor,
  TableConfig,
} from "@vuu-ui/vuu-table-types";
import {
  hasValidationRules,
  isTemporalColumn,
  isTypeDescriptor,
} from "@vuu-ui/vuu-utils";
import { useCallback, useMemo, useState } from "react";
import type { BulkEditPanelProps } from "./BulkEditPanel";
import type { EditValueChangeHandler } from "./useColumnCascadingEditor";

const addRenderer = (
  colType: DataValueTypeDescriptor,
  rendererName: string,
): DataValueTypeDescriptor => {
  return {
    name: colType.name,
    rules: colType.rules,
    formatting: colType.formatting,
    renderer: { name: rendererName },
  };
};

export type BulkEditPanelHookProps = Pick<
  BulkEditPanelProps,
  "columns" | "rowClassNameGenerators" | "sessionDs"
>;

export const useBulkEditPanel = ({
  columns,
  rowClassNameGenerators,
  sessionDs: dataSource,
}: BulkEditPanelHookProps) => {
  const [rowState, setRowState] = useState(true);

  const tableConfig: TableConfig = useMemo(() => {
    const keyColumn = dataSource.tableSchema?.key;
    return {
      columns: columns
        ? columns.map((col) => {
            return {
              editable: col.editableBulk === "bulk",
              hidden: col.editableBulk === false,
              name: col.name,
              serverDataType: col.serverDataType ?? "string",
              type: isTypeDescriptor(col.type)
                ? addRenderer(
                    col.type,
                    isTemporalColumn(col)
                      ? "temporal-input-cell"
                      : "input-cell",
                  )
                : isTemporalColumn(col)
                  ? col.type
                  : "string",
              clientSideEditValidationCheck: hasValidationRules(col.type)
                ? buildValidationChecker(col.type.rules)
                : undefined,
              unique: col.unique || col.name === keyColumn,
              width: 120,
            };
          })
        : dataSource.columns.map((name) => ({
            editable: true,
            name,
            serverDataType: "string",
            unique: name === keyColumn,
          })),
      columnLayout: "fit",
      columnDefaultWidth: 100,
      rowSeparators: true,
      rowClassNameGenerators,
    };
  }, [
    columns,
    dataSource.columns,
    dataSource.tableSchema,
    rowClassNameGenerators,
  ]);

  const handleRowChange = useCallback(
    (isValid: boolean) => {
      if (isValid !== rowState) {
        setRowState(isValid);
      }
    },
    [rowState],
  );

  const handleBulkChange: EditValueChangeHandler = useCallback(
    async (column, value) => {
      const response = await dataSource.rpcRequest?.({
        params: { column: column.name, value },
        rpcName: "VP_BULK_EDIT_COLUMN_CELLS_RPC",
        type: "RPC_REQUEST",
      } as Omit<VuuRpcServiceRequest, "context">);
      console.log({ response });
    },
    [dataSource],
  );

  return {
    tableConfig,
    onBulkChange: handleBulkChange,
    onRowChange: handleRowChange,
  };
};
