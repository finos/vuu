import type { DataSourceRowWithBigint } from "@vuu-ui/vuu-data-types";
import { metadataKeys } from "@vuu-ui/vuu-utils";

const { COUNT, DEPTH, IDX, IS_EXPANDED, IS_LEAF, KEY, RENDER_IDX } =
  metadataKeys;

type RowPredicate = (row: DataSourceRowWithBigint) => boolean;
type RowComparator = (
  r1: DataSourceRowWithBigint,
  r2: DataSourceRowWithBigint,
) => number;

/**
 * The expanded state of a parent-key tree, by row key. Rows within
 * `openDepth` start expanded the first time the tree meets them. While a
 * filter is applied, rows with matching descendants show expanded unless
 * collapsed during that filter; the user's own expanded state is kept
 * underneath and applies again when the filter is cleared.
 */
export class TreeExpansionState {
  #expanded = new Set<string>();
  #filterCollapsed = new Set<string>();
  #known = new Set<string>();
  #openDepth: number;

  constructor(openDepth = 0) {
    this.#openDepth = openDepth;
  }

  isExpanded(key: string, depth: number, filtered: boolean) {
    if (!this.#known.has(key)) {
      this.#known.add(key);
      if (depth <= this.#openDepth) {
        this.#expanded.add(key);
      }
    }
    if (filtered) {
      return !this.#filterCollapsed.has(key);
    }
    return this.#expanded.has(key);
  }

  open(key: string, filtered: boolean) {
    if (filtered) {
      this.#filterCollapsed.delete(key);
    } else {
      this.#expanded.add(key);
    }
  }

  /** Collapses the row and every expanded row below it. */
  close(key: string, descendants: Iterable<string>, filtered: boolean) {
    const target = filtered ? this.#filterCollapsed : this.#expanded;
    if (filtered) {
      target.add(key);
      for (const descendant of descendants) {
        target.add(descendant);
      }
    } else {
      target.delete(key);
      for (const descendant of descendants) {
        target.delete(descendant);
      }
    }
  }

  /** Called when the filter changes: collapses made under a filter go. */
  clearFilterState() {
    this.#filterCollapsed.clear();
  }

  /** Drops keys that are no longer in the table. */
  retain(keys: Set<string>) {
    for (const set of [this.#expanded, this.#filterCollapsed, this.#known]) {
      for (const key of set) {
        if (!keys.has(key)) {
          set.delete(key);
        }
      }
    }
  }
}

export interface ParentTree {
  /** Child keys of each row, in sibling order, unfiltered. "" holds the roots. */
  children: Map<string, string[]>;
  /** The visible rows, depth first, with tree metadata set. */
  rows: DataSourceRowWithBigint[];
}

const ROOT = "";

const isEmptyParent = (value: unknown) =>
  value === null || value === undefined || value === "";

/**
 * Resolves each row's parent. A row is a root when its parent value is
 * empty, names a key that isn't among the rows, or leads back to the row
 * itself; every row in such a cycle is a root.
 */
const resolveParents = (
  rows: readonly DataSourceRowWithBigint[],
  parentIndex: number,
) => {
  const rowsByKey = new Map<string, DataSourceRowWithBigint>();
  for (const row of rows) {
    rowsByKey.set(row[KEY], row);
  }
  const declaredParent = (key: string) => {
    const value = rowsByKey.get(key)?.[parentIndex];
    if (isEmptyParent(value)) {
      return ROOT;
    }
    const parentKey = `${value}`;
    return rowsByKey.has(parentKey) ? parentKey : ROOT;
  };

  const parents = new Map<string, string>();
  for (const row of rows) {
    const path: string[] = [];
    const onPath = new Set<string>();
    let key: string = row[KEY];
    while (key !== ROOT && !parents.has(key) && !onPath.has(key)) {
      path.push(key);
      onPath.add(key);
      key = declaredParent(key);
    }
    if (onPath.has(key)) {
      // the chain came back to a row on this path: those rows form a cycle
      for (let i = path.indexOf(key); i < path.length; i++) {
        parents.set(path[i], ROOT);
      }
    }
    for (const pathKey of path) {
      if (!parents.has(pathKey)) {
        parents.set(pathKey, declaredParent(pathKey));
      }
    }
  }
  return { parents, rowsByKey };
};

export interface BuildParentTreeProps {
  expansion: TreeExpansionState;
  /** Rows shown with their ancestors. Absent: no filter, every row matches. */
  filter?: RowPredicate;
  parentIndex: number;
  /** Rows the tree is built from, in table order. */
  rows: readonly DataSourceRowWithBigint[];
  /** Orders siblings. Absent: siblings keep table order. */
  sort?: RowComparator;
}

export const buildParentTree = ({
  expansion,
  filter,
  parentIndex,
  rows,
  sort,
}: BuildParentTreeProps): ParentTree => {
  const { parents, rowsByKey } = resolveParents(rows, parentIndex);

  const children = new Map<string, string[]>([[ROOT, []]]);
  for (const row of rows) {
    const key = row[KEY];
    const parentKey = parents.get(key) as string;
    const siblings = children.get(parentKey);
    if (siblings) {
      siblings.push(key);
    } else {
      children.set(parentKey, [key]);
    }
  }
  if (sort) {
    for (const siblings of children.values()) {
      siblings.sort((k1, k2) =>
        sort(
          rowsByKey.get(k1) as DataSourceRowWithBigint,
          rowsByKey.get(k2) as DataSourceRowWithBigint,
        ),
      );
    }
  }

  let included: Set<string> | undefined;
  if (filter) {
    included = new Set<string>();
    for (const row of rows) {
      if (filter(row)) {
        let key: string = row[KEY];
        while (key !== ROOT && !included.has(key)) {
          included.add(key);
          key = parents.get(key) as string;
        }
      }
    }
  }
  const isIncluded = (key: string) => included?.has(key) ?? true;
  const filtered = filter !== undefined;

  const visibleRows: DataSourceRowWithBigint[] = [];
  const addRows = (parentKey: string, depth: number) => {
    for (const key of children.get(parentKey) ?? []) {
      if (!isIncluded(key)) {
        continue;
      }
      const childCount = (children.get(key) ?? []).filter(isIncluded).length;
      const isLeaf = childCount === 0;
      const isExpanded = expansion.isExpanded(key, depth, filtered) && !isLeaf;
      const row = (rowsByKey.get(key) as DataSourceRowWithBigint).slice();
      const idx = visibleRows.length;
      row[IDX] = idx;
      row[RENDER_IDX] = idx;
      row[IS_LEAF] = isLeaf;
      row[IS_EXPANDED] = isExpanded;
      row[DEPTH] = depth;
      row[COUNT] = childCount;
      visibleRows.push(row as DataSourceRowWithBigint);
      if (isExpanded) {
        addRows(key, depth + 1);
      }
    }
  };
  addRows(ROOT, 1);

  expansion.retain(new Set(rowsByKey.keys()));

  return { children, rows: visibleRows };
};

/** Every key below the given row, unfiltered. */
export const getDescendants = (
  children: Map<string, string[]>,
  key: string,
): string[] => {
  const result: string[] = [];
  const stack = [...(children.get(key) ?? [])];
  while (stack.length > 0) {
    const childKey = stack.pop() as string;
    result.push(childKey);
    stack.push(...(children.get(childKey) ?? []));
  }
  return result;
};
