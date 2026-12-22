import type { RowDefaultDataItemValues } from "@vuu-ui/vuu-data-editing";
import type { DataSource } from "@vuu-ui/vuu-data-types";
import { type ReactNode, useCallback, useState } from "react";
import {
  exportCsvTemplate,
  type ExportCsvTemplateOptions,
} from "../csv-export/export-utils";
import { CsvUpload, type CsvUploadProps } from "../csv-upload/CsvUpload";

/**
 * How a CSV file is read, checked and added to the table, by `importItems`.
 * The options of `CsvUpload`.
 */
export type TableEditorImportOptions = Pick<
  CsvUploadProps,
  | "customHeaders"
  | "dialogTitle"
  | "hasHeaderRow"
  | "headerMapping"
  | "importSchema"
  | "importTable"
  | "maxRows"
  | "onError"
  | "onImported"
  | "parseOptions"
  | "rowDefaults"
  | "serverGeneratedKey"
  | "validators"
>;

/** The template downloaded by `downloadTemplate`. The options of `exportCsvTemplate`. */
export type TableEditorTemplateOptions = ExportCsvTemplateOptions;

export interface TableEditorCsvProps {
  /**
   * Lets users add rows from a CSV file: `importItems` opens a dialog in
   * which they choose a file, see any errors, and import its rows. Pass
   * `true`, or options.
   */
  csvImport?: boolean | TableEditorImportOptions;
  /**
   * Lets users download a CSV template, a header row with the columns an
   * import expects: `downloadTemplate` downloads it. Pass `true`, or options.
   * It leaves out the table's key when `csvImport` has `serverGeneratedKey`.
   */
  csvTemplate?: boolean | TableEditorTemplateOptions;
}

export interface TableEditorCsvState {
  /**
   * Downloads the CSV template, when `csvTemplate` is set. Undefined
   * otherwise.
   */
  downloadTemplate?: () => Promise<void>;
  /**
   * Opens the import dialog, when `csvImport` is set and the table is not
   * being edited. Undefined when `csvImport` is not set.
   */
  importItems?: () => void;
  /** True while the template is being prepared. */
  isDownloadingTemplate: boolean;
}

const NO_OPTIONS = {};
const optionsOf = <T extends object>(config: boolean | T | undefined) =>
  config === true ? (NO_OPTIONS as T) : config || undefined;

/**
 * The CSV template download and import of an `EditableTableContainer`. The
 * import dialog must be rendered.
 */
export const useTableEditorCsv = ({
  csvImport,
  csvTemplate,
  dataSource,
  isEditing,
  rowDefaults,
}: TableEditorCsvProps & {
  dataSource: DataSource;
  isEditing: boolean;
  rowDefaults?: RowDefaultDataItemValues;
}): TableEditorCsvState & { importDialog: ReactNode } => {
  const importOptions = optionsOf(csvImport);
  const templateOptions = optionsOf(csvTemplate);
  const serverGeneratedKey = importOptions?.serverGeneratedKey;
  const [importOpen, setImportOpen] = useState(false);
  const [isDownloadingTemplate, setDownloadingTemplate] = useState(false);

  const downloadTemplate = useCallback(async () => {
    setDownloadingTemplate(true);
    try {
      const key = serverGeneratedKey ? dataSource.tableSchema?.key : undefined;
      await exportCsvTemplate(
        dataSource,
        key === undefined
          ? templateOptions
          : {
              ...templateOptions,
              excludeColumns: [...(templateOptions?.excludeColumns ?? []), key],
            },
      );
    } catch (error) {
      // rejected only when there is no onError
      console.error("[EditableTableContainer] template download failed", error);
    } finally {
      setDownloadingTemplate(false);
    }
  }, [dataSource, serverGeneratedKey, templateOptions]);

  const importItems = useCallback(() => {
    // imported rows are saved to the table, not to an edit session
    if (!isEditing) {
      setImportOpen(true);
    }
  }, [isEditing]);

  const closeImport = useCallback(() => setImportOpen(false), []);

  const importDialog =
    importOptions && importOpen ? (
      <CsvUpload
        rowDefaults={rowDefaults}
        {...importOptions}
        dataSource={dataSource}
        onCancel={closeImport}
        onClose={closeImport}
        open
      />
    ) : null;

  return {
    downloadTemplate: templateOptions ? downloadTemplate : undefined,
    importDialog,
    importItems: importOptions ? importItems : undefined,
    isDownloadingTemplate,
  };
};
