import { GroupColumnDescriptor, TableCellProps } from "@vuu-ui/vuu-table-types";
import { Icon, ToggleIconButton } from "@vuu-ui/vuu-ui-controls";
import {
  getGroupAdornment,
  getGroupIcon,
  getGroupValue,
} from "@vuu-ui/vuu-utils";
import { applyHighlighting } from "@vuu-ui/vuu-utils/react";
import cx from "clsx";
import { MouseEvent, useCallback } from "react";
import { useSelectedCellClassName } from "../cell-block/CellSelectionContext";
import { useCell } from "../useCell";

const classBase = "vuuTableGroupCell";

export const TableGroupCell = ({
  column,
  dataRow,
  onClick,
  searchPattern = "",
}: TableCellProps) => {
  const { columns } = column as GroupColumnDescriptor;
  const value = getGroupValue(columns, dataRow);
  const valueWithHighlighting = applyHighlighting(value || "", searchPattern);

  const icon = getGroupIcon(columns, dataRow);
  const adornment = getGroupAdornment(columns, dataRow);
  const { className, style } = useCell(column, classBase);
  const selectedClassName = useSelectedCellClassName(dataRow, column);

  const handleClick = useCallback(
    (evt: MouseEvent<HTMLDivElement>) => {
      onClick?.(evt, column);
    },
    [column, onClick],
  );

  const { childCount, isExpanded, isLeaf } = dataRow;

  // In a TreeTable, no nodes are tagged as leaf nodes, but those with childCount = 0
  // behave as leaf nodes
  const isLeafNode = isLeaf || childCount == 0;

  return (
    <div
      aria-colindex={1}
      className={cx(className, selectedClassName, "vuuTableCell")}
      role="cell"
      style={style}
      onClick={isLeafNode ? undefined : handleClick}
    >
      <span className={`${classBase}-spacer`} />
      {isLeafNode ? null : <ToggleIconButton isExpanded={isExpanded} />}
      {icon ? <Icon name={icon} /> : null}
      <span className={`${classBase}-label`}>{valueWithHighlighting}</span>
      {adornment ? (
        <span className={`${classBase}-adornment`}>{adornment}</span>
      ) : null}
    </div>
  );
};
