import type { ColumnDescriptor } from "@vuu-ui/vuu-table-types";
import { EventEmitter, itemsOrOrderChanged } from "@vuu-ui/vuu-utils";
import {
  ColumnChangeSource,
  type ColumnModel,
  type ColumnsChangeHandler,
} from "@vuu-ui/vuu-table";

/**
 * A named list of columns, in display order, and the quick filters shown
 * with them.
 */
export interface ColumnSet {
  /** Unique within a ColumnSetModel, the name identifies the set. */
  name: string;
  /** Column names, in order, as last edited. Edits are saved as they are made. */
  columns: string[];
  /** Column names, in order, at the last explicit save. Revert to saved restores these. */
  savedColumns: string[];
  /**
   * The fields with quick filters, in order, saved as they are edited. A
   * field need not be one of the columns. Undefined in a set saved without
   * them: the host shows its own.
   */
  quickFilterColumns?: string[];
  /**
   * The quick filter fields at the last explicit save. Revert to saved
   * restores these. Undefined when they match quickFilterColumns.
   */
  savedQuickFilterColumns?: string[];
}

/**
 * Everything a host needs to persist, to restore the column sets of a grid.
 */
export interface ColumnSetsState {
  columnSets: ColumnSet[];
  /** Name of the column set in view, if any. */
  activeColumnSet?: string;
}

export type ColumnSetsChangeReason =
  | "activated"
  | "created"
  | "deleted"
  | "edited"
  /** A new set is begun with startNewColumnSet, or abandoned. */
  | "new"
  | "renamed"
  | "reverted"
  | "saved"
  /** Set with setColumnSets, as changed elsewhere, e.g. by another grid. */
  | "updated";

export type ColumnSetsChangeHandler = (
  state: ColumnSetsState,
  reason: ColumnSetsChangeReason,
) => void;

export type ColumnSetEvents = {
  change: ColumnSetsChangeHandler;
};

export const NO_COLUMN_SETS: ColumnSetsState = { columnSets: [] };

const columnNames = (columns: readonly ColumnDescriptor[]) =>
  columns.map(({ name }) => name);

/**
 * The columns of the active column set, as descriptors from availableColumns.
 * A host uses this to configure the Table with the column set in view.
 * Returns undefined if no column set is active.
 */
export const getActiveColumnSetColumns = (
  { activeColumnSet, columnSets }: ColumnSetsState,
  availableColumns: readonly ColumnDescriptor[],
): ColumnDescriptor[] | undefined => {
  const columnSet = columnSets.find(({ name }) => name === activeColumnSet);
  if (columnSet) {
    return columnSet.columns
      .map((name) => availableColumns.find((col) => col.name === name))
      .filter((col): col is ColumnDescriptor => col !== undefined);
  }
};

/**
 * Why a name cannot be used for a column set, or undefined if it can.
 * currentName is the name of the set being renamed, if any.
 */
export const getColumnSetNameError = (
  name: string,
  columnSets: readonly ColumnSet[],
  currentName?: string,
) => {
  const trimmedName = name.trim();
  if (trimmedName === "") {
    return "Enter a name";
  } else if (
    columnSets.some(
      (set) =>
        set.name !== currentName &&
        set.name.toLowerCase() === trimmedName.toLowerCase(),
    )
  ) {
    return "A column set with this name already exists";
  }
};

/**
 * A name for a copy of the column set `name` that no set in `columnSets` has:
 * "Pricing copy", then "Pricing copy 2", "Pricing copy 3" and so on.
 */
export const getColumnSetCopyName = (
  name: string,
  columnSets: readonly ColumnSet[],
) => {
  let copyName = `${name} copy`;
  for (
    let suffix = 2;
    getColumnSetNameError(copyName, columnSets) !== undefined;
    suffix += 1
  ) {
    copyName = `${name} copy ${suffix}`;
  }
  return copyName;
};

const sameColumnSets = (a: readonly ColumnSet[], b: readonly ColumnSet[]) =>
  JSON.stringify(a) === JSON.stringify(b);

const savedQuickFilterColumns = (columnSet: ColumnSet) =>
  columnSet.savedQuickFilterColumns ?? columnSet.quickFilterColumns;

/** A set as saved: its columns and quick filter fields are those last saved. */
const asSaved = ({
  name,
  columns,
  quickFilterColumns,
}: Pick<ColumnSet, "name" | "columns" | "quickFilterColumns">): ColumnSet => ({
  name,
  columns,
  savedColumns: columns,
  ...(quickFilterColumns ? { quickFilterColumns } : {}),
});

/** What was in view when a new set was begun, restored if it is abandoned. */
interface InViewBeforeNew {
  activeColumnSet?: string;
  columns: string[];
  quickFilterColumns?: string[];
}

/**
 * Manages the column sets of a grid, wired to the grid's ColumnModel.
 *
 * - Showing a column set replaces the selected columns in the ColumnModel.
 * - Any change to the selected columns (add, remove, reorder) is saved to the
 *   active column set.
 * - Each set has its own quick filter fields: the host shows those of the
 *   active set, and passes edits to them to setQuickFilterColumns.
 * - Save keeps the columns and quick filter fields of the active set, so
 *   Revert to saved restores them.
 * - startNewColumnSet shows every column and no quick filters, with no set
 *   active, until the new set is saved with saveAs or abandoned with
 *   cancelNewColumnSet.
 * - Filter values belong to the grid, not the column set, so are unaffected
 *   by a change of column set.
 *
 * The model holds no storage. The host provides the initial state and
 * persists the state passed to change listeners.
 */
export class ColumnSetModel extends EventEmitter<ColumnSetEvents> {
  #columnModel: ColumnModel;
  #connected = false;
  /** Set while a new column set is begun but not yet saved. */
  #inViewBeforeNew: InViewBeforeNew | undefined;
  /** The quick filter fields in view while no set is active. */
  #quickFilterColumns: string[] | undefined;
  #state: ColumnSetsState;

  constructor(
    columnModel: ColumnModel,
    state: ColumnSetsState = NO_COLUMN_SETS,
  ) {
    super();
    this.#columnModel = columnModel;
    this.#state = state.columnSets.some(
      ({ name }) => name === state.activeColumnSet,
    )
      ? state
      : { columnSets: state.columnSets };
    this.connect();
  }

  get columnModel() {
    return this.#columnModel;
  }

  get state() {
    return this.#state;
  }

  get columnSets() {
    return this.#state.columnSets;
  }

  get activeColumnSet(): ColumnSet | undefined {
    const { activeColumnSet, columnSets } = this.#state;
    return columnSets.find(({ name }) => name === activeColumnSet);
  }

  /**
   * The quick filter fields of the active set or, with no set active, those
   * in view. Undefined when neither has any: the host shows its own.
   */
  get quickFilterColumns(): string[] | undefined {
    const columnSet = this.activeColumnSet;
    return columnSet ? columnSet.quickFilterColumns : this.#quickFilterColumns;
  }

  /**
   * Edit the quick filter fields in view: those of the active set, or, with
   * no set active, those a new set saves.
   */
  setQuickFilterColumns(columns: string[]) {
    const columnSet = this.activeColumnSet;
    if (columnSet === undefined) {
      if (
        this.#quickFilterColumns === undefined ||
        itemsOrOrderChanged(this.#quickFilterColumns, columns)
      ) {
        this.#quickFilterColumns = columns;
        this.setState(this.#state, "edited");
      }
    } else if (
      columnSet.quickFilterColumns === undefined ||
      itemsOrOrderChanged(columnSet.quickFilterColumns, columns)
    ) {
      const saved = savedQuickFilterColumns(columnSet) ?? [];
      const { savedQuickFilterColumns: _, ...rest } = columnSet;
      this.updateColumnSet(
        {
          ...rest,
          quickFilterColumns: columns,
          ...(itemsOrOrderChanged(saved, columns)
            ? { savedQuickFilterColumns: saved }
            : {}),
        },
        "edited",
      );
    }
  }

  /**
   * True if the columns or quick filter fields of the active set differ from
   * those last saved.
   */
  get isModified() {
    const columnSet = this.activeColumnSet;
    return columnSet
      ? itemsOrOrderChanged(columnSet.columns, columnSet.savedColumns) ||
          columnSet.savedQuickFilterColumns !== undefined
      : false;
  }

  /**
   * True while a new column set is begun with startNewColumnSet and not yet
   * saved or abandoned.
   */
  get isNewColumnSet() {
    return this.#inViewBeforeNew !== undefined;
  }

  /**
   * Begin a new column set: no set is active, every column is shown and
   * there are no quick filters. saveAs saves it, cancelNewColumnSet restores
   * what was in view before.
   */
  startNewColumnSet() {
    if (this.#inViewBeforeNew === undefined) {
      this.#inViewBeforeNew = {
        activeColumnSet: this.#state.activeColumnSet,
        columns: columnNames(this.#columnModel.selectedColumns),
        quickFilterColumns: this.quickFilterColumns,
      };
      this.#quickFilterColumns = [];
      this.setState({ columnSets: this.#state.columnSets }, "new");
      this.#columnModel.replaceSelectedColumns(
        columnNames(this.#columnModel.allColumns),
        ColumnChangeSource.ColumnSet,
      );
    }
  }

  /**
   * Abandon the new column set begun with startNewColumnSet, restoring the
   * set, or the columns and quick filter fields, in view before.
   */
  cancelNewColumnSet() {
    const inView = this.#inViewBeforeNew;
    if (inView) {
      this.#inViewBeforeNew = undefined;
      const columnSet = this.#state.columnSets.find(
        ({ name }) => name === inView.activeColumnSet,
      );
      if (columnSet) {
        this.setState(
          { ...this.#state, activeColumnSet: columnSet.name },
          "new",
        );
        this.#columnModel.replaceSelectedColumns(
          columnSet.columns,
          ColumnChangeSource.ColumnSet,
        );
      } else {
        this.#quickFilterColumns = inView.quickFilterColumns;
        this.setState(this.#state, "new");
        this.#columnModel.replaceSelectedColumns(
          inView.columns,
          ColumnChangeSource.ColumnSet,
        );
      }
    }
  }

  /**
   * Listen for changes to the selected columns in the ColumnModel. Called by
   * the constructor, needed only to reconnect after dispose.
   */
  connect() {
    if (!this.#connected) {
      this.#columnModel.on("change", this.handleColumnsChange);
      this.#connected = true;
    }
  }

  dispose() {
    this.#columnModel.removeListener("change", this.handleColumnsChange);
    this.#connected = false;
  }

  /**
   * Show the named column set, replacing the selected columns.
   */
  setActiveColumnSet(name: string) {
    const columnSet = this.#state.columnSets.find((set) => set.name === name);
    if (columnSet === undefined) {
      throw Error(`[ColumnSetModel] no column set named '${name}'`);
    }
    this.#inViewBeforeNew = undefined;
    if (name !== this.#state.activeColumnSet) {
      this.setState({ ...this.#state, activeColumnSet: name }, "activated");
      this.#columnModel.replaceSelectedColumns(
        columnSet.columns,
        ColumnChangeSource.ColumnSet,
      );
    }
  }

  /**
   * Save the columns in view, in order, and the quick filter fields in view,
   * as a new column set and make it the active set.
   */
  saveAs(name: string) {
    const error = getColumnSetNameError(name, this.#state.columnSets);
    if (error) {
      throw Error(`[ColumnSetModel] saveAs '${name}', ${error}`);
    }
    const columnSet = asSaved({
      name: name.trim(),
      columns: columnNames(this.#columnModel.selectedColumns),
      quickFilterColumns: this.quickFilterColumns,
    });
    this.#inViewBeforeNew = undefined;
    this.setState(
      {
        columnSets: this.#state.columnSets.concat(columnSet),
        activeColumnSet: columnSet.name,
      },
      "created",
    );
  }

  /**
   * Save the columns of the named column set as a new set, named by
   * getColumnSetCopyName, and show it. Returns the new set's name.
   */
  duplicate(name: string) {
    const columnSet = this.#state.columnSets.find((set) => set.name === name);
    if (columnSet === undefined) {
      throw Error(`[ColumnSetModel] no column set named '${name}'`);
    }
    const copy = asSaved({
      name: getColumnSetCopyName(name, this.#state.columnSets),
      columns: columnSet.columns,
      quickFilterColumns: columnSet.quickFilterColumns,
    });
    this.#inViewBeforeNew = undefined;
    this.setState(
      {
        columnSets: this.#state.columnSets.concat(copy),
        activeColumnSet: copy.name,
      },
      "created",
    );
    this.#columnModel.replaceSelectedColumns(
      copy.columns,
      ColumnChangeSource.ColumnSet,
    );
    return copy.name;
  }

  /**
   * Replace the column sets with those changed elsewhere, e.g. by another
   * grid showing the same sets. The active set stays active if it is still
   * there, and the columns in view follow any change to it. Does nothing if
   * the sets are unchanged.
   */
  setColumnSets(columnSets: ColumnSet[]) {
    if (sameColumnSets(columnSets, this.#state.columnSets)) {
      return;
    }
    const { activeColumnSet } = this.#state;
    const active = columnSets.find(({ name }) => name === activeColumnSet);
    this.setState({ columnSets, activeColumnSet: active?.name }, "updated");
    if (
      active &&
      itemsOrOrderChanged(
        active.columns,
        columnNames(this.#columnModel.selectedColumns),
      )
    ) {
      this.#columnModel.replaceSelectedColumns(
        active.columns,
        ColumnChangeSource.ColumnSet,
      );
    }
  }

  rename(name: string, newName: string) {
    const error = getColumnSetNameError(newName, this.#state.columnSets, name);
    if (error) {
      throw Error(`[ColumnSetModel] rename '${name}', ${error}`);
    }
    const trimmedName = newName.trim();
    if (trimmedName !== name) {
      const { activeColumnSet, columnSets } = this.#state;
      this.setState(
        {
          columnSets: columnSets.map((set) =>
            set.name === name ? { ...set, name: trimmedName } : set,
          ),
          activeColumnSet:
            activeColumnSet === name ? trimmedName : activeColumnSet,
        },
        "renamed",
      );
    }
  }

  /**
   * Save the columns and quick filter fields of the active column set, so
   * Revert to saved restores these.
   */
  save() {
    const columnSet = this.activeColumnSet;
    if (columnSet && this.isModified) {
      this.updateColumnSet(asSaved(columnSet), "saved");
    }
  }

  /**
   * Restore the columns and quick filter fields of the active column set to
   * those last saved.
   */
  revertToSaved() {
    const columnSet = this.activeColumnSet;
    if (columnSet && this.isModified) {
      this.updateColumnSet(
        asSaved({
          ...columnSet,
          columns: columnSet.savedColumns,
          quickFilterColumns: savedQuickFilterColumns(columnSet),
        }),
        "reverted",
      );
      this.#columnModel.replaceSelectedColumns(
        columnSet.savedColumns,
        ColumnChangeSource.ColumnSet,
      );
    }
  }

  /**
   * Delete the named column set. If it is the active set, the columns and
   * quick filter fields in view are unchanged and no set is active.
   */
  delete(name: string) {
    const { activeColumnSet, columnSets } = this.#state;
    if (columnSets.some((set) => set.name === name)) {
      if (name === activeColumnSet) {
        this.#quickFilterColumns =
          this.activeColumnSet?.quickFilterColumns ?? this.#quickFilterColumns;
      }
      this.setState(
        {
          columnSets: columnSets.filter((set) => set.name !== name),
          activeColumnSet:
            activeColumnSet === name ? undefined : activeColumnSet,
        },
        "deleted",
      );
    }
  }

  private handleColumnsChange: ColumnsChangeHandler = (columns, source) => {
    const columnSet = this.activeColumnSet;
    if (columnSet && source !== ColumnChangeSource.ColumnSet) {
      const names = columnNames(columns);
      if (itemsOrOrderChanged(columnSet.columns, names)) {
        this.updateColumnSet({ ...columnSet, columns: names }, "edited");
      }
    }
  };

  private updateColumnSet(
    columnSet: ColumnSet,
    reason: ColumnSetsChangeReason,
  ) {
    this.setState(
      {
        ...this.#state,
        columnSets: this.#state.columnSets.map((set) =>
          set.name === columnSet.name ? columnSet : set,
        ),
      },
      reason,
    );
  }

  private setState(state: ColumnSetsState, reason: ColumnSetsChangeReason) {
    this.#state =
      state.activeColumnSet === undefined
        ? { columnSets: state.columnSets }
        : state;
    this.emit("change", this.#state, reason);
  }
}
