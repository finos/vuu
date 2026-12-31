import { ExpandoInput } from "@vuu-ui/vuu-ui-controls";
import { CommitHandler, isValidDecimalString } from "@vuu-ui/vuu-utils";
import {
  ChangeEvent,
  ForwardedRef,
  forwardRef,
  HTMLAttributes,
  KeyboardEvent,
  useCallback,
  useState,
} from "react";
import { FilterClauseValueEditor } from "../filterClauseTypes";

export const DECIMAL_VALUE_ERROR = "Enter a decimal number, e.g. 1234.56";

const thousandsPattern = /^-?\d{1,3}(?:,\d{3})+(?:\.\d*)?$/;

/**
 * The decimal string for text entered by the user, or undefined if it is not
 * a decimal number. Thousands separators (1,234.56) are accepted and removed.
 */
export const parseDecimalValue = (text: string): string | undefined => {
  const trimmed = text.trim();
  const decimalText = thousandsPattern.test(trimmed)
    ? trimmed.replace(/,/g, "")
    : trimmed;
  return isValidDecimalString(decimalText) ? decimalText : undefined;
};

export interface FilterClauseDecimalValueEditorProps
  extends FilterClauseValueEditor,
    HTMLAttributes<HTMLDivElement> {
  "data-field"?: string;
  operator: string;
  value?: string;
}

/**
 * Value editor for scaled decimal columns. The value is emitted as a decimal
 * string, as entered, so no precision is lost to floating point.
 */
export const FilterClauseValueEditorDecimal = forwardRef(
  function FilterClauseDecimalValueEditor(
    {
      inputProps,
      className,
      "data-field": dataField,
      onChangeValue,
      value: valueProp = "",
    }: FilterClauseDecimalValueEditorProps,
    forwardedRef: ForwardedRef<HTMLDivElement>,
  ) {
    const [value, setValue] = useState<string>(valueProp);
    const errorMessage =
      value.trim() === "" || parseDecimalValue(value) !== undefined
        ? undefined
        : DECIMAL_VALUE_ERROR;

    // A valid decimal makes the clause valid as soon as it is typed, so Save
    // is enabled. It is committed on Enter, Tab or blur.
    const handleChange = useCallback(
      (evt: ChangeEvent<HTMLInputElement>) => {
        const { value } = evt.target;
        setValue(value);
        onChangeValue(parseDecimalValue(value), false);
      },
      [onChangeValue],
    );

    const commitValue = useCallback(
      (text: string) => {
        const decimalValue = parseDecimalValue(text);
        if (decimalValue !== undefined) {
          onChangeValue(decimalValue);
        }
      },
      [onChangeValue],
    );

    const handleCommit = useCallback<CommitHandler>(
      (_, value) => {
        if (typeof value === "string") {
          commitValue(value);
        }
      },
      [commitValue],
    );

    const handleKeyDown = useCallback(
      (evt: KeyboardEvent<HTMLInputElement>) => {
        if (evt.key === "Tab") {
          commitValue((evt.target as HTMLInputElement).value);
        }
      },
      [commitValue],
    );

    return (
      <ExpandoInput
        inputProps={inputProps}
        className={className}
        data-field={dataField}
        errorMessage={errorMessage}
        onChange={handleChange}
        onCommit={handleCommit}
        onKeyDown={handleKeyDown}
        ref={forwardedRef}
        value={value}
      />
    );
  },
);
