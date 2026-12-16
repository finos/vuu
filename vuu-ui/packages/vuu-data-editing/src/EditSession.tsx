import type {
  CopyOption,
  DataSource,
  DeleteRowMode,
  EditSessionMode,
  SchemaColumn,
  SessionType,
  EditValue,
} from "@vuu-ui/vuu-data-types";
import type {
  DeselectRowRequest,
  RpcResult,
  VuuRowDataItemType,
} from "@vuu-ui/vuu-protocol-types";
import {
  EventEmitter,
  isRpcError,
  NULL_RANGE,
  StaleUpdateError,
} from "@vuu-ui/vuu-utils";
import type {
  CellChange,
  CommitChangeOptions,
  TableEditSession,
} from "./TableEditSession";

export type EditState = "clean" | "dirty" | "invalid" | "stale";
export type EditActionType = "deleteRow" | "addRow" | "editCell";
export type EditSessionValue = EditValue | object;
const isEditObject = (value: EditSessionValue): value is object =>
  typeof value === "object" && value !== null;
export type EditCommitOptions = {
  dataSourceValue?: EditValue;
  /**
   * Record the commit as a change, that undoLastChange can revert.
   * @default true
   */
  recordChange?: boolean;
  syncToDataSource?: boolean;
};
/** Column name to default value mapping applied to every addRow call when a column is absent from the row data. */
export type RowDefaultDataItemValues = Record<string, VuuRowDataItemType>;
export type EditSessionApi = "createSessionDataSource" | "beginEditSession";

export type EditSessionConstructorProps = {
  /**
   * Returns a data source on the source table without its filter. When given,
   * an "All" session copies every row, not just those that pass the filter.
   * A new data source is subscribed while the session is active. It may
   * return the source data source itself, when that has no filter, which is
   * already subscribed.
   */
  createCopySource?: () => DataSource;
  dataSource: DataSource;
  /** @default "soft" */
  deleteMode?: DeleteRowMode;
  /** @default "createSessionDataSource" */
  editSessionApi?: EditSessionApi;
  /** Default column values merged into every addRow call for absent columns. Pass a stable reference. */
  rowDefaults?: RowDefaultDataItemValues;
};

export type AddRowResultData = {
  key?: string | number;
};

export type DeleteSelectedRowsResultData = {
  deletedKeys?: string[];
};

type DeselectRowAction = Omit<DeselectRowRequest, "vpId">;

const toEditSessionMode = (copyOption: CopyOption): EditSessionMode => {
  switch (copyOption) {
    case "All":
      return "all-rows";
    case "Selected":
      return "selected-rows";
    case "Empty":
      return "empty-session-table";
  }
};
export type NewRowState = {
  columns: readonly string[];
  requiredColumns?: readonly string[];
  draftRevision: number;
  errors: Readonly<Record<string, string>>;
  submitting: boolean;
  values: Readonly<Record<string, VuuRowDataItemType>>;
  /**
   * Set when the server rejected the row. The message is reported against
   * this column (the final column, where an inline add row shows it) and is
   * cleared by the next change to the draft.
   */
  rowErrorColumn?: string;
};

export type EditLifecycle =
  | { status: "idle" }
  | { status: "starting" }
  | { status: "active"; sessionDataSource: DataSource }
  | { status: "ending"; sessionDataSource: DataSource }
  | {
      status: "error";
      operation: "begin" | "end";
      error: Error;
      sessionDataSource?: DataSource;
    };

export class EditError extends Error {}
export class SupersededEditError extends Error {}

type CellEdit = {
  originalValue: EditSessionValue;
  editedValue: EditSessionValue;
  isValid: boolean;
};

type RowEditDetails = {
  /**
   * Column name => cell edit details
   */
  cellEdits: Map<string, CellEdit>;
};

type EditSessionEvents = {
  cellEditChanged: (key: string, columnName: string) => void;
  /** A row has been added, deleted, or had that change undone. */
  rowActionChanged: (key: string) => void;
  editState: (editState: EditState) => void;
  lifecycle: (lifecycle: EditLifecycle) => void;
  newRow: (newRowState: NewRowState) => void;
  /** A change has been recorded or undone. */
  historyChanged: (canUndo: boolean) => void;
};

export class EditSession
  extends EventEmitter<EditSessionEvents>
  implements TableEditSession
{
  static readonly newRowKey = "__vuu_new_row__";
  /**
   *  Row key => row edits
   */
  #rowEdits = new Map<string, RowEditDetails>();
  #addedRowKeys = new Set<string>();
  #deletedRowKeys = new Set<string>();
  #editCount = 0;
  #deleteCount = 0;
  #addCount = 0;
  #invalidCount = 0;
  #isStale = false;
  #commitRevision = 0;
  #cellCommitRevisions = new Map<string, Map<string, number>>();
  /** The value last committed to each cell, by row key and column name. */
  #committedValues = new Map<string, Map<string, EditValue>>();
  /** Committed changes, latest last. Each is the cell edits made together. */
  #changes: CellChange[][] = [];
  #deleteMode: DeleteRowMode;
  #editSessionApi: EditSessionApi;
  #rowDefaults: RowDefaultDataItemValues;
  #sourceTableDataSource?: DataSource;
  #sessionDataSource?: DataSource;
  #createCopySource?: () => DataSource;
  #copySource?: DataSource;
  #newRowState: NewRowState = {
    columns: [],
    requiredColumns: [],
    draftRevision: 0,
    errors: {},
    submitting: false,
    values: {},
  };
  #lifecycle: EditLifecycle = { status: "idle" };
  /** Prevent begin/end RPCs from overlapping and observing stale lifecycle state. */
  #transitionQueue: Promise<void> = Promise.resolve();

  constructor({
    createCopySource,
    dataSource,
    deleteMode = "soft",
    editSessionApi = "createSessionDataSource",
    rowDefaults = {},
  }: EditSessionConstructorProps) {
    super();
    this.#sourceTableDataSource = dataSource;
    this.#createCopySource = createCopySource;
    this.#deleteMode = deleteMode;
    this.#editSessionApi = editSessionApi;
    this.#rowDefaults = { ...rowDefaults };
  }

  get editCount() {
    return this.#editCount;
  }

  /** The column values every added row is given, unless the row sets them. */
  get rowDefaults(): Readonly<RowDefaultDataItemValues> {
    return this.#rowDefaults;
  }

  get invalidCount() {
    return this.#invalidCount;
  }

  get deleteCount() {
    return this.#deleteCount;
  }

  get addCount() {
    return this.#addCount;
  }

  get editState(): EditState {
    if (this.#invalidCount > 0) {
      return "invalid";
    }
    if (this.#isStale) {
      return "stale";
    }
    return this.#editCount === 0 &&
      this.#deleteCount === 0 &&
      this.#addCount === 0
      ? "clean"
      : "dirty";
  }

  get isDirty(): boolean {
    return this.editState !== "clean";
  }
  get canCancel() {
    return (
      this.lifecycle.status === "active" ||
      (this.lifecycle.status === "error" && this.lifecycle.operation === "end")
    );
  }

  get canSave() {
    return (
      this.canCancel &&
      (this.editState === "dirty" || this.editState === "stale") &&
      this.invalidCount === 0
    );
  }

  #emitEditStateChange(oldState: EditState, force = false) {
    const newState = this.editState;
    if (force || newState !== oldState) {
      this.emit("editState", newState);
    }
  }

  #setEditCounts(editCount: number, invalidCount: number) {
    if (editCount !== this.#editCount || invalidCount !== this.#invalidCount) {
      const oldState = this.editState;
      this.#editCount = editCount;
      this.#invalidCount = invalidCount;
      this.#emitEditStateChange(oldState);
    }
  }

  #setDeleteCount(val: number) {
    const newCount = Math.max(0, val);
    if (newCount !== this.#deleteCount) {
      const oldState = this.editState;
      const oldCount = this.#deleteCount;
      this.#deleteCount = newCount;
      this.#emitEditStateChange(oldState, oldCount === 0 || newCount === 0);
    }
  }

  #setAddCount(val: number) {
    const newCount = Math.max(0, val);
    if (newCount !== this.#addCount) {
      const oldState = this.editState;
      const oldCount = this.#addCount;
      this.#addCount = newCount;
      this.#emitEditStateChange(oldState, oldCount === 0 || newCount === 0);
    }
  }

  #setStale(isStale: boolean) {
    if (isStale !== this.#isStale) {
      const oldState = this.editState;
      this.#isStale = isStale;
      this.#emitEditStateChange(oldState);
    }
  }

  get newRowState(): NewRowState {
    return this.#newRowState;
  }

  isNewRow(key: string) {
    return key === EditSession.newRowKey;
  }

  isNewRowFinalColumn(columnName: string) {
    return this.#newRowState.columns.at(-1) === columnName;
  }

  isNewRowComplete() {
    const { errors, rowErrorColumn } = this.#newRowState;
    // a server rejection of the previous submit does not block a retry
    if (Object.keys(errors).some((column) => column !== rowErrorColumn)) {
      return false;
    }
    const requiredColumns =
      this.#newRowState.requiredColumns ?? this.#newRowState.columns;
    return requiredColumns.every((column) => {
      const value = this.#newRowState.values[column];
      return (
        value !== undefined &&
        (typeof value !== "string" || value.trim() !== "")
      );
    });
  }

  configureNewRow(
    columns: readonly string[],
    requiredColumns?: readonly string[],
  ) {
    if (
      columns.length === this.#newRowState.columns.length &&
      columns.every(
        (column, index) => column === this.#newRowState.columns[index],
      ) &&
      (!requiredColumns ||
        (this.#newRowState.requiredColumns !== undefined &&
          requiredColumns.length === this.#newRowState.requiredColumns.length &&
          requiredColumns.every(
            (column, index) =>
              column === this.#newRowState.requiredColumns?.[index],
          )))
    ) {
      return;
    }

    const columnSet = new Set(columns);
    const errors = Object.fromEntries(
      Object.entries(this.#newRowState.errors).filter(([column]) =>
        columnSet.has(column),
      ),
    );
    this.#setNewRowState({
      ...this.#newRowState,
      columns: [...columns],
      requiredColumns: requiredColumns ? [...requiredColumns] : undefined,
      errors,
    });
  }

  setNewRowValue(column: string, value: VuuRowDataItemType | undefined) {
    const { rowErrorColumn, ...newRowState } = this.#newRowState;
    const errors = { ...newRowState.errors };
    delete errors[column];
    if (rowErrorColumn !== undefined) {
      // the server rejection applied to the previous draft
      delete errors[rowErrorColumn];
    }
    const values = { ...newRowState.values };
    if (
      value === undefined ||
      value === null ||
      (typeof value === "string" && value.trim() === "")
    ) {
      delete values[column];
    } else {
      values[column] = value;
    }
    this.#setNewRowState({
      ...newRowState,
      errors,
      values,
    });
  }

  setNewRowError(column: string, errorMessage = "Invalid value") {
    const { rowErrorColumn, ...newRowState } = this.#newRowState;
    const errors = { ...newRowState.errors };
    if (rowErrorColumn !== undefined) {
      // the server rejection applied to the previous draft
      delete errors[rowErrorColumn];
    }
    const values = { ...newRowState.values };
    delete values[column];
    this.#setNewRowState({
      ...newRowState,
      errors: { ...errors, [column]: errorMessage },
      values,
    });
  }

  clearNewRowError(column: string) {
    if (!(column in this.#newRowState.errors)) {
      return;
    }
    const errors = { ...this.#newRowState.errors };
    delete errors[column];
    this.#setNewRowState({
      ...this.#newRowState,
      errors,
    });
  }

  /** Discards the new-row draft, leaving the rest of the session untouched. */
  clearNewRow() {
    this.#setNewRowState({
      columns: this.#newRowState.columns,
      draftRevision: this.#newRowState.draftRevision + 1,
      errors: {},
      requiredColumns: this.#newRowState.requiredColumns,
      submitting: false,
      values: {},
    });
  }

  async addNewRow(): Promise<RpcResult> {
    const requiredColumns =
      this.#newRowState.requiredColumns ?? this.#newRowState.columns;
    const missingErrors = Object.fromEntries(
      requiredColumns
        .filter((column) => {
          const value = this.#newRowState.values[column];
          return (
            value === undefined ||
            value === null ||
            (typeof value === "string" && value.trim() === "")
          );
        })
        .map((column) => [column, "Value required"]),
    );
    const { rowErrorColumn, ...newRowState } = this.#newRowState;
    // a previous server rejection must not block a retry
    const { [rowErrorColumn ?? ""]: _serverError, ...fieldErrors } =
      newRowState.errors;
    const errors =
      rowErrorColumn === undefined
        ? { ...newRowState.errors, ...missingErrors }
        : { ...fieldErrors, ...missingErrors };

    if (Object.keys(errors).length > 0) {
      this.#setNewRowState({ ...this.#newRowState, errors });
      return { data: undefined, type: "SUCCESS_RESULT" };
    }

    if (this.#newRowState.submitting) {
      return { data: undefined, type: "SUCCESS_RESULT" };
    }

    this.#setNewRowState({ ...newRowState, errors, submitting: true });
    try {
      const response = await this.addRow({ ...this.#newRowState.values });
      if (isRpcError(response)) {
        const finalColumn = this.#newRowState.columns.at(-1);
        this.#setNewRowState({
          ...this.#newRowState,
          errors: finalColumn
            ? { [finalColumn]: response.errorMessage }
            : this.#newRowState.errors,
          rowErrorColumn: finalColumn,
          submitting: false,
        });
        return response;
      }

      this.#setNewRowState({
        columns: this.#newRowState.columns,
        requiredColumns: this.#newRowState.requiredColumns,
        draftRevision: this.#newRowState.draftRevision + 1,
        errors: {},
        submitting: false,
        values: {},
      });
      return response;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unable to add row";
      const finalColumn = this.#newRowState.columns.at(-1);
      this.#setNewRowState({
        ...this.#newRowState,
        errors: finalColumn
          ? { [finalColumn]: errorMessage }
          : this.#newRowState.errors,
        rowErrorColumn: finalColumn,
        submitting: false,
      });
      return { errorMessage, type: "ERROR_RESULT" };
    }
  }

  #setNewRowState(newRowState: NewRowState) {
    this.#newRowState = newRowState;
    this.emit("newRow", newRowState);
  }

  async deleteSelectedRows(): Promise<RpcResult> {
    const deleteSelectedRows = this.dataSource?.deleteSelectedRows;
    if (deleteSelectedRows === undefined) {
      throw Error("[EditSession] datasource does not support deleting rows");
    }

    const selectedRowsCount = this.dataSource?.selectedRowsCount ?? 0;
    if (selectedRowsCount === 0) {
      return { data: undefined, type: "SUCCESS_RESULT" };
    }

    const deleteRevision = this.#commitRevision;
    const response = await deleteSelectedRows.call(
      this.dataSource,
      this.#deleteMode,
    );
    if (response === undefined) {
      throw Error(
        "[EditSession] datasource returned no response when deleting rows",
      );
    }
    if (isRpcError(response)) return response;

    const deletedKeys = (
      response.data as DeleteSelectedRowsResultData | undefined
    )?.deletedKeys;

    if (deletedKeys && deletedKeys.length > 0) {
      const oldState = this.editState;
      let addedRowsDeleted = 0;
      for (const key of deletedKeys) {
        if (this.#addedRowKeys.has(key)) {
          this.#addedRowKeys.delete(key);
          this.#discardRowEdits(key, deleteRevision);
          addedRowsDeleted++;
        } else {
          this.#deletedRowKeys.add(key);
        }
      }
      const sourceRowsDeleted = deletedKeys.length - addedRowsDeleted;
      if (sourceRowsDeleted > 0) {
        this.#deleteCount += sourceRowsDeleted;
      }
      if (addedRowsDeleted > 0) {
        this.#addCount = Math.max(0, this.#addCount - addedRowsDeleted);
      }
      this.#emitEditStateChange(oldState);
      for (const key of deletedKeys) {
        this.emit("rowActionChanged", key);
      }
    } else if (selectedRowsCount > 0) {
      this.#setDeleteCount(this.#deleteCount + selectedRowsCount);
    }
    await this.dataSource?.select?.({ type: "DESELECT_ALL" });
    return response;
  }

  async addRow(
    rowData: Record<string, VuuRowDataItemType> = {},
  ): Promise<RpcResult> {
    const addRow = this.dataSource?.addRow;
    if (addRow === undefined) {
      throw Error("[EditSession] datasource does not support adding rows");
    }

    const response = await addRow.call(this.dataSource, {
      ...this.#rowDefaults,
      ...rowData,
    });
    if (response === undefined) {
      throw Error(
        "[EditSession] datasource returned no response when adding row",
      );
    }
    if (!isRpcError(response)) {
      const key = (response.data as AddRowResultData | undefined)?.key;
      this.#setAddCount(this.#addCount + 1);
      if (key !== undefined && key !== null) {
        this.#addedRowKeys.add(String(key));
        this.emit("rowActionChanged", String(key));
      }
    }
    return response;
  }

  hasRowChanges(key: string): boolean {
    return this.#rowEdits.has(key);
  }

  /**
   * The change made to a row in this edit session, as known by the client,
   * or undefined if the row is unchanged.
   */
  getRowAction(key: string): EditActionType | undefined {
    if (this.#addedRowKeys.has(key)) {
      return "addRow";
    } else if (this.#deletedRowKeys.has(key)) {
      return "deleteRow";
    }
    const cellEdits = this.#rowEdits.get(key)?.cellEdits;
    if (
      cellEdits &&
      [...cellEdits.keys()].some((columnName) =>
        this.isCellEdited(key, columnName),
      )
    ) {
      return "editCell";
    }
    return undefined;
  }

  /**
   * The keys of the rows added, deleted or edited in this edit session, as
   * known by the client.
   */
  get changedRowKeys(): string[] {
    const keys = new Set([...this.#addedRowKeys, ...this.#deletedRowKeys]);
    for (const key of this.#rowEdits.keys()) {
      if (this.getRowAction(key) !== undefined) {
        keys.add(key);
      }
    }
    return [...keys];
  }

  /**
   * The edited values for a row, keyed by column name. Includes invalid
   * edits. Returns an empty object when the row has no edits.
   */
  getEditedValues(key: string): Record<string, EditSessionValue> {
    const cellEdits = this.#rowEdits.get(key)?.cellEdits;
    if (!cellEdits) {
      return {};
    }
    return Object.fromEntries(
      Array.from(cellEdits, ([column, { editedValue }]) => [
        column,
        editedValue,
      ]),
    );
  }

  isCellEdited(key: string, columnName: string): boolean {
    const cellEdit = this.#rowEdits.get(key)?.cellEdits.get(columnName);
    return (
      cellEdit?.isValid === true &&
      cellEdit.originalValue !== cellEdit.editedValue
    );
  }

  #discardRowEdits(
    key: string,
    maxRevision: number,
    columnsToDiscard?: ReadonlySet<string>,
  ) {
    const rowEdits = this.#rowEdits.get(key);
    if (!rowEdits) return;

    const columns = columnsToDiscard ?? new Set(rowEdits.cellEdits.keys());
    const changedColumns: string[] = [];
    let removedValidCount = 0;
    let removedInvalidCount = 0;

    for (const columnName of columns) {
      const latestRevision =
        this.#cellCommitRevisions.get(key)?.get(columnName) ?? 0;
      if (latestRevision > maxRevision) {
        continue;
      }
      const existing = rowEdits.cellEdits.get(columnName);
      if (existing) {
        if (!isEditObject(existing.originalValue)) {
          this.#setCommittedValue(key, columnName, existing.originalValue);
        }
        if (existing.isValid) {
          removedValidCount++;
        } else {
          removedInvalidCount++;
        }
      }
      if (this.isCellEdited(key, columnName)) {
        changedColumns.push(columnName);
      }
      rowEdits.cellEdits.delete(columnName);
      this.#setCellCommitRevision(key, columnName);
    }
    if (rowEdits.cellEdits.size === 0) {
      this.#rowEdits.delete(key);
    }

    this.#editCount -= removedValidCount;
    this.#invalidCount -= removedInvalidCount;

    for (const columnName of changedColumns) {
      this.emit("cellEditChanged", key, columnName);
    }
  }

  async undoRowChange(
    key: string,
    action: EditActionType,
  ): Promise<RpcResult | undefined> {
    if (!this.inEditMode) return;

    const undoRevision = this.#commitRevision;
    const rowEditsAtRequest = this.#rowEdits.get(key);
    const columnsAtRequest = new Set(rowEditsAtRequest?.cellEdits.keys());
    const response = await this.dataSource?.undoRowChange?.(key);

    if (response === undefined) {
      return undefined;
    }
    if (isRpcError(response)) {
      return response;
    }

    const oldState = this.editState;

    this.#discardRowEdits(key, undoRevision, columnsAtRequest);
    this.#setChanges(
      this.#changes
        .map((change) => change.filter((cell) => cell.key !== key))
        .filter((change) => change.length > 0),
    );

    if (action === "deleteRow" || this.#deletedRowKeys.has(key)) {
      this.#deletedRowKeys.delete(key);
      this.#deleteCount = Math.max(0, this.#deleteCount - 1);
    }

    // If the row was newly inserted, decrement addCount
    const wasInsertedRow = action === "addRow" || this.#addedRowKeys.has(key);
    if (wasInsertedRow) {
      this.#addedRowKeys.delete(key);
      this.#addCount = Math.max(0, this.#addCount - 1);
      if (this.dataSource?.selectedRowsCount !== 0) {
        await this.dataSource?.select?.({
          preserveExistingSelection: true,
          rowKey: key,
          type: "DESELECT_ROW",
        } as DeselectRowAction);
      }
    }

    this.#emitEditStateChange(oldState);
    this.emit("rowActionChanged", key);

    return response;
  }

  #clearEdits() {
    const oldState = this.editState;
    const editedCells = [...this.#rowEdits].flatMap(([key, { cellEdits }]) =>
      [...cellEdits.keys()]
        .filter((columnName) => this.isCellEdited(key, columnName))
        .map((columnName) => [key, columnName] as const),
    );
    const changedRows = [...this.#addedRowKeys, ...this.#deletedRowKeys];
    this.#rowEdits.clear();
    this.#addedRowKeys.clear();
    this.#deletedRowKeys.clear();
    this.#cellCommitRevisions.clear();
    this.#committedValues.clear();
    this.#setChanges([]);
    this.#editCount = 0;
    this.#deleteCount = 0;
    this.#addCount = 0;
    this.#invalidCount = 0;
    this.#isStale = false;
    this.#setNewRowState({
      columns: this.#newRowState.columns,
      draftRevision: this.#newRowState.draftRevision + 1,
      errors: {},
      submitting: false,
      values: {},
    });
    for (const [key, columnName] of editedCells) {
      this.emit("cellEditChanged", key, columnName);
    }
    for (const key of changedRows) {
      this.emit("rowActionChanged", key);
    }
    this.#emitEditStateChange(oldState);
  }

  #setLifecycle(lifecycle: EditLifecycle) {
    this.#lifecycle = lifecycle;
    this.emit("lifecycle", lifecycle);
  }

  #handleSessionUnsubscribed = () => {
    if (this.canCancel) {
      void this.end(false);
    }
  };

  #enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.#transitionQueue.then(operation);
    // Reassign to a settled continuation: callers keep the real result, while a
    // rejected transition cannot poison the queue for later begin/end requests.
    this.#transitionQueue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  begin(
    copyOption: CopyOption = "All",
    sessionType: SessionType = "edit",
  ): Promise<DataSource> {
    return this.#enqueue(async () => {
      if (
        this.#lifecycle.status === "active" ||
        (this.#lifecycle.status === "error" &&
          this.#lifecycle.operation === "end")
      ) {
        const sessionDataSource = this.#sessionDataSource;
        if (!sessionDataSource) {
          throw new Error("[EditSession] active lifecycle has no datasource");
        }
        if (this.#lifecycle.status === "error") {
          this.#setLifecycle({
            status: "active",
            sessionDataSource,
          });
        }
        return sessionDataSource;
      }

      this.#setLifecycle({ status: "starting" });

      try {
        const sourceDataSource = this.#sourceTableDataSource;
        const copyFrom =
          copyOption === "All" ? await this.#subscribeCopySource() : undefined;
        // no overrides, so the source's own session config applies
        const copyFromArgs = copyFrom ? ([undefined, copyFrom] as const) : [];
        const sessionDataSource =
          this.#editSessionApi === "beginEditSession"
            ? await sourceDataSource?.beginEditSession?.(
                toEditSessionMode(copyOption),
                ...copyFromArgs,
              )
            : await sourceDataSource?.createSessionDataSource?.(
                copyOption,
                sessionType,
                ...copyFromArgs,
              );
        if (!sessionDataSource) {
          throw new Error(
            `[EditSession] datasource does not support ${this.#editSessionApi}`,
          );
        }

        this.#sessionDataSource = sessionDataSource;
        sessionDataSource.on?.("unsubscribed", this.#handleSessionUnsubscribed);
        this.#setStale(false);
        this.#setLifecycle({ status: "active", sessionDataSource });

        this.reconcileWithSessionSchema();

        return sessionDataSource;
      } catch (cause) {
        const error = cause instanceof Error ? cause : new Error(String(cause));
        this.#releaseCopySource();
        this.#setLifecycle({ status: "error", operation: "begin", error });
        throw error;
      }
    });
  }

  /**
   * Safe to call repeatedly - schema of a remote session table typically arrives
   * after begin() resolves, so callers re-invoke this once 'subscribed' fires.
   */
  reconcileWithSessionSchema() {
    const sessionSchema = this.#sessionDataSource?.tableSchema;
    if (sessionSchema === undefined) {
      return;
    }

    const columnNames = new Set(
      sessionSchema.columns.map((c: SchemaColumn) => c.name),
    );
    const unknown = Object.keys(this.#rowDefaults).filter(
      (key) => !columnNames.has(key),
    );
    if (unknown.length > 0) {
      console.warn(
        `[EditSession] rowDefaults contains columns not in table schema, removing: ${unknown.join(", ")}`,
      );
      for (const key of unknown) {
        delete this.#rowDefaults[key];
      }
    }

    const sourceKey = (this.#sourceTableDataSource as Partial<DataSource>)
      ?.tableSchema?.key;
    if (sourceKey !== undefined && sourceKey !== sessionSchema.key) {
      // Row edits, deletes and undo state are keyed by row key, so they cannot
      // be carried across tables with different key columns.
      console.warn(
        `[EditSession] source table key '${sourceKey}' differs from session table key '${sessionSchema.key}', discarding pending edits`,
      );
      this.#clearEdits();
    }
  }

  get dataSource() {
    return this.#sessionDataSource ?? this.#sourceTableDataSource;
  }

  /** The dataSource of the table being edited. */
  get sourceDataSource() {
    return this.#sourceTableDataSource;
  }

  get sessionDataSource() {
    return this.#sessionDataSource;
  }

  /** The unfiltered viewport an "All" session was copied from, while the session is active. */
  get copySource() {
    return this.#copySource;
  }

  /**
   * Subscribes a new copy source and resolves once the server has built its
   * keys, which an "All" session table is copied from. Its first size update,
   * sent even when the size is 0, follows that. The source data source, when
   * returned as the copy source, is already subscribed.
   */
  async #subscribeCopySource() {
    const copySource = this.#createCopySource?.();
    if (copySource) {
      this.#copySource = copySource;
      if (copySource !== this.#sourceTableDataSource) {
        // no rows are rendered from it, only its keys are used
        await new Promise<void>((resolve, reject) => {
          copySource
            .subscribe({ range: NULL_RANGE }, (message) => {
              if (
                message.type === "viewport-update" &&
                message.size !== undefined
              ) {
                resolve();
              } else if (message.type === "subscribe-failed") {
                reject(new Error("[EditSession] copy source subscribe failed"));
              }
            })
            ?.catch(reject);
        });
      }
    }
    return copySource;
  }

  #releaseCopySource() {
    if (this.#copySource !== this.#sourceTableDataSource) {
      this.#copySource?.unsubscribe();
    }
    this.#copySource = undefined;
  }

  end(saveChanges = false, force = false): Promise<void> {
    return this.#enqueue(async () => {
      if (
        this.#lifecycle.status === "idle" ||
        (this.#lifecycle.status === "error" &&
          this.#lifecycle.operation === "begin")
      ) {
        if (this.#lifecycle.status !== "idle") {
          this.#setLifecycle({ status: "idle" });
        }
        return;
      }

      const sessionDataSource = this.#sessionDataSource;
      if (!sessionDataSource) {
        throw new Error("[EditSession] ending lifecycle has no datasource");
      }
      this.#setLifecycle({ status: "ending", sessionDataSource });

      try {
        if (sessionDataSource.status !== "unsubscribed" || saveChanges) {
          const response = await this.dataSource?.endEditSession?.(
            saveChanges,
            force,
          );
          if (isRpcError(response)) {
            throw new Error(response.errorMessage);
          }
        }
        sessionDataSource.removeListener?.(
          "unsubscribed",
          this.#handleSessionUnsubscribed,
        );
        this.#clearEdits();
        this.#sessionDataSource = undefined;
        this.#releaseCopySource();
        this.#setLifecycle({ status: "idle" });
      } catch (cause) {
        const error = cause instanceof Error ? cause : new Error(String(cause));
        if (error instanceof StaleUpdateError) {
          this.#setStale(true);
        }
        this.#setLifecycle({
          status: "error",
          operation: "end",
          error,
          sessionDataSource,
        });
        throw error;
      }
    });
  }

  get lifecycle() {
    return this.#lifecycle;
  }

  get inEditMode() {
    return (
      this.#lifecycle.status === "active" ||
      this.#lifecycle.status === "ending" ||
      (this.#lifecycle.status === "error" &&
        this.#lifecycle.operation === "end")
    );
  }

  #getOrCreateRowEdits(key: string): RowEditDetails {
    const rowEditDetails = this.#rowEdits.get(key);
    if (rowEditDetails) {
      return rowEditDetails;
    } else {
      const rowEditDetails = {
        cellEdits: new Map<string, CellEdit>(),
      };
      this.#rowEdits.set(key, rowEditDetails);
      return rowEditDetails;
    }
  }

  #storeCellEdit(
    key: string,
    cellEdits: Map<string, CellEdit>,
    column: string,
    originalValue: EditSessionValue,
    editedValue: EditSessionValue,
    isValid: boolean,
  ) {
    const wasEdited = this.isCellEdited(key, column);
    const existingCellEdit = cellEdits.get(column);
    const cellEdit: CellEdit = {
      // the original may be null, so this can't use ??
      originalValue: existingCellEdit
        ? existingCellEdit.originalValue
        : originalValue,
      editedValue,
      isValid,
    };

    // Keep track of counts before change
    let prevValidCount = 0;
    let prevInvalidCount = 0;
    if (existingCellEdit) {
      if (existingCellEdit.isValid) {
        prevValidCount = 1;
      } else {
        prevInvalidCount = 1;
      }
    }

    let nextValidCount = 0;
    let nextInvalidCount = 0;

    const isRevertedToOriginal =
      isValid && cellEdit.originalValue === editedValue;
    if (isRevertedToOriginal) {
      cellEdits.delete(column);
      if (cellEdits.size === 0) {
        this.#rowEdits.delete(key);
      }
    } else {
      cellEdits.set(column, cellEdit);
      if (isValid) {
        nextValidCount = 1;
      } else {
        nextInvalidCount = 1;
      }
    }

    // Incremental counter adjustment
    const editCountDiff = nextValidCount - prevValidCount;
    const invalidCountDiff = nextInvalidCount - prevInvalidCount;

    if (editCountDiff !== 0 || invalidCountDiff !== 0) {
      this.#setEditCounts(
        this.#editCount + editCountDiff,
        this.#invalidCount + invalidCountDiff,
      );
    }

    if (wasEdited !== this.isCellEdited(key, column)) {
      this.emit("cellEditChanged", key, column);
    }
    return cellEdit;
  }

  #setCellCommitRevision(key: string, columnName: string) {
    const revision = ++this.#commitRevision;
    const rowRevisions =
      this.#cellCommitRevisions.get(key) ?? new Map<string, number>();
    rowRevisions.set(columnName, revision);
    this.#cellCommitRevisions.set(key, rowRevisions);
    return revision;
  }

  #isLatestCellCommit(key: string, columnName: string, revision: number) {
    return this.#cellCommitRevisions.get(key)?.get(columnName) === revision;
  }

  #setCommittedValue(key: string, columnName: string, value: EditValue) {
    const rowValues =
      this.#committedValues.get(key) ?? new Map<string, EditValue>();
    rowValues.set(columnName, value);
    this.#committedValues.set(key, rowValues);
  }

  /** The value last committed to the cell, by an edit or an undo. */
  getCommittedValue(key: string, columnName: string) {
    return this.#committedValues.get(key)?.get(columnName);
  }

  /** True when there is a change undoLastChange can revert. */
  get canUndo() {
    return this.#changes.length > 0;
  }

  #setChanges(changes: CellChange[][]) {
    const couldUndo = this.canUndo;
    this.#changes = changes;
    if (couldUndo || this.canUndo) {
      this.emit("historyChanged", this.canUndo);
    }
  }

  /**
   * Commits the edits of several cells as one change, undone together by
   * undoLastChange. Edits are made in order; one that fails is reported, the
   * others are still made. Resolves to the first error, if any.
   */
  async commitChange(
    edits: readonly CellChange[],
    { extendLastChange = false }: CommitChangeOptions = {},
  ): Promise<RpcResult> {
    const committed: CellChange[] = [];
    let error: RpcResult | undefined;
    for (const edit of edits) {
      const response = await this.commit(
        edit.key,
        edit.column,
        edit.previous,
        edit.value,
        true,
        { recordChange: false },
      );
      if (isRpcError(response)) {
        error ??= response;
      } else {
        committed.push(edit);
      }
    }
    if (committed.length > 0) {
      const lastChange = this.#changes.at(-1);
      this.#setChanges(
        extendLastChange && lastChange
          ? this.#changes.slice(0, -1).concat([lastChange.concat(committed)])
          : this.#changes.concat([committed]),
      );
    }
    return error ?? { data: undefined, type: "SUCCESS_RESULT" };
  }

  /**
   * Reverts the latest change: each of its cells is set back to the value it
   * had before, latest edit first.
   */
  async undoLastChange(): Promise<RpcResult> {
    const change = this.#changes.at(-1);
    if (change === undefined || !this.inEditMode) {
      return { data: undefined, type: "SUCCESS_RESULT" };
    }
    this.#setChanges(this.#changes.slice(0, -1));
    let error: RpcResult | undefined;
    for (const { key, column, previous, value } of [...change].reverse()) {
      const response = await this.commit(key, column, value, previous, true, {
        recordChange: false,
      });
      if (isRpcError(response)) {
        error ??= response;
      }
    }
    return error ?? { data: undefined, type: "SUCCESS_RESULT" };
  }

  async cancel(
    key: string,
    columnName: string,
    restoredValue: EditValue,
  ): Promise<RpcResult> {
    const cellEdits = this.#rowEdits.get(key)?.cellEdits;
    const cellEdit = cellEdits?.get(columnName);
    if (this.inEditMode && cellEdits && cellEdit && !cellEdit.isValid) {
      // Only an invalid edit can be outstanding, a valid one would already
      // reflect the restored value. Invalid values are never sent to server.
      this.#storeCellEdit(
        key,
        cellEdits,
        columnName,
        cellEdit.originalValue,
        restoredValue,
        true,
      );
    }
    return { data: undefined, type: "SUCCESS_RESULT" };
  }

  async commit(
    key: string,
    columnName: string,
    originalValue: EditSessionValue,
    typedValue: EditSessionValue,
    isValid: boolean,
    {
      dataSourceValue,
      recordChange = true,
      syncToDataSource = true,
    }: EditCommitOptions = {},
  ): Promise<RpcResult> {
    if (
      this.#lifecycle.status !== "active" &&
      !(
        this.#lifecycle.status === "error" &&
        this.#lifecycle.operation === "end"
      )
    ) {
      throw new Error("No edit session in progress");
    }
    const revision = this.#setCellCommitRevision(key, columnName);
    const rowEditDetails = this.#getOrCreateRowEdits(key);
    const { cellEdits } = rowEditDetails;

    if (isValid) {
      const cellEdit = this.#storeCellEdit(
        key,
        cellEdits,
        columnName,
        originalValue,
        typedValue,
        isValid,
      );

      if (syncToDataSource && this.dataSource?.editCell) {
        const valueForDataSource = dataSourceValue ?? typedValue;
        if (
          typeof valueForDataSource === "object" &&
          valueForDataSource !== null
        ) {
          throw new Error(
            "Custom edit values require a scalar dataSourceValue.",
          );
        }
        const response = await this.dataSource.editCell(
          key,
          columnName,
          valueForDataSource as EditValue,
        );
        if (!this.inEditMode) {
          // Edit session ended in the meantime; exit gracefully.
          return { data: undefined, type: "SUCCESS_RESULT" };
        }
        if (!this.#isLatestCellCommit(key, columnName, revision)) {
          throw new SupersededEditError(
            `Edit response superseded for ${key}:${columnName}`,
          );
        }
        const currentCellEdits = this.#getOrCreateRowEdits(key).cellEdits;
        if (isRpcError(response)) {
          this.#storeCellEdit(
            key,
            currentCellEdits,
            columnName,
            cellEdit.originalValue,
            typedValue,
            false,
          );
        } else {
          this.#setCommittedValue(
            key,
            columnName,
            valueForDataSource as EditValue,
          );
          if (currentCellEdits.size === 0) {
            this.#rowEdits.delete(key);
          }
          if (recordChange && !isEditObject(originalValue)) {
            this.#setChanges(
              this.#changes.concat([
                [
                  {
                    key,
                    column: columnName,
                    previous: originalValue,
                    value: valueForDataSource as EditValue,
                  },
                ],
              ]),
            );
          }
        }

        return response;
      }
      if (cellEdits.size === 0) {
        this.#rowEdits.delete(key);
      }
      return { data: undefined, type: "SUCCESS_RESULT" };
    } else {
      this.#storeCellEdit(
        key,
        cellEdits,
        columnName,
        originalValue,
        typedValue,
        isValid,
      );
      return { data: undefined, type: "SUCCESS_RESULT" };
    }
  }
}
