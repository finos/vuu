import type { DataSourceRow } from "@vuu-ui/vuu-data-types";

export type LookupOption = {
  label: string;
  metadata?: Record<string, string>;
  value: number | string;
};

export type OptionMap = {
  additionalFields?: readonly string[];
  label: string;
  value: string;
};

const DATA_ROW_COLUMN_OFFSET = 10;

export const lookupOptionsFromRows = (
  columns: string[],
  rows: DataSourceRow[],
  optionMap: OptionMap,
): LookupOption[] => {
  const requestedColumns = [
    optionMap.value,
    optionMap.label,
    ...(optionMap.additionalFields ?? []),
  ];
  const missingColumns = requestedColumns.filter(
    (column) => !columns.includes(column),
  );

  if (missingColumns.length > 0) {
    throw Error(
      `[useLookupValues] lookup columns not found: ${requestedColumns.join(", ")}`,
    );
  }

  return rows.map((row) => {
    const metadata = Object.fromEntries(
      (optionMap.additionalFields ?? []).map((field) => [
        field,
        String(row[columns.indexOf(field) + DATA_ROW_COLUMN_OFFSET]),
      ]),
    );
    return {
      value: String(
        row[columns.indexOf(optionMap.value) + DATA_ROW_COLUMN_OFFSET],
      ),
      label: String(
        row[columns.indexOf(optionMap.label) + DATA_ROW_COLUMN_OFFSET],
      ),
      ...(Object.keys(metadata).length > 0 ? { metadata } : {}),
    };
  });
};
