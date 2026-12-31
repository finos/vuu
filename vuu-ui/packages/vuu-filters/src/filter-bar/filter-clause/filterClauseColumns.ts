import type { ColumnDescriptor } from "@vuu-ui/vuu-table-types";
import {
  getScaledDecimalScale,
  isTemporalColumn,
  isTextColumn,
} from "@vuu-ui/vuu-utils";

/**
 * Columns for which FilterClause has operators and a value editor.
 */
export const isFilterClauseColumn = (column: ColumnDescriptor) =>
  isTextColumn(column) ||
  isTemporalColumn(column) ||
  column.serverDataType === "boolean" ||
  column.serverDataType === "int" ||
  column.serverDataType === "long" ||
  column.serverDataType === "double" ||
  getScaledDecimalScale(column.serverDataType) !== undefined;
