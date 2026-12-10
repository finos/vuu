import type { QuickFilterValue, QuickFilterValues } from "@vuu-ui/vuu-filters";
import type { ColumnDescriptor } from "@vuu-ui/vuu-table-types";
import { IconButton } from "@vuu-ui/vuu-ui-controls";

const classBase = "vuuFilterTableFeature";

/** Values on fields the quick filters in view don't show. */
export const alsoAppliedValues = (
  values: QuickFilterValues,
  shown: readonly string[],
) =>
  Object.entries(values)
    .filter(([column]) => !shown.includes(column))
    .map(([column, value]) => ({ column, value }));

const valueText = (value: unknown) =>
  typeof value === "string" ? value : String(value);

/** "exchange: XLON", "currency: GBP, USD", "price: 10–20", "pe: < 12". */
export const quickFilterChipLabel = (
  column: string,
  { op, value }: QuickFilterValue,
  columns: readonly ColumnDescriptor[],
) => {
  const descriptor = columns.find(({ name }) => name === column);
  const label = descriptor?.label ?? column;
  let text: string;
  if (Array.isArray(value)) {
    // A between: either end can be empty.
    const [from, to] = value;
    text = from && to ? `${from}–${to}` : from ? `${from}` : `< ${to}`;
  } else {
    text =
      op === "=" || op === "in"
        ? valueText(value)
        : `${op} ${valueText(value)}`;
  }
  return `${label}: ${text}`;
};

export interface AlsoAppliedProps {
  columns: readonly ColumnDescriptor[];
  onClear: (column: string) => void;
  /** Quick filter values on fields not in view. */
  values: readonly { column: string; value: QuickFilterValue }[];
}

/**
 * Quick filter values on fields the quick filters in view don't show. They
 * still apply, so they show as chips under the filter bar, each with a
 * clear button.
 */
export const AlsoApplied = ({ columns, onClear, values }: AlsoAppliedProps) => (
  <fieldset className={`${classBase}-alsoApplied`}>
    <legend
      className={`${classBase}-alsoAppliedLabel`}
      title="Quick filters on fields the quick filters in view don't show"
    >
      Also applied
    </legend>
    {values.map(({ column, value }) => {
      const label = quickFilterChipLabel(column, value, columns);
      return (
        <span className={`${classBase}-chip`} key={column}>
          <span className={`${classBase}-chipLabel`}>{label}</span>
          <IconButton
            appearance="transparent"
            aria-label={`Clear ${label}`}
            className={`${classBase}-chipClear`}
            icon="cross"
            onClick={() => onClear(column)}
            sentiment="neutral"
          />
        </span>
      );
    })}
  </fieldset>
);
