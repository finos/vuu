import type {
  EditSession,
  RowDefaultDataItemValues,
} from "@vuu-ui/vuu-data-editing";
import type { DataSource } from "@vuu-ui/vuu-data-types";
import { type ReactNode, useCallback, useState } from "react";
import {
  exportCsvTemplate,
  type ExportCsvTemplateOptions,
} from "../csv-export/export-utils";
import { CsvUpload, type CsvUploadProps } from "../csv-upload/CsvUpload";
import { addImportToEditSession } from "./addImportToEditSession";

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
   * Opens the import dialog, when `csvImport` is set. Undefined otherwise.
   * Imported rows are saved to the table or, while an edit session is open,
   * added to that session, to be saved or cancelled with its other edits.
   */
  importItems?: () => void;
  /** True while the template is being prepared. */
  isDownloadingTemplate: boolean;
}

/** Where the open import dialog puts the rows. */
type ImportTarget = {
  /** The open edit session. Undefined to save the rows to the table. */
  editSession?: EditSession;
};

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
  editSession,
  rowDefaults,
}: TableEditorCsvProps & {
  dataSource: DataSource;
  /** The open edit session, if there is one. */
  editSession?: EditSession;
  rowDefaults?: RowDefaultDataItemValues;
}): TableEditorCsvState & { importDialog: ReactNode } => {
  const importOptions = optionsOf(csvImport);
  const templateOptions = optionsOf(csvTemplate);
  const serverGeneratedKey = importOptions?.serverGeneratedKey;
  const [importTarget, setImportTarget] = useState<ImportTarget>();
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

  const importItems = useCallback(
    () => setImportTarget({ editSession }),
    [editSession],
  );

  const closeImport = useCallback(() => setImportTarget(undefined), []);

  const targetSession = importTarget?.editSession;
  const importRowDefaults = importOptions?.rowDefaults;
  const onImported = importOptions?.onImported;
  const addToEditSession = useCallback<
    NonNullable<CsvUploadProps["onPreview"]>
  >(
    async (preview) => {
      if (targetSession) {
        await addImportToEditSession(preview, targetSession, importRowDefaults);
        onImported?.({ tableData: preview.tableData });
      }
    },
    [importRowDefaults, onImported, targetSession],
  );

  const importDialog =
    importOptions && importTarget ? (
      <CsvUpload
        rowDefaults={rowDefaults}
        {...importOptions}
        dataSource={dataSource}
        importMode={targetSession ? "preview" : "direct"}
        onCancel={closeImport}
        onClose={closeImport}
        onPreview={addToEditSession}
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
