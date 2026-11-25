import type {
  RowProps,
  RuntimeColumnDescriptor,
} from "@vuu-ui/vuu-table-types";
import {
  isGroupColumn,
  isJsonColumn,
  isJsonGroup,
  isNotHidden,
  queryClosest,
} from "@vuu-ui/vuu-utils";
import { useEditRowReadOnly } from "@vuu-ui/vuu-data-editing";
import cx from "clsx";
import { type MouseEvent, memo, useCallback } from "react";
import { TableCell, TableGroupCell, TableTreeCell } from "./table-cell";

import { VirtualColSpan } from "./VirtualColSpan";

const classBase = "vuuTableRow";

export const Row = memo(
  ({
    ariaRole: _ariaRole,
    ariaRowIndex,
    className: classNameProp,
    columns,
    dataRow,
    groupToggleTarget = "group-column",
    highlighted,
    isSelectable,
    offset,
    onCellEdit,
    onClick,
    onToggleGroup,
    searchPattern,
    showBookends = true,
    style: styleProp,
    treeColumnName,
    virtualColSpan = 0,
    zebraStripes = false,
    ...htmlAttributes
  }: RowProps) => {
    const {
      childCount,
      depth,
      index: rowIndex,
      isExpanded,
      isLeaf,
      isSelected,
    } = dataRow;

    const handleRowClick = useCallback(
      (evt: MouseEvent<HTMLDivElement>) => {
        const rangeSelect = evt.shiftKey;
        const keepExistingSelection = evt.ctrlKey || evt.metaKey; /* mac only */
        onClick?.(evt, dataRow, rangeSelect, keepExistingSelection);
      },
      [dataRow, onClick],
    );

    // e.g. a row deleted in the edit session
    const readOnly = useEditRowReadOnly(dataRow);

    const className = cx(
      classBase,
      classNameProp,
      {
        [`${classBase}-even`]: zebraStripes && rowIndex % 2 === 0,
        [`${classBase}-highlighted`]: highlighted,
        [`${classBase}-noSelect`]: isSelectable === false,
        [`${classBase}-readOnly`]: readOnly,
      },
    );

    const canExpand = isLeaf === false && childCount > 0;
    const ariaExpanded = isExpanded ? true : canExpand ? false : undefined;
    const ariaLevel =
      isLeaf && depth === 1 && treeColumnName === undefined
        ? undefined
        : depth;

    // const style = { transform: `translate3d(0px, ${offset}px, 0px)` };
    const style = { ...styleProp, top: offset };

    const handleGroupCellClick = useCallback(
      (evt: MouseEvent, column: RuntimeColumnDescriptor) => {
        if (
          isGroupColumn(column) ||
          isJsonGroup(column, dataRow) ||
          column.name === treeColumnName
        ) {
          const toggleIconClicked =
            queryClosest(evt.target, ".vuuToggleIconButton") !== null;
          if (groupToggleTarget === "toggle-icon") {
            if (!toggleIconClicked) {
              return;
            }
          }
          if (toggleIconClicked) {
            // prevent evt bubbling, will suppress selection hook.
            // Clicking the toggle icon directly never triggers row selection
            evt.stopPropagation();
          }
          onToggleGroup?.(dataRow, column);
        }
      },
      [dataRow, groupToggleTarget, onToggleGroup, treeColumnName],
    );

    return (
      // biome-ignore lint/a11y/useKeyWithClickEvents: <explanation>
      <div
        aria-rowindex={ariaRowIndex}
        {...htmlAttributes}
        aria-expanded={ariaExpanded}
        aria-selected={isSelected ? "true" : undefined}
        aria-level={ariaLevel}
        role="row"
        className={className}
        onClick={handleRowClick}
        style={style}
      >
        {showBookends ? (
          <div className="vuuSelectionDecorator vuuStickyLeft">
            <div className="vuuTableRowBookend" />
          </div>
        ) : null}
        <VirtualColSpan width={virtualColSpan} />
        {columns.filter(isNotHidden).map((column) => {
          const isGroup = isGroupColumn(column);
          const isJsonCell = isJsonColumn(column);
          const isTreeCell = column.name === treeColumnName;
          const Cell = isTreeCell
            ? TableTreeCell
            : isGroup && !isJsonCell
              ? TableGroupCell
              : TableCell;

          return (
            <Cell
              column={column}
              dataRow={dataRow}
              key={column.name}
              onClick={
                isGroup || isJsonCell || isTreeCell
                  ? handleGroupCellClick
                  : undefined
              }
              searchPattern={searchPattern}
            />
          );
        })}
        {showBookends ? (
          <div className="vuuSelectionDecorator vuuStickyRight">
            <div className="vuuTableRowBookend" />
          </div>
        ) : null}
      </div>
    );
  },
);
Row.displayName = "Row";
