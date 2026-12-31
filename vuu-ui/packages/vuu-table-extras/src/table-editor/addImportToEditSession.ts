import type {
  EditSession,
  RowDefaultDataItemValues,
} from "@vuu-ui/vuu-data-editing";
import { isRpcError } from "@vuu-ui/vuu-utils";
import type { CsvUploadPreviewResult } from "../csv-upload/CsvUpload";
import { CSV_FIRST_DATA_ROW_NUMBER } from "../csv-upload/parse/csv-constants";

const addRow = async (
  editSession: EditSession,
  rowData: RowDefaultDataItemValues,
) => {
  try {
    const response = await editSession.addRow(rowData);
    return isRpcError(response)
      ? { errorMessage: response.errorMessage }
      : { key: (response.data as { key?: string } | undefined)?.key };
  } catch (error) {
    return {
      errorMessage: error instanceof Error ? error.message : String(error),
    };
  }
};

/**
 * Adds the rows of a checked import to an open edit session, then discards
 * the import's own session. Adds every row or none: if one is refused, those
 * already added are undone, and the error names its line in the file.
 */
export const addImportToEditSession = async (
  {
    dataSource: importDataSource,
    editSession: importSession,
    tableData: { columns, rows },
  }: CsvUploadPreviewResult,
  editSession: EditSession,
  rowDefaults?: RowDefaultDataItemValues,
) => {
  if (!editSession.inEditMode) {
    throw Error("the edit session has ended");
  }

  const addedKeys: string[] = [];
  for (const [index, row] of rows.entries()) {
    // a blank cell is left out, so that a default applies
    const values = Object.fromEntries(
      columns
        .map((column, i) => [column, row[i]] as const)
        .filter(([, value]) => value !== "" && value != null),
    );
    const { errorMessage, key } = await addRow(editSession, {
      ...rowDefaults,
      ...values,
    });
    if (errorMessage !== undefined) {
      for (const addedKey of addedKeys.reverse()) {
        await editSession.undoRowChange(addedKey, "addRow");
      }
      throw Error(`Row ${index + CSV_FIRST_DATA_ROW_NUMBER}: ${errorMessage}`);
    }
    if (key !== undefined && key !== null) {
      addedKeys.push(String(key));
    }
  }

  try {
    await importSession.end(false);
    importDataSource.unsubscribe?.();
  } catch (error) {
    // the rows are in the edit session, so the import has succeeded
    console.error("[EditableTableContainer] import session not ended", error);
  }
};
