import {
  SegmentedButtonGroup,
  type SegmentedButtonGroupProps,
  useForkRef,
} from "@salt-ds/core";
import {
  type FilterControlProps,
  getFilterControl,
} from "../filter-control/get-filter-control";
import cx from "clsx";
import { type ForwardedRef, forwardRef, useMemo, useRef } from "react";
import { type ColumnFilterHookProps, useColumnFilter } from "./useColumnFilter";
import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";

import columnFilterCss from "./ColumnFilter.css";
import {
  type DateTimePattern,
  isBetweenOperator,
  withDateTimePattern,
} from "@vuu-ui/vuu-utils";
import { OperatorPicker } from "../operator-picker/OperatorPicker";

const classBase = "vuuColumnFilter";

export interface ColumnFilterProps
  extends ColumnFilterHookProps,
    Omit<SegmentedButtonGroupProps, "defaultValue">,
    Pick<
      FilterControlProps,
      | "TypeaheadProps"
      | "appearance"
      | "labels"
      | "table"
      | "values"
      | "variant"
    > {
  /**
   * Temporal columns only. The date/time pattern used by the filter control,
   * overriding any pattern configured on the column type. The pattern also
   * determines the control rendered: a time picker for a time only pattern
   * (with milliseconds if time is 'hh:mm:ss.ms'), otherwise a date picker.
   * This allows a filter to use different formatting to the Table, e.g.
   * the Table might display nanoseconds whilst the filter accepts a time
   * of day with milliseconds. The column passed to change and commit
   * handlers is the column with this pattern applied (see withDateTimePattern),
   * so that filter values are interpreted consistently with the control.
   */
  pattern?: DateTimePattern;
}

export const ColumnFilter = forwardRef(function ColumnFilter(
  {
    InputProps: InputPropsProp,
    TypeaheadProps,
    appearance,
    className,
    column,
    defaultValue,
    defaultOperator,
    extendedFilterOptions,
    labels,
    onColumnFilterChange,
    onColumnRangeFilterChange,
    onCommit: onCommitProp,
    onOperatorChange,
    operator: operatorProp,
    operators: operatorsProp,
    showOperatorPicker = false,
    pattern,
    table,
    value: valueProp,
    values,
    variant,
    ...buttonGroupProps
  }: ColumnFilterProps,
  forwardRef: ForwardedRef<HTMLDivElement>,
) {
  const rootRef = useRef<HTMLDivElement>(null);
  const ref = useForkRef(rootRef, forwardRef);
  const targetWindow = useWindow();
  useComponentCssInjection({
    testId: "vuu-filter-editor",
    css: columnFilterCss,
    window: targetWindow,
  });

  const { date, time } = pattern ?? {};
  const controlDescriptor = useMemo(
    () =>
      withDateTimePattern(
        column,
        date || time ? ({ date, time } as DateTimePattern) : undefined,
      ),
    [column, date, time],
  );

  const {
    InputProps,
    InputPropsRange,
    errorMessage,
    errorMessageRange,
    isInvalid,
    onCommit,
    onCommitRange,
    operator,
    operators,
    onOperatorSelect,
  } = useColumnFilter({
    InputProps: InputPropsProp,
    column: controlDescriptor,
    defaultValue,
    defaultOperator,
    extendedFilterOptions,
    onColumnFilterChange,
    onColumnRangeFilterChange,
    onCommit: onCommitProp,
    onOperatorChange,
    operator: operatorProp,
    operators: operatorsProp,
    showOperatorPicker,
    value: valueProp,
  });

  return (
    <SegmentedButtonGroup
      {...buttonGroupProps}
      className={cx(classBase, className, {
        [`${classBase}-invalid`]: isInvalid,
        [`${classBase}-range`]: isBetweenOperator(operator),
        [`${classBase}-toggle`]: variant === "toggle",
        [`${classBase}-withOperator`]: showOperatorPicker,
      })}
      ref={ref}
    >
      {operators ? (
        <OperatorPicker
          aria-label={`${column.label ?? column.name} operator`}
          className={`${classBase}-operator`}
          disabled={InputProps?.disabled}
          readOnly={InputProps?.readOnly}
          operators={operators}
          onSelect={(event, operator) => {
            onOperatorSelect(event, operator);
            // Deferred so the Dropdown can finish returning focus to its
            // button first. Focus moves to the value input only if it is
            // still within this filter, so a control the user has moved to
            // in the meantime keeps focus.
            requestAnimationFrame(() => {
              const root = rootRef.current;
              if (!root) return;
              const { activeElement, body } = root.ownerDocument;
              if (
                activeElement &&
                activeElement !== body &&
                !root.contains(activeElement)
              ) {
                return;
              }
              root
                .querySelector<HTMLInputElement>("input:not(:disabled)")
                ?.focus();
            });
          }}
          value={operator}
          variant="dropdown"
        />
      ) : null}
      {getFilterControl({
        InputProps,
        TypeaheadProps,
        appearance,
        commitWhenCleared: true,
        dataDescriptor: controlDescriptor,
        errorMessage,
        labels,
        onCommit,
        table,
        values,
        variant,
      })}
      {isBetweenOperator(operator)
        ? getFilterControl({
            InputProps: InputPropsRange,
            appearance,
            className: `${classBase}-rangeHigh`,
            commitWhenCleared: true,
            errorMessage: errorMessageRange,
            variant,
            dataDescriptor: controlDescriptor,
            onCommit: onCommitRange,
            table,
          })
        : null}
    </SegmentedButtonGroup>
  );
});
