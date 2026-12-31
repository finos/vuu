import { Option, useForkRef } from "@salt-ds/core";
import {
  ForwardedRef,
  forwardRef,
  HTMLAttributes,
  SyntheticEvent,
  useCallback,
} from "react";
import { ExpandoCombobox } from "../../../expando-combobox/ExpandoCombobox";
import { getOptionList } from "../../../expando-combobox/option-list-utils";
import { useOperatorPicker } from "../../../operator-picker/useOperatorPicker";
import { FilterClauseValueEditor } from "../filterClauseTypes";

type BooleanOption = "true" | "false";

const booleanOptions: BooleanOption[] = ["true", "false"];

export interface FilterClauseBooleanValueEditorProps
  extends FilterClauseValueEditor,
    Pick<HTMLAttributes<HTMLDivElement>, "className"> {
  "data-field"?: string;
  dropdownOnAutofocus?: boolean;
  value?: boolean;
}

/**
 * Value editor for boolean columns, a choice of true or false.
 */
export const FilterClauseValueEditorBoolean = forwardRef(
  function FilterClauseBooleanValueEditor(
    {
      className,
      "data-field": dataField,
      dropdownOnAutofocus = true,
      inputProps,
      onChangeValue,
      value: valueProp,
    }: FilterClauseBooleanValueEditorProps,
    forwardedRef: ForwardedRef<HTMLDivElement>,
  ) {
    const handleSelect = useCallback(
      (_: SyntheticEvent, value: BooleanOption) => {
        if (value !== undefined) {
          onChangeValue(value === "true");
        }
      },
      [onChangeValue],
    );

    const { ref, typedText, ...comboProps } = useOperatorPicker<BooleanOption>({
      onSelect: handleSelect,
      value: valueProp === undefined ? "" : `${valueProp}`,
    });

    return (
      <ExpandoCombobox<BooleanOption>
        {...comboProps}
        className={className}
        data-field={dataField}
        dropdownOnAutofocus={dropdownOnAutofocus}
        inputProps={inputProps}
        ref={useForkRef(forwardedRef, ref)}
        title="value"
      >
        {getOptionList(
          booleanOptions,
          (option) => option,
          typedText,
          comboProps.value,
        ).map((option) => (
          <Option value={option} key={option} />
        ))}
      </ExpandoCombobox>
    );
  },
);
