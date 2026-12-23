import type { RpcResult, VuuRowDataItemType } from "@vuu-ui/vuu-protocol-types";
import type { ColumnDescriptor } from "@vuu-ui/vuu-table-types";
import type { Table } from "../../Table";
import type { ServiceHandler } from "./VuuModule";
import { getRowAction } from "./session-row-actions";

export type EntityValues = Record<string, VuuRowDataItemType>;

export interface EditHandlerProps {
  /**
   * The entity table. Besides its key and the entered columns it has
   * `active`, `change`, `changed_by` and the Vuu default columns.
   */
  table: Table;
  /**
   * The columns the user enters, in display order. Error messages name a
   * column by its label, or its name if it has none. `change` and
   * `editChange` name it by its name, see {@link parseChangeDescription}.
   */
  columns: readonly ColumnDescriptor[];
  /** The entity's name, e.g. "limit": "New limit", "2 limits could not be saved". */
  entityName: string;
  /** The user who makes every change, written to changed_by. Default "". */
  user?: string;
  /**
   * Rules for a whole entity, checked on save. Returns the first error.
   * Default: every column marked `required` has a value.
   */
  validate?: (values: EntityValues) => string | undefined;
  /** Values a new entity derives from the entered ones, e.g. defaults. */
  newValues?: (values: EntityValues) => EntityValues;
}

/** A pending change to an Active entity, applied on the next business day. */
type PendingChange =
  { type: "amend"; values: EntityValues } | { type: "delete" };

/** A session row that saving will add, amend or delete. */
interface SessionChange {
  action: "addRow" | "editCell" | "deleteRow";
  current: EntityValues | undefined;
  key: string;
  values: EntityValues;
}

/** Why a session row can't be saved. */
interface RowError {
  error: string;
  key: string;
  /** Names the row in the error message. */
  rowName: string;
}

const SUCCESS: RpcResult = {
  type: "SUCCESS_RESULT",
  data: undefined,
};

/** The values that differ from the current values. */
const isBlank = (value: unknown) =>
  value === undefined || value === null || value === "";

/** The first required column without a value, as an error. */
const requiredValues =
  (columns: readonly ColumnDescriptor[]) => (values: EntityValues) => {
    const missing = columns.find(
      ({ name, required }) => required && isBlank(values[name]),
    );
    return missing === undefined
      ? undefined
      : `${columnLabel(missing)} is required`;
  };

const changedValues = (current: EntityValues, values: EntityValues) =>
  Object.fromEntries(
    Object.entries(values).filter(
      ([column, value]) => current[column] !== value,
    ),
  );

const columnLabel = ({ label, name }: ColumnDescriptor) => label ?? name;

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The changes to an entity table that take effect on the next business day:
 *
 * - saving a session never changes an Active entity. A new entity is not
 *   `active`. A change to, or deletion of, an Active entity is held and
 *   described in `change`; the entity stays `active`.
 * - at the start of the next business day, entities with a `change` take
 *   effect: new ones become `active`, held changes are applied and pending
 *   deletes are removed, see {@link activatePending}.
 *
 * An entity is Active when its `active` column is true, so the table can be
 * loaded with Active entities.
 *
 * A module creates one for each such table, gives its edit blueprint the
 * {@link endEditSession} service and its import blueprint the
 * {@link endImportSession} service, and calls {@link describeEdits} from
 * sessionTableChanged.
 */
export class EditHandler {
  #pendingChanges = new Map<string, PendingChange>();
  #columns: readonly ColumnDescriptor[];
  #columnNames: readonly string[];
  #entityName: string;
  #newValues: (values: EntityValues) => EntityValues;
  #table: Table;
  #user: string;
  #validate: (values: EntityValues) => string | undefined;

  constructor({
    columns,
    entityName,
    newValues = () => ({}),
    table,
    user = "",
    validate,
  }: EditHandlerProps) {
    this.#columns = columns;
    this.#columnNames = columns.map(({ name }) => name);
    this.#entityName = entityName;
    this.#newValues = newValues;
    this.#table = table;
    this.#user = user;
    this.#validate = validate ?? requiredValues(columns);
  }

  get #keyColumn() {
    return this.#table.schema.key;
  }

  get #newChange() {
    return `New ${this.#entityName}`;
  }

  /** An endEditSession service that saves an edit session when asked to. */
  endEditSession(
    getSessionTable: (viewPortId: string) => Table,
  ): ServiceHandler {
    return this.#endSession(getSessionTable, (table) => this.save(table));
  }

  /**
   * An endEditSession service that saves an import session when asked to,
   * see {@link saveImport}.
   */
  endImportSession(
    getSessionTable: (viewPortId: string) => Table,
  ): ServiceHandler {
    return this.#endSession(getSessionTable, (table) => this.saveImport(table));
  }

  #endSession(
    getSessionTable: (viewPortId: string) => Table,
    save: (sessionTable: Table) => RpcResult,
  ): ServiceHandler {
    return async (rpcRequest) => {
      if ((rpcRequest.params as { save?: boolean }).save !== true) {
        return SUCCESS;
      }
      const { viewPortId } = rpcRequest.context as { viewPortId: string };
      return save(getSessionTable(viewPortId));
    };
  }

  /**
   * Saves the changes in a session table, as pending changes. Nothing is
   * saved unless every row is valid. A row that is not has its vuuMsg set,
   * and is named in the error by its key.
   */
  save(sessionTable: Table): RpcResult {
    const changes: SessionChange[] = [];
    const errors: RowError[] = [];
    for (const { key, values } of this.#sessionRows(sessionTable)) {
      const action = getRowAction(sessionTable, key);
      if (action === undefined) {
        continue;
      }
      const current = this.#rowValues(key);
      const error =
        action === "deleteRow"
          ? undefined
          : this.#validate({ ...current, ...values });
      if (error !== undefined) {
        errors.push({ error, key, rowName: key });
      }
      changes.push({ action, current, key, values });
    }

    if (errors.length > 0) {
      return this.#rejectRows(sessionTable, errors);
    }

    for (const { action, current, key, values } of changes) {
      if (action === "deleteRow") {
        this.#delete(key);
      } else if (current === undefined) {
        this.#insert(key, values);
      } else {
        this.#amend(key, current, values);
      }
    }
    return SUCCESS;
  }

  /**
   * Saves an import session table: every row is a new entity. Nothing is
   * saved unless every row is valid. A row that already has a vuuMsg is not.
   * Rows are named in the error by their line in the file.
   */
  saveImport(sessionTable: Table): RpcResult {
    const { map } = sessionTable;
    const rows = this.#sessionRows(sessionTable);
    const errors = rows.flatMap<RowError>(({ key, row, values }) => {
      const message = row[map.vuuMsg];
      const error = isBlank(message) ? this.#validate(values) : String(message);
      // vuuRowNum numbers the data rows of a CSV from 1, after the header
      const rowName = `line ${Number(row[map.vuuRowNum]) + 1}`;
      return error === undefined ? [] : [{ error, key, rowName }];
    });

    if (errors.length > 0) {
      return this.#rejectRows(sessionTable, errors);
    }

    for (const { key, values } of rows) {
      this.#insert(key, values);
    }
    return SUCCESS;
  }

  /** Each row of a session table, with its key and its entered values. */
  #sessionRows({ data, map }: Table) {
    const columns = this.#columnNames.filter((name) => name in map);
    return data.map((row) => ({
      key: String(row[map[this.#keyColumn]]),
      row,
      values: Object.fromEntries(
        columns.map((name) => [name, row[map[name]] as VuuRowDataItemType]),
      ) as EntityValues,
    }));
  }

  /** Sets the vuuMsg of each invalid row, and describes them in one error. */
  #rejectRows(sessionTable: Table, errors: RowError[]): RpcResult {
    for (const { error, key } of errors) {
      sessionTable.update(key, "vuuMsg", error);
    }
    const count =
      errors.length === 1
        ? `1 ${this.#entityName}`
        : `${errors.length} ${this.#entityName}s`;
    return {
      type: "ERROR_RESULT",
      errorMessage: `${count} could not be saved. ${errors
        .map(({ error, rowName }) => `${rowName}: ${error}`)
        .join(", ")}`,
    };
  }

  /** Sets editChange on each row to describe its edits in this session. */
  describeEdits(sessionTable: Table) {
    const { map } = sessionTable;
    if (map.editChange === undefined) return;
    const keyColumn = this.#keyColumn;
    const columns = this.#columnNames.filter((name) => name in map);
    for (const row of sessionTable.data) {
      const key = String(row[map[keyColumn]]);
      const values: EntityValues = {};
      for (const name of columns) {
        values[name] = row[map[name]] as VuuRowDataItemType;
      }
      const editChange = this.#describeEdit(
        key,
        getRowAction(sessionTable, key) ?? "",
        values,
      );
      if (row[map.editChange] !== editChange) {
        sessionTable.update(key, "editChange", editChange);
      }
    }
  }

  /**
   * Simulates the start of the next business day: entities with a change
   * take effect. New ones become active, held changes are applied and
   * pending deletes remove their entity.
   */
  activatePending() {
    const { map } = this.#table;
    const pendingKeys = this.#table.data
      .filter((row) => row[map.change] !== "")
      .map((row) => String(row[map[this.#keyColumn]]));
    for (const key of pendingKeys) {
      const pending = this.#pendingChanges.get(key);
      this.#pendingChanges.delete(key);
      if (pending?.type === "delete") {
        this.#table.delete(key);
      } else {
        this.#update(key, {
          ...(pending?.type === "amend" ? pending.values : {}),
          active: true,
          change: "",
        });
      }
    }
  }

  /** An Active entity's changes are held until the next business day. */
  #isActive(key: string) {
    const row = this.#table.findByKey(key);
    return row?.[this.#table.map.active] === true;
  }

  #rowValues(key: string) {
    const { map } = this.#table;
    const row = this.#table.findByKey(key);
    if (row === undefined) return undefined;
    const values: EntityValues = {};
    for (const { name } of this.#table.schema.columns) {
      values[name] = row[map[name]] as VuuRowDataItemType;
    }
    return values;
  }

  #update(key: string, values: EntityValues) {
    for (const [column, value] of Object.entries(values)) {
      this.#table.update(key, column, value);
    }
    this.#table.update(key, "vuuUpdatedTimestamp", Date.now());
  }

  #insert(key: string, values: EntityValues) {
    const now = Date.now();
    const row: EntityValues = {
      ...values,
      ...this.#newValues(values),
      [this.#keyColumn]: key,
      active: false,
      change: this.#newChange,
      changed_by: this.#user,
      vuuCreatedTimestamp: now,
      vuuMsg: "",
      vuuUpdatedTimestamp: now,
    };
    this.#table.insert(
      this.#table.schema.columns.map(({ name }) => row[name] ?? ""),
    );
  }

  #amend(key: string, current: EntityValues, values: EntityValues) {
    if (this.#isActive(key)) {
      const amended = this.#amendedValues(key, current, values);
      if (Object.keys(amended).length === 0) {
        this.#pendingChanges.delete(key);
        this.#update(key, { change: "", changed_by: "" });
      } else {
        this.#pendingChanges.set(key, { type: "amend", values: amended });
        this.#update(key, {
          change: this.#describeChanges(amended),
          changed_by: this.#user,
        });
      }
    } else {
      // never Active, so the new entity itself is changed
      this.#update(key, {
        ...values,
        change: this.#newChange,
        changed_by: this.#user,
      });
    }
  }

  #delete(key: string) {
    if (this.#isActive(key)) {
      this.#pendingChanges.set(key, { type: "delete" });
      this.#update(key, { change: "Set to delete", changed_by: this.#user });
    } else {
      this.#table.delete(key);
    }
  }

  /**
   * The values of an Active entity once its held changes and the changes in
   * a session row are applied, where they differ from the Active values.
   */
  #amendedValues(key: string, current: EntityValues, values: EntityValues) {
    const held = this.#pendingChanges.get(key);
    return changedValues(current, {
      ...(held?.type === "amend" ? held.values : {}),
      ...changedValues(current, values),
    });
  }

  /**
   * Describes the edits made to a row in this session: "New <entity>",
   * "Set to delete", or each value changed from the Active value. A row not
   * edited in this session has none, even if a change is already held.
   */
  #describeEdit(key: string, action: VuuRowDataItemType, values: EntityValues) {
    const current = this.#rowValues(key);
    if (action === "addRow" || current === undefined) {
      return this.#newChange;
    } else if (action === "deleteRow") {
      return "Set to delete";
    } else if (action !== "editCell") {
      return "";
    } else if (!this.#isActive(key)) {
      return this.#newChange;
    }
    return this.#describeChanges(changedValues(current, values));
  }

  /**
   * e.g. "soft changed to 120, hard changed to 150", in column order. Columns
   * are named, not labelled: the UI shows its own labels.
   */
  #describeChanges(values: EntityValues) {
    return this.#columns
      .filter(({ name }) => name in values)
      .map(
        (column) =>
          `${column.name} changed to ${formatValue(
            column.serverDataType,
            values[column.name],
          )}`,
      )
      .join(", ");
  }
}

const formatValue = (
  serverDataType: string | undefined,
  value: VuuRowDataItemType,
) => {
  if (serverDataType === "epochtimestamp" && typeof value === "number") {
    const date = new Date(value);
    const month = pad(date.getMonth() + 1);
    return `${date.getFullYear()}-${month}-${pad(date.getDate())}`;
  }
  return String(value);
};

/** One column's change, from a change description. */
export interface ColumnChange {
  column: string;
  value: string;
}

const columnChangePattern = /^(\S+) changed to (.*)$/;

/**
 * Parses a `change` or `editChange` description, e.g. "soft changed to 120,
 * hard changed to 150", into the change to each column. A description that
 * isn't a list of column changes, e.g. "New limit", gives undefined.
 */
export const parseChangeDescription = (
  description: string,
): ColumnChange[] | undefined => {
  if (description === "") return undefined;
  const changes: ColumnChange[] = [];
  for (const part of description.split(", ")) {
    const match = columnChangePattern.exec(part);
    if (match === null) return undefined;
    changes.push({ column: match[1], value: match[2] });
  }
  return changes;
};
