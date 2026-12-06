import type { DataSourceRowWithBigint } from "@vuu-ui/vuu-data-types";
import type { VuuSort, VuuSortType } from "@vuu-ui/vuu-protocol-types";
import type { ColumnMap } from "@vuu-ui/vuu-utils";

export type ColIndexSortDef = [number, VuuSortType];
type SortPredicate = (
  r1: DataSourceRowWithBigint,
  r2: DataSourceRowWithBigint,
  sortDefDef: ColIndexSortDef,
) => SortCompareResult;
type SortCompareResult = 0 | 1 | -1;
type RowSortComparatorFactory = (
  sortDefs: ColIndexSortDef[],
  test?: SortPredicate,
) => RowSortComparator;
export type RowSortComparator = (
  item1: DataSourceRowWithBigint,
  item2: DataSourceRowWithBigint,
) => SortCompareResult;

type SortValue = DataSourceRowWithBigint[number];

/** Orders two values ascending. null comes before any other value. */
const compareValues = (v1: SortValue, v2: SortValue): SortCompareResult =>
  v1 === v2
    ? 0
    : v1 === null
      ? -1
      : v2 === null
        ? 1
        : v1 > v2
          ? 1
          : v2 > v1
            ? -1
            : 0;

const defaultSortPredicate: SortPredicate = (r1, r2, [i, direction]) =>
  direction === "D" ? compareValues(r2[i], r1[i]) : compareValues(r1[i], r2[i]);

export const sortComparator = (
  sortDefs: ColIndexSortDef[],
): RowSortComparator => {
  if (sortDefs.length === 1) {
    return singleColComparator(sortDefs);
  } else if (sortDefs.length === 2) {
    return twoColComparator(sortDefs);
  } else {
    return multiColComparator(sortDefs);
  }
};

const singleColComparator: RowSortComparatorFactory =
  ([[i, direction]]) =>
    (r1, r2) => {
      const v1 = direction === "D" ? r2[i] : r1[i];
      const v2 = direction === "D" ? r1[i] : r2[i];
      return compareValues(v1, v2);
    };

const twoColComparator: RowSortComparatorFactory =
  ([[idx1, direction1], [idx2, direction2]]) =>
    (r1, r2) => {
      const v1 = direction1 === "D" ? r2[idx1] : r1[idx1];
      const v2 = direction1 === "D" ? r1[idx1] : r2[idx1];
      const v3 = direction2 === "D" ? r2[idx2] : r1[idx2];
      const v4 = direction2 === "D" ? r1[idx2] : r2[idx2];
      return compareValues(v1, v2) || compareValues(v3, v4);
    };

const multiColComparator: RowSortComparatorFactory =
  (sortDefs, test = defaultSortPredicate) =>
    (r1, r2) => {
      for (const sortDef of sortDefs) {
        const result = test(r1, r2, sortDef);
        if (result !== 0) {
          return result;
        }
      }
      return 0;
    };

export const sortRows = (
  rows: readonly DataSourceRowWithBigint[],
  { sortDefs }: VuuSort,
  columnMap: ColumnMap,
) => {
  const indexedSortDefs = sortDefs.map<ColIndexSortDef>(
    ({ column, sortType }) => [columnMap[column], sortType],
  );
  const comparator = sortComparator(indexedSortDefs);
  return rows.slice().sort(comparator);
};

export function binarySearch(
  items: DataSourceRowWithBigint[],
  item: DataSourceRowWithBigint,
  comparator: RowSortComparator,
) {
  let l = 0;
  let h = items.length - 1;
  let m: number;
  let comparison: number;

  while (l <= h) {
    m = (l + h) >>> 1; /* equivalent to Math.floor((l + h) / 2) but faster */
    comparison = comparator(items[m], item);
    if (comparison < 0) {
      l = m + 1;
    } else if (comparison > 0) {
      h = m - 1;
    } else {
      return m;
    }
  }
  return ~l;
}
