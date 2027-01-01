import type { TableRowDropHandler } from "@vuu-ui/vuu-table-types";
import { useDragDropMonitor, useDroppable } from "@vuu-ui/vuu-utils/react";
import { type RefObject, useRef } from "react";
import { TABLE_ROW_DRAG_TYPE, type TableRowDragData } from "./DraggableRow";

const isTableRowDragData = (data: unknown): data is TableRowDragData =>
  typeof data === "object" &&
  data !== null &&
  "row" in data &&
  "tableId" in data;

export interface TableRowDropProps {
  /** The drop target. Pass this, or attach the returned ref. */
  element?: RefObject<HTMLElement | null>;
  /** Must be unique within the DragDropProvider. */
  id: string;
  onDrop?: TableRowDropHandler;
}

/**
 * Makes an element a drop target for rows dragged from a Table with
 * allowDragDrop `drag-copy`. A Table with allowDragDrop `drop-only` uses this
 * itself.
 */
export const useTableRowDrop = ({ element, id, onDrop }: TableRowDropProps) => {
  // The dragged row is captured when the drag starts. The source table may
  // render a different row in the same element before the drop.
  const dragDataRef = useRef<TableRowDragData | undefined>(undefined);

  const { isDropTarget, ref } = useDroppable({
    accept: TABLE_ROW_DRAG_TYPE,
    element,
    id,
  });

  useDragDropMonitor({
    onDragStart: ({ operation: { source } }) => {
      dragDataRef.current = isTableRowDragData(source?.data)
        ? { ...source.data }
        : undefined;
    },
    onDragEnd: ({ canceled, operation: { target } }) => {
      const { current: dragData } = dragDataRef;
      dragDataRef.current = undefined;
      if (!canceled && dragData && target?.id === id) {
        onDrop?.({ row: dragData.row, sourceTableId: dragData.tableId });
      }
    },
  });

  return { isDropTarget, ref };
};

/** Renders nothing, used by Table so the hook only runs for drop targets. */
export const TableRowDropTarget = (props: TableRowDropProps) => {
  useTableRowDrop(props);
  return null;
};
