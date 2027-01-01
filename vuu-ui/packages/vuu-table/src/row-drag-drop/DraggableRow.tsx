import type { RowProps } from "@vuu-ui/vuu-table-types";
import { Feedback, PointerSensor, useDraggable } from "@vuu-ui/vuu-utils/react";
import type { FC } from "react";

export const TABLE_ROW_DRAG_TYPE = "vuu-table-row";

export interface TableRowDragData {
  row: RowProps["dataRow"];
  tableId: string;
}

const plugins = [Feedback.configure({ feedback: "clone" })];
const sensors = [PointerSensor];

export interface DraggableRowProps extends RowProps {
  Row: FC<RowProps>;
  tableId: string;
}

/**
 * Renders a Row that can be dragged with the pointer. A clone of the row
 * follows the pointer, the row itself stays in place.
 */
export const DraggableRow = ({
  Row,
  tableId,
  ...rowProps
}: DraggableRowProps) => {
  const { dataRow } = rowProps;
  const { ref } = useDraggable<TableRowDragData>({
    data: { row: dataRow, tableId },
    id: `${tableId}-row-${dataRow.renderIndex}`,
    plugins,
    sensors,
    type: TABLE_ROW_DRAG_TYPE,
  });
  // tabIndex -1 stops dnd-kit making every row a tab stop.
  return <Row {...rowProps} ref={ref} tabIndex={-1} />;
};
