import {
  ColumnDescriptor,
  GroupColumnDescriptor,
  HeaderCellProps,
  RuntimeColumnDescriptor,
} from "@vuu-ui/vuu-table-types";
import { PopupMenu } from "@vuu-ui/vuu-ui-controls";
import {
  DragDropProvider,
  isSortable,
  KeyboardSensor,
  PointerSensor,
  RestrictToHorizontalAxis,
  useLayoutEffectSkipFirst,
  useSortable,
} from "@vuu-ui/vuu-utils/react";
import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import cx from "clsx";
import {
  ComponentProps,
  KeyboardEventHandler,
  MouseEventHandler,
  ReactNode,
  useCallback,
  useRef,
  useState,
} from "react";
import { ColumnHeaderPill, GroupColumnPill } from "../column-header-pill";
import { ColumnResizer, useTableColumnResize } from "../column-resizing";
import { useCell } from "../useCell";
import { useGroupHeaderOverflow } from "./useGroupHeaderOverflow";

import headerCellCss from "./GroupHeaderCell.css";

const classBase = "vuuTableGroupHeaderCell";

const sensors = [
  KeyboardSensor.configure({
    keyboardCodes: {
      start: ["Space"],
      cancel: ["Escape"],
      end: ["Space", "Enter"],
      left: ["ArrowLeft"],
      right: ["ArrowRight"],
      up: [],
      down: [],
    },
  }),
  PointerSensor,
];
const modifiers = [RestrictToHorizontalAxis];

type DragEndHandler = NonNullable<
  ComponentProps<typeof DragDropProvider>["onDragEnd"]
>;

interface GroupColumnItemProps {
  children: ReactNode;
  column: ColumnDescriptor;
  id: string;
  index: number;
}

const GroupColumnItem = ({
  children,
  column,
  id,
  index,
}: GroupColumnItemProps) => {
  const { ref } = useSortable({ id, index });
  return (
    <div
      className={`${classBase}-item`}
      data-index={index}
      data-label={column.label ?? column.name}
      data-overflow-priority="0"
      id={id}
      ref={ref}
    >
      {children}
    </div>
  );
};

const switchIfChanged = (
  columns: RuntimeColumnDescriptor[],
  newColumns: RuntimeColumnDescriptor[],
) => {
  if (columns === newColumns) {
    return columns;
  } else {
    return newColumns;
  }
};

export interface GroupHeaderCellProps
  extends Omit<
    HeaderCellProps,
    "id" | "index" | "onDragStart" | "onDrag" | "onDragEnd"
  > {
  column: GroupColumnDescriptor;
  id?: string;
  onMoveColumn?: (columns: ColumnDescriptor[]) => void;
  onRemoveColumn: (column: RuntimeColumnDescriptor) => void;
}

export const GroupHeaderCell = ({
  column: groupColumn,
  className: classNameProp,
  id: idProp,
  onMoveColumn,
  onRemoveColumn,
  onResize,
  ...htmlAttributes
}: GroupHeaderCellProps) => {
  const targetWindow = useWindow();
  useComponentCssInjection({
    testId: "vuu-group-header-cell",
    css: headerCellCss,
    window: targetWindow,
  });

  const rootRef = useRef<HTMLTableCellElement>(null);
  const { isResizing, ...resizeProps } = useTableColumnResize({
    column: groupColumn,
    onResize,
    rootRef,
  });

  const [columns, setColumns] = useState(groupColumn.columns);
  const { className, style } = useCell(groupColumn, classBase, true);
  const columnPillProps =
    columns.length > 1
      ? {
          removable: true,
          onRemove: onRemoveColumn,
        }
      : undefined;

  const {
    menuActionHandler,
    menuBuilder,
    rootRef: innerRef,
  } = useGroupHeaderOverflow(columns.length);

  const handleDragEnd = useCallback<DragEndHandler>(
    ({ canceled, operation: { source } }) => {
      if (!canceled && isSortable(source)) {
        const { initialIndex, index } = source;
        if (initialIndex !== index) {
          setColumns((cols) => {
            const newCols = cols.slice();
            const [column] = newCols.splice(initialIndex, 1);
            newCols.splice(index, 0, column);
            requestAnimationFrame(() => onMoveColumn?.(newCols));
            return newCols;
          });
        }
      }
    },
    [onMoveColumn],
  );

  useLayoutEffectSkipFirst(() => {
    setColumns((cols) => switchIfChanged(cols, groupColumn.columns));
  }, [groupColumn.columns]);

  const handleClick = useCallback<MouseEventHandler<HTMLSpanElement>>(() => {
    console.log("click");
  }, []);
  const handleKeyDown = useCallback<
    KeyboardEventHandler<HTMLSpanElement>
  >(() => {
    console.log("keydown");
  }, []);

  return (
    <div
      {...htmlAttributes}
      id={idProp}
      aria-colindex={groupColumn.ariaColIndex}
      className={cx(className, classNameProp, {
        [`${classBase}-pending`]: groupColumn.groupConfirmed === false,
      })}
      ref={rootRef}
      role="columnheader"
      style={style}
    >
      <DragDropProvider
        modifiers={modifiers}
        onDragEnd={handleDragEnd}
        sensors={sensors}
      >
        <div className={`${classBase}-inner`} ref={innerRef}>
          {columns.map((column, i) => (
            <GroupColumnItem
              column={column}
              id={`${idProp ?? groupColumn.name}-${column.name}`}
              index={i}
              key={column.name}
            >
              <GroupColumnPill
                {...columnPillProps}
                column={column}
                onClick={handleClick}
                onKeyDown={handleKeyDown}
              />
            </GroupColumnItem>
          ))}
          <div
            className={`${classBase}-overflowIndicator`}
            data-index="overflow"
          >
            <PopupMenu
              data-embedded
              menuActionHandler={menuActionHandler}
              menuBuilder={menuBuilder}
              tabIndex={-1}
            />
          </div>
        </div>
      </DragDropProvider>
      <ColumnHeaderPill
        className={`${classBase}-removeAll`}
        column={groupColumn}
        removable
        onRemove={onRemoveColumn}
      />

      {groupColumn.resizeable !== false ? (
        <ColumnResizer {...resizeProps} />
      ) : null}
    </div>
  );
};
