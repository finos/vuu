import { type LookupRow, useLookupOptions } from "@vuu-ui/vuu-data-editing";
import type { ColumnDescriptor, ListOption } from "@vuu-ui/vuu-table-types";
import {
  getSelectedOption,
  isLookupRenderer,
  isTypeDescriptor,
  isValueListRenderer,
} from "@vuu-ui/vuu-utils";
import { useMemo } from "react";

/** A lookup column offers every row of its lookup table. */
const ALL_ROWS = Number.POSITIVE_INFINITY;

const toListOption = (value: string): ListOption => ({
  label: value,
  value,
});

/**
 * The options of a column with a `values` or `lookup` renderer, and the
 * option matching the cell's value. Lookup options come from the lookup
 * table, shared by every cell of the column.
 */
export const useLookupValues = (
  { name, type }: ColumnDescriptor,
  cellValue: number | string,
) => {
  const renderer = isTypeDescriptor(type) ? type.renderer : undefined;
  const fixedValues = isValueListRenderer(renderer)
    ? renderer.values
    : undefined;
  const lookup = isLookupRenderer(renderer) ? renderer.lookup : undefined;
  if (fixedValues === undefined && lookup === undefined) {
    throw Error(
      `useLookupValues column ${name} is not configured to use lookup values`,
    );
  }

  const valueColumn = lookup?.valueColumn;
  const labelColumn = lookup?.labelColumn;
  const columns = useMemo(
    () => (valueColumn && labelColumn ? [valueColumn, labelColumn] : []),
    [labelColumn, valueColumn],
  );
  const mapRow = useMemo(
    () =>
      valueColumn && labelColumn
        ? (row: LookupRow): ListOption => ({
            label: String(row[labelColumn]),
            value: row[valueColumn] as number | string,
          })
        : undefined,
    [labelColumn, valueColumn],
  );

  const { options } = useLookupOptions<ListOption>({
    columns,
    enabled: lookup !== undefined,
    mapRow,
    maxRows: ALL_ROWS,
    table: lookup?.table,
  });

  const fixedOptions = useMemo(
    () => fixedValues?.map(toListOption),
    [fixedValues],
  );
  const values = fixedOptions ?? options;
  const initialValue = useMemo(
    () => getSelectedOption(values, cellValue) ?? null,
    [cellValue, values],
  );

  return { initialValue, values };
};
