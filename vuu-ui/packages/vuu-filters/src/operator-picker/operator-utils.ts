import type { ColumnDescriptor } from "@vuu-ui/vuu-table-types";
import {
  getScaledDecimalScale,
  isNumericColumn,
  isTextColumn,
  isTemporalColumn,
} from "@vuu-ui/vuu-utils";
import type {
  FilterClauseOp,
  NumericFilterClauseOp,
} from "@vuu-ui/vuu-filter-types";

export const textOperators: FilterClauseOp[] = [
  "=",
  "in",
  "!=",
  "starts",
  "ends",
  "contains",
];
/**
 * A char column holds a single character, so it is matched by value only.
 */
export const charOperators: FilterClauseOp[] = ["="];
export const numericOperators: NumericFilterClauseOp[] = [
  "=",
  "!=",
  ">",
  ">=",
  "<",
  "<=",
];
export const booleanOperators: FilterClauseOp[] = ["=", "!="];

export const getOperators = (column: ColumnDescriptor): FilterClauseOp[] => {
  if (column.serverDataType === "char") {
    return charOperators;
  } else if (isTextColumn(column)) {
    return textOperators;
  } else if (
    isNumericColumn(column) ||
    isTemporalColumn(column) ||
    getScaledDecimalScale(column.serverDataType) !== undefined
  ) {
    return numericOperators;
  } else if (column.serverDataType === "boolean") {
    return booleanOperators;
  } else {
    throw Error(
      "getOperators only supports text, numeric and boolean columns",
    );
  }
};
