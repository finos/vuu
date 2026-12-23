import { TableSchema } from "@vuu-ui/vuu-data-types";
import { VuuRowDataItemType } from "@vuu-ui/vuu-protocol-types";
import { ColumnMap, EventEmitter } from "@vuu-ui/vuu-utils";
import { UpdateGenerator } from "./rowUpdates";

export type TableEvents = {
  delete: (key: string) => void;
  insert: (row: Array<bigint | VuuRowDataItemType>) => void;
  update: (
    row: Array<bigint | VuuRowDataItemType>,
    columnName?: string,
    sessionId?: string,
  ) => void;
};

export class Table extends EventEmitter<TableEvents> {
  #data: Array<Array<VuuRowDataItemType | bigint>>;
  #dataMap: ColumnMap;
  #indexOfKey: number;
  #index = new Map<string, number>();
  #schema: TableSchema;

  constructor(
    schema: TableSchema,
    data: Array<Array<VuuRowDataItemType | bigint>>,
    dataMap: ColumnMap,
    updateGenerator?: UpdateGenerator,
  ) {
    super();
    this.#data = data;
    this.#dataMap = dataMap;
    this.#schema = schema;
    this.#indexOfKey = dataMap[schema.key];
    this.buildIndex();
    updateGenerator?.setTable(this);
    updateGenerator?.setRange({ from: 0, to: 100 });
  }

  private indexOfRow(key: string) {
    const index = this.#index.get(key);
    if (
      index !== undefined &&
      String(this.#data[index]?.[this.#indexOfKey]) === key
    ) {
      return index;
    }
    // The index is out of date if the data array was changed directly
    return this.#data.findIndex(
      (row) => String(row[this.#indexOfKey]) === key,
    );
  }

  private buildIndex() {
    for (let i = 0; i < this.#data.length; i++) {
      const key = String(this.#data[i][this.#indexOfKey]);
      this.#index.set(key, i);
    }
  }

  get data() {
    return this.#data;
  }

  get map() {
    return this.#dataMap;
  }

  get schema() {
    return this.#schema;
  }

  get name() {
    return this.#schema.table.table;
  }

  delete(key: string, emitEvent = true) {
    const index = this.#index.get(key) ?? -1;
    if (index !== -1) {
      this.#index.delete(key);
      this.#data.splice(index, 1);

      for (let i = index; i < this.#data.length; i++) {
        this.#index.set(String(this.#data[i][this.#indexOfKey]), i);
      }

      if (emitEvent) {
        this.emit("delete", key);
      }
    } else {
      throw Error(`[Table] delete key ${key} not found`);
    }
  }

  insert(row: Array<bigint | VuuRowDataItemType>, emitEvent = true) {
    const index = this.#data.length;
    const createdTime = Date.now();
    const { vuuCreatedTimestamp, vuuUpdatedTimestamp } = this.#dataMap;
    if (vuuUpdatedTimestamp !== undefined) {
      row[vuuUpdatedTimestamp] = createdTime;
    }
    if (vuuCreatedTimestamp !== undefined) {
      row[vuuCreatedTimestamp] = createdTime;
    }
    this.#data.push(row);
    const key = String(row[this.#indexOfKey]);
    this.#index.set(key, index);
    if (emitEvent) {
      this.emit("insert", row);
    }
  }

  findByKey(key: string) {
    const index = this.#index.get(key) ?? -1;
    return this.#data[index];
  }

  update(key: string, columnName: string, value: bigint | VuuRowDataItemType) {
    const rowIndex = this.indexOfRow(key);
    const colIndex = this.#dataMap[columnName];
    if (rowIndex !== -1) {
      const row = this.#data[rowIndex];
      const newRow = row.slice();
      newRow[colIndex] = value;

      const tsIndex = this.#dataMap.vuuUpdatedTimestamp;
      if (typeof tsIndex === "number") {
        const lastUpdated = Date.now();
        newRow[tsIndex] = lastUpdated;
      }

      this.#data[rowIndex] = newRow;
      this.emit("update", newRow, columnName);
    }
  }
  updateRow(row: Array<bigint | VuuRowDataItemType>) {
    const key = row[this.#indexOfKey];
    const rowIndex = this.indexOfRow(String(key));
    if (rowIndex !== -1) {
      const tsIndex = this.#dataMap.vuuUpdatedTimestamp;
      const lastUpdated = Date.now();
      row[tsIndex] = lastUpdated;
      this.#data[rowIndex] = row;
      this.emit("update", row);
    }
  }
}

export function buildDataColumnMapFromSchema(schema: Readonly<TableSchema>) {
  return Object.values(schema.columns).reduce<ColumnMap>(
    (map, col, index) => ({
      ...map,
      [col.name]: index,
    }),
    {},
  );
}

/**
 * Build a data ColumnMap for a table in the provided schema.
 * A data ColumnMap is a mapping from a raw data array to a map, keyed
 * by column name with no additional metadata.
 *
 * @param schemas
 * @param tableName
 * @returns
 */
export function buildDataColumnMap<TableName extends string = string>(
  schemas: Readonly<Record<TableName, Readonly<TableSchema>>>,
  tableName: TableName,
) {
  return buildDataColumnMapFromSchema(schemas[tableName]);
}
