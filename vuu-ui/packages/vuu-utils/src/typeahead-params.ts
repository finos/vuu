import type { TableSchemaTable } from "@vuu-ui/vuu-data-types";
import type { TypeaheadParams } from "@vuu-ui/vuu-protocol-types";

export const getTypeaheadParams = (
  table: TableSchemaTable,
  column: string,
  text = "",
  selectedValues: string[] = [],
): TypeaheadParams => {
  if (text !== "" && !selectedValues.includes(text.toLowerCase())) {
    return [table, column, text];
  }
  return [table, column];
};
