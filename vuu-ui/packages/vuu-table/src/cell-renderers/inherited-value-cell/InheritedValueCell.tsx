import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import type { TableCellRendererProps } from "@vuu-ui/vuu-table-types";
import {
  isColumnTypeRenderer,
  isTypeDescriptor,
  registerComponent,
} from "@vuu-ui/vuu-utils";
import cx from "clsx";
import { InputCell } from "../input-cell";
import { OwnValuesGuard } from "./OwnValuesGuard";
import { useOwnValuesGuard } from "./useOwnValuesGuard";

import inheritedValueCellCss from "./InheritedValueCell.css";

const classBase = "vuuTableInheritedValueCell";

const isBlank = (value: unknown) =>
  value === undefined || value === null || value === "";

/**
 * A cell for a value that can be set on a row, or inherited when it isn't,
 * from a parent row for example. The column's renderer names, as its
 * `associatedField`, the column holding the value that applies: own or
 * inherited.
 *
 * Where the row sets no value of its own, the value that applies is shown,
 * marked as inherited. When the column is editable, the cell is an input,
 * with the inherited value as its placeholder. Clearing an optional input
 * removes the row's own value, so the inherited value applies again.
 *
 * A value set on a row is guarded: if rows below set their own value, the
 * user is asked whether they keep it, see {@link useOwnValuesGuard}.
 */
export const InheritedValueCell = (props: TableCellRendererProps) => {
  const targetWindow = useWindow();
  useComponentCssInjection({
    testId: "vuu-inherited-value-cell",
    css: inheritedValueCellCss,
    window: targetWindow,
  });
  const { column, dataRow, onEdit } = props;
  const { name, type, valueFormatter } = column;
  const associatedField =
    isTypeDescriptor(type) && isColumnTypeRenderer(type.renderer)
      ? type.renderer.associatedField
      : undefined;
  if (associatedField === undefined) {
    throw Error(
      `InheritedValueCell column ${name}: associatedField is required`,
    );
  }

  const ownValue = dataRow[name];
  const isInherited = isBlank(ownValue);
  const inheritedValue = isInherited
    ? valueFormatter(dataRow[associatedField])
    : undefined;

  const { guard, handleEdit, keepOwnValues, resetOwnValues, undoEdit } =
    useOwnValuesGuard({ column, dataRow, onEdit });

  if (column.editable) {
    return (
      <>
        <InputCell
          {...props}
          className={cx({ [`${classBase}-inherited`]: isInherited })}
          onEdit={handleEdit}
          placeholder={inheritedValue}
        />
        {guard ? (
          <OwnValuesGuard
            {...guard}
            formatValue={valueFormatter}
            onKeep={keepOwnValues}
            onReset={resetOwnValues}
            onUndo={undoEdit}
          />
        ) : null}
      </>
    );
  }
  return isInherited ? (
    <span className={`${classBase}-inherited`} title="Inherited">
      {inheritedValue}
    </span>
  ) : (
    valueFormatter(ownValue)
  );
};

registerComponent("inherited-value-cell", InheritedValueCell, "cell-renderer", {
  // the associatedField can't be chosen in column settings
  userCanAssign: false,
});
