import type { TableCellProps } from "@vuu-ui/vuu-table-types";
import { ToggleIconButton } from "@vuu-ui/vuu-ui-controls";
import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import cx from "clsx";
import { type MouseEvent, useCallback } from "react";
import { applyHighlighting } from "@vuu-ui/vuu-utils/react";
import { useSelectedCellClassName } from "../cell-block/CellSelectionContext";
import { useCell } from "../useCell";

import tableCellCss from "./TableCell.css";
import tableGroupCellCss from "./TableGroupCell.css";

const classBase = "vuuTableGroupCell";

/**
 * The tree column of a parent-key tree: the row's own value for this column,
 * indented by depth, with a toggle on rows that have children.
 */
export const TableTreeCell = ({
  column,
  dataRow,
  onClick,
  searchPattern = "",
}: TableCellProps) => {
  const targetWindow = useWindow();
  useComponentCssInjection({
    testId: "vuu-table-cell",
    css: tableCellCss,
    window: targetWindow,
  });
  useComponentCssInjection({
    testId: "vuu-table-group-cell",
    css: tableGroupCellCss,
    window: targetWindow,
  });

  const { className, style } = useCell(column, classBase);
  const selectedClassName = useSelectedCellClassName(dataRow, column);
  const { ariaColIndex, name, valueFormatter } = column;
  const { isExpanded, isLeaf } = dataRow;

  const handleClick = useCallback(
    (evt: MouseEvent<HTMLDivElement>) => {
      onClick?.(evt, column);
    },
    [column, onClick],
  );

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the table handles the keyboard, Shift+ArrowLeft/Right toggle the row
    <div
      aria-colindex={ariaColIndex}
      className={cx(className, selectedClassName, "vuuTableCell", "vuuTableTreeCell")}
      data-field={name}
      role="cell"
      style={style}
      onClick={isLeaf ? undefined : handleClick}
    >
      <span className={`${classBase}-spacer`} />
      {isLeaf ? null : <ToggleIconButton isExpanded={isExpanded} />}
      <span className={`${classBase}-label`}>
        {applyHighlighting(valueFormatter(dataRow[name]), searchPattern)}
      </span>
    </div>
  );
};
