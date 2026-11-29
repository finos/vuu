import type { DataSource } from "@vuu-ui/vuu-data-types";
import type { RpcResult, VuuRowDataItemType } from "@vuu-ui/vuu-protocol-types";
import { EventEmitter, isRpcError } from "@vuu-ui/vuu-utils";
import type {
  CellChange,
  TableEditSession,
  TableEditSessionEvents,
} from "./TableEditSession";

/**
 * Checks a value before it is sent. Return an error message to reject it.
 */
export type DirectEditValidator = (
  key: string,
  columnName: string,
  value: VuuRowDataItemType,
) => string | undefined;

export type DirectEditSessionConstructorProps = {
  dataSource: DataSource;
  validate?: DirectEditValidator;
};

/**
 * A lightweight edit session for services that allow cells to be edited
 * directly on the source table. There is no begin/end lifecycle, no session
 * table and no local tracking of edits - each committed edit is sent
 * immediately via the dataSource editCell RPC.
 */
export class DirectEditSession
  extends EventEmitter<TableEditSessionEvents>
  implements TableEditSession
{
  #dataSource: DataSource;
  #validate?: DirectEditValidator;

  constructor({ dataSource, validate }: DirectEditSessionConstructorProps) {
    super();
    this.#dataSource = dataSource;
    this.#validate = validate;
  }

  get dataSource() {
    return this.#dataSource;
  }

  get inEditMode() {
    return false;
  }

  isCellEdited(_key: string, _columnName: string) {
    return false;
  }

  async cancel(
    _key: string,
    _columnName: string,
    _restoredValue: VuuRowDataItemType,
  ): Promise<RpcResult> {
    return { data: undefined, type: "SUCCESS_RESULT" };
  }

  async commitChange(edits: readonly CellChange[]): Promise<RpcResult> {
    let error: RpcResult | undefined;
    for (const { key, column, previous, value } of edits) {
      const response = await this.commit(key, column, previous, value, true);
      if (isRpcError(response)) {
        error ??= response;
      }
    }
    return error ?? { data: undefined, type: "SUCCESS_RESULT" };
  }

  async commit(
    key: string,
    columnName: string,
    _originalValue: VuuRowDataItemType,
    typedValue: string | number | boolean,
    isValid: boolean,
  ): Promise<RpcResult> {
    if (!isValid) {
      return { errorMessage: "Invalid value", type: "ERROR_RESULT" };
    }
    const errorMessage = this.#validate?.(key, columnName, typedValue);
    if (errorMessage) {
      return { errorMessage, type: "ERROR_RESULT" };
    }
    const editCell = this.#dataSource.editCell;
    if (editCell === undefined) {
      throw Error("[DirectEditSession] datasource does not support editCell");
    }
    const response = await editCell.call(
      this.#dataSource,
      key,
      columnName,
      typedValue,
    );
    if (response === undefined) {
      throw Error(
        "[DirectEditSession] datasource returned no response from editCell",
      );
    }
    return response;
  }
}
