import {
  DEFAULT_READ_ONLY_COLUMNS,
  type EditSession,
  type RowDefaultDataItemValues,
} from "@vuu-ui/vuu-data-editing";
import { Dialog, DialogContent, DialogHeader } from "@salt-ds/core";
import { useData } from "@vuu-ui/core";
import type { DataSource } from "@vuu-ui/vuu-data-types";
import { type ReactNode, useCallback, useState } from "react";
import {
  exportCsvTemplate,
  type ExportCsvTemplateOptions,
} from "../csv-export/export-utils";
import {
  CsvUpload,
  type CsvUploadPreviewResult,
  type CsvUploadProps,
} from "../csv-upload/CsvUpload";
import { DataUploadPreview } from "../csv-upload/data-upload-preview/DataUploadPreview";
import { addImportToEditSession } from "./addImportToEditSession";
import { readSessionRows } from "./readSessionRows";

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
> & {
  /**
   * Show the rows of the file in a table, in a dialog, before they are
   * imported. The table replaces the import dialog as soon as the file has
   * been checked without errors. Users can edit or delete rows there, then
   * Import to import them or Cancel to import nothing. @default false
   */
  preview?: boolean;
};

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

/** The checked import shown in the preview dialog. */
type PreviewState = ImportTarget & {
  preview: CsvUploadPreviewResult;
};

const NO_OPTIONS = {};
const NOT_IMPORTED = new Set<string>([
  ...DEFAULT_READ_ONLY_COLUMNS,
  "vuuAction",
  "vuuRowNum",
]);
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
  const { VuuDataSource } = useData();
  const { preview: withPreview = false, ...importOptions } =
    optionsOf(csvImport) ?? {};
  const hasImport = csvImport !== undefined && csvImport !== false;
  const templateOptions = optionsOf(csvTemplate);
  const serverGeneratedKey = importOptions?.serverGeneratedKey;
  const [importTarget, setImportTarget] = useState<ImportTarget>();
  const [previewState, setPreviewState] = useState<PreviewState>();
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
  const handlePreview = useCallback<NonNullable<CsvUploadProps["onPreview"]>>(
    async (preview) => {
      if (withPreview) {
        setPreviewState({ editSession: targetSession, preview });
      } else if (targetSession) {
        await addImportToEditSession(preview, targetSession, importRowDefaults);
        onImported?.({ tableData: preview.tableData });
      }
    },
    [importRowDefaults, onImported, targetSession, withPreview],
  );

  const closePreview = useCallback(() => setPreviewState(undefined), []);

  /** Imports the rows as they are in the preview, edits included. */
  const submitPreview = useCallback(
    async (force: boolean) => {
      if (previewState === undefined) {
        return;
      }
      const { editSession: target, preview } = previewState;
      if (target) {
        const { columns: sessionColumns, table } = preview.dataSource;
        const key = serverGeneratedKey ? dataSource.tableSchema?.key : undefined;
        // the target table's columns, so edits to any column are kept
        const columns = (dataSource.tableSchema?.columns ?? [])
          .map(({ name }) => name)
          .filter(
            (name) =>
              name !== key &&
              !NOT_IMPORTED.has(name) &&
              sessionColumns.includes(name),
          );
        if (table === undefined) {
          throw Error("the import has no session table");
        }
        const rows = await readSessionRows(
          new VuuDataSource({
            columns: sessionColumns.includes("vuuAction")
              ? columns.concat("vuuAction")
              : columns,
            table,
          }),
          columns,
        );
        await addImportToEditSession(
          { ...preview, tableData: { columns, rows } },
          target,
          importRowDefaults,
        );
        onImported?.({ tableData: { columns, rows } });
      } else {
        await preview.editSession.end(true, force);
        onImported?.({ tableData: preview.tableData });
      }
    },
    [
      VuuDataSource,
      dataSource,
      importRowDefaults,
      onImported,
      previewState,
      serverGeneratedKey,
    ],
  );

  const previewSchema = importOptions.importSchema ?? dataSource.tableSchema;
  const importDialog = previewState && previewSchema ? (
    <Dialog open size="large">
      <DialogHeader header={importOptions.dialogTitle ?? "Import CSV"} />
      <DialogContent>
        <DataUploadPreview
          data-testid="import-preview"
          editSession={previewState.preview.editSession}
          onClose={closePreview}
          onSave={submitPreview}
          saveLabel="Import"
          tableSchema={previewSchema}
        />
      </DialogContent>
    </Dialog>
  ) : hasImport && importTarget ? (
    <CsvUpload
      rowDefaults={rowDefaults}
      {...importOptions}
      autoImport={withPreview}
      dataSource={dataSource}
      importMode={withPreview || targetSession ? "preview" : "direct"}
      onCancel={closeImport}
      onClose={closeImport}
      onPreview={handlePreview}
      open
    />
  ) : null;

  return {
    downloadTemplate: templateOptions ? downloadTemplate : undefined,
    importDialog,
    importItems: hasImport ? importItems : undefined,
    isDownloadingTemplate,
  };
};
