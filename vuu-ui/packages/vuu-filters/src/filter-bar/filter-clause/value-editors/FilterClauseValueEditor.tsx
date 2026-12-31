import { TableSchemaTable } from "@vuu-ui/vuu-data-types";
import cx from "clsx";
import { useFilterClause } from "../useFilterClause";
import { FilterClauseValueEditorBoolean } from "./FilterClauseValueEditorBoolean";
import { FilterClauseValueEditorDecimal } from "./FilterClauseValueEditorDecimal";
import { FilterClauseValueEditorNumber } from "./FilterClauseValueEditorNumber";
import { FilterClauseValueEditorText } from "./FilterClauseValueEditorText";

import {
  NumericFilterClauseOp,
  SingleValueFilterClauseOp,
} from "@vuu-ui/vuu-filter-types";
import { getTemporalInfo } from "@vuu-ui/vuu-utils";
import { ForwardedRef, forwardRef } from "react";
import { FilterClauseValueEditorDate } from "./FilterClauseValueEditorDate";
import { FilterClauseValueEditorTime } from "./FilterClauseValueEditorTime";

const classBase = "vuuFilterClause";

type FilterClauseValueEditorProps = Pick<
  ReturnType<typeof useFilterClause>,
  | "selectedColumn"
  | "inputProps"
  | "onChangeValue"
  | "onDeselectValue"
  | "onOpenChange"
> & {
  table?: TableSchemaTable;
} & {
  operator?: SingleValueFilterClauseOp | "in";
  value?: string | string[] | number | number[] | boolean | boolean[];
  dropdownOnAutofocus?: boolean;
};

export const FilterClauseValueEditor = forwardRef(
  function FilterClauseValueEditor(
    {
      selectedColumn,
      operator,
      inputProps,
      onChangeValue,
      onDeselectValue,
      onOpenChange,
      table,
      value,
      dropdownOnAutofocus = true,
    }: FilterClauseValueEditorProps,
    forwardedRef: ForwardedRef<HTMLDivElement>,
  ) {
    if (selectedColumn === undefined || operator === undefined) {
      return null;
    }

    const temporalInfo = getTemporalInfo(selectedColumn);
    if (temporalInfo?.kind === "time") {
      return (
        <FilterClauseValueEditorTime
          inputProps={inputProps}
          className={cx(`${classBase}Field`, `${classBase}Value`)}
          value={value as number | string}
          operator={operator as NumericFilterClauseOp}
          onChangeValue={onChangeValue}
          temporalInfo={temporalInfo}
        />
      );
    } else if (temporalInfo) {
      return (
        <FilterClauseValueEditorDate
          inputProps={inputProps}
          className={cx(`${classBase}Field`, `${classBase}Value`)}
          value={value as number | string}
          operator={operator as NumericFilterClauseOp}
          onChangeValue={onChangeValue}
          temporalInfo={temporalInfo}
        />
      );
    }

    switch (selectedColumn.serverDataType) {
      case "string":
      case "char":
        return (
          <FilterClauseValueEditorText
            inputProps={inputProps}
            className={cx(`${classBase}Field`, `${classBase}Value`)}
            column={selectedColumn}
            dropdownOnAutofocus={dropdownOnAutofocus}
            onDeselect={onDeselectValue}
            onChangeValue={onChangeValue}
            onOpenChange={onOpenChange}
            operator={operator}
            ref={forwardedRef}
            table={table}
            value={
              value === undefined
                ? ""
                : Array.isArray(value)
                  ? value.map((val) => val.toString())
                  : (value.toString() as string | string[])
            }
          />
        );
      case "int":
      case "long":
      case "double":
        return (
          <FilterClauseValueEditorNumber
            inputProps={inputProps}
            className={cx(`${classBase}Field`, `${classBase}Value`)}
            column={selectedColumn}
            data-field="value"
            onChangeValue={onChangeValue}
            operator={operator}
            ref={forwardedRef}
            value={typeof value === "number" ? value : undefined}
          />
        );
      case "boolean":
        return (
          <FilterClauseValueEditorBoolean
            inputProps={inputProps}
            className={cx(`${classBase}Field`, `${classBase}Value`)}
            column={selectedColumn}
            data-field="value"
            dropdownOnAutofocus={dropdownOnAutofocus}
            onChangeValue={onChangeValue}
            ref={forwardedRef}
            value={typeof value === "boolean" ? value : undefined}
          />
        );
      case "scaleddecimal2":
      case "scaleddecimal4":
      case "scaleddecimal6":
      case "scaleddecimal8":
        return (
          <FilterClauseValueEditorDecimal
            inputProps={inputProps}
            className={cx(`${classBase}Field`, `${classBase}Value`)}
            column={selectedColumn}
            data-field="value"
            onChangeValue={onChangeValue}
            operator={operator}
            ref={forwardedRef}
            value={
              typeof value === "string" || typeof value === "number"
                ? `${value}`
                : undefined
            }
          />
        );
      default:
        return null;
    }
  },
);
