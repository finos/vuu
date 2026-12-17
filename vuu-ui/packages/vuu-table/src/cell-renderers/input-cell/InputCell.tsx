import { Input, Tooltip } from "@salt-ds/core";
import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import type { TableCellRendererProps } from "@vuu-ui/vuu-table-types";
import { Icon } from "@vuu-ui/vuu-ui-controls";
import {
  getVuuEditMessage,
  useEditRowReadOnly,
} from "@vuu-ui/vuu-data-editing";
import {
  dataDescriptorTypeToVuuRowDataItemType,
  registerComponent,
} from "@vuu-ui/vuu-utils";
import cx from "clsx";

import { usePendingCellEdit } from "../../cell-block/PendingCellEditContext";
import inputCellCss from "./InputCell.css";
import { type InputCellHookProps, useInputCell } from "./useInputCell";

const classBase = "vuuTableInputCell";

export interface InputCellProps
  extends TableCellRendererProps,
    Pick<InputCellHookProps, "formatValue" | "parseValue"> {
  className?: string;
  placeholder?: string;
}

export const InputCell = ({
  className,
  column,
  dataRow,
  editedDuringCurrentSession,
  formatValue,
  onEdit,
  parseValue,
  placeholder,
}: InputCellProps) => {
  const targetWindow = useWindow();
  useComponentCssInjection({
    testId: "vuu-input-cell",
    css: inputCellCss,
    window: targetWindow,
  });
  const dataValue = dataRow[column.name] as number | string;
  const readOnly = useEditRowReadOnly(dataRow);

  const { align = "left" } = column;

  const {
    commitValue: _commitValue,
    editing,
    inputProps,
    warningMessage,
    previousValue = "",
    ...editProps
  } = useInputCell({
    column,
    formatValue,
    onEdit,
    parseValue,
    type:
      column.serverDataType ?? dataDescriptorTypeToVuuRowDataItemType(column),
    value: dataValue,
  });

  // TODO can this move into useEdtableText ?
  const editRejectedMessage = getVuuEditMessage(dataRow, column, previousValue);
  // An edit of several cells together, not yet committed
  const pendingEdit = usePendingCellEdit(dataRow, column);
  const invalidMessage = pendingEdit?.error ?? warningMessage;
  const errorMessage = invalidMessage ?? editRejectedMessage;

  const endAdornment =
    errorMessage && align === "left" ? (
      <Tooltip content={errorMessage} placement="right">
        <Icon className={`${classBase}-icon`} name="error" />
      </Tooltip>
    ) : undefined;

  const startAdornment =
    errorMessage && align === "right" ? (
      <Tooltip content={errorMessage} placement="left">
        <Icon className={`${classBase}-icon`} name="error" />
      </Tooltip>
    ) : undefined;

  return (
    <Input
      {...editProps}
      bordered
      className={cx(classBase, className, {
        [`${classBase}-edited`]: editedDuringCurrentSession === true,
        [`${classBase}-error`]: invalidMessage !== undefined,
        [`${classBase}-warning`]:
          invalidMessage === undefined && editRejectedMessage !== undefined,
        vuuEditing: editing,
        [`${classBase}-pending`]: pendingEdit !== undefined,
        [`${classBase}-textSelected`]:
          pendingEdit !== undefined && pendingEdit.value === undefined,
      })}
      endAdornment={endAdornment}
      inputProps={{
        ...inputProps,
        "aria-invalid": errorMessage ? true : undefined,
        "aria-label": column.label,
        placeholder,
      }}
      readOnly={readOnly}
      startAdornment={startAdornment}
      {...(pendingEdit?.value !== undefined
        ? { value: pendingEdit.value }
        : undefined)}
    />
  );
};

registerComponent("input-cell", InputCell, "cell-renderer", {
  userCanAssign: false,
});
