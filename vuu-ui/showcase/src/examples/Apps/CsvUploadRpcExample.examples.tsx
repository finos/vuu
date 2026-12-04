import {
  getSchema,
  LocalDataSourceProvider,
  simulModule,
} from "@vuu-ui/vuu-data-test";
import {
  CsvUpload,
  DataSourceStats,
  getSessionDataSource,
  TableFooter,
  TableFooterTray,
  useDataUploadPreview,
  type CsvUploadErrorResult,
  type CsvUploadPhase,
  type CsvUploadPreviewResult,
  type CsvUploadSessionEndResult,
  type CsvUploadSessionTable,
} from "@vuu-ui/vuu-table-extras";
import {
  DataEditingProvider,
  EDIT_ACTION_ROW_CLASS_NAME_GENERATOR,
  EditButtons,
  UNDO_CELL_RENDERER,
  type EditSession,
} from "@vuu-ui/vuu-data-editing";
import type { DataSource } from "@vuu-ui/vuu-data-types";
import { Table, type TableProps } from "@vuu-ui/vuu-table";
import type {
  ColumnDescriptor,
  DataRow,
  TableConfig,
} from "@vuu-ui/vuu-table-types";
import { Range, toColumnName } from "@vuu-ui/vuu-utils";
import { Button } from "@salt-ds/core";
import { useCallback, useEffect, useMemo, useState } from "react";

const LOCAL_TABLE_NAME = "instruments";
const instrumentsSchema = getSchema(LOCAL_TABLE_NAME);
const instrumentsTableConfig: TableConfig = {
  columns: instrumentsSchema.columns,
  columnDefaultWidth: 120,
  rowSeparators: true,
  zebraStripes: true,
};

const CsvUploadRpcExampleContent = () => {
  const dataSource = useMemo(
    () => simulModule.createDataSource(LOCAL_TABLE_NAME),
    [],
  );

  const [errorMessage, setErrorMessage] = useState<string | undefined>();
  const [imported, setImported] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(true);

  const handleCancel = useCallback(() => {
    setDialogOpen(false);
  }, []);

  const handleReopen = useCallback(() => {
    setDialogOpen(true);
    setImported(false);
    setErrorMessage(undefined);
  }, []);

  const handleError = useCallback(
    (result: CsvUploadErrorResult | undefined) => {
      setErrorMessage(
        result?.errors.schemaError?.message ??
          result?.errors.validationError?.message ??
          result?.errors.importError?.message,
      );
    },
    [],
  );

  const handleImported = useCallback(() => {
    setImported(true);
  }, []);

  return (
    <div style={{ padding: 12, display: "grid", gap: 12 }}>
      <h3 style={{ margin: 0 }}>CSV Upload RPC Example</h3>
      {!dialogOpen ? (
        <Button onClick={handleReopen}>Open Upload Dialog</Button>
      ) : null}
      {imported ? (
        <div style={{ color: "#027a48", fontSize: 12, fontWeight: 600 }}>
          Import successful.
        </div>
      ) : null}
      <CsvUpload
        dataSource={dataSource}
        maxRows={25000}
        onCancel={handleCancel}
        onClose={handleCancel}
        onError={handleError}
        onImported={handleImported}
        open={dialogOpen}
      >
        {errorMessage ? (
          <div style={{ color: "#b42318", fontSize: 12, fontWeight: 600 }}>
            {errorMessage}
          </div>
        ) : null}
      </CsvUpload>
    </div>
  );
};

export const CsvUploadRpcExample = () => {
  return (
    <LocalDataSourceProvider>
      <CsvUploadRpcExampleContent />
    </LocalDataSourceProvider>
  );
};

const phaseLabelById: Record<CsvUploadPhase, string> = {
  idle: "Idle",
  processing: "Processing",
  "preview-ready": "Preview Ready",
  importing: "Importing",
  imported: "Imported",
  failed: "Failed",
};

const timestamp = () =>
  new Date().toLocaleTimeString([], {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

const CsvUploadRpcLifecycleExampleContent = () => {
  const dataSource = useMemo(
    () => simulModule.createDataSource(LOCAL_TABLE_NAME),
    [],
  );

  const [phase, setPhase] = useState<CsvUploadPhase>("idle");
  const [errorMessage, setErrorMessage] = useState<string | undefined>();
  const [sessionTable, setSessionTable] = useState<
    CsvUploadSessionTable | undefined
  >();
  const [recentTransitions, setRecentTransitions] = useState<string[]>([]);
  const [dialogOpen, setDialogOpen] = useState(true);

  const addTransition = useCallback((label: string) => {
    setRecentTransitions((prev) => {
      const next = [`${timestamp()} - ${label}`, ...prev];
      return next.slice(0, 5);
    });
  }, []);

  const handleProcessingStarted = useCallback(() => {
    setPhase("processing");
    addTransition(phaseLabelById["processing"]);
  }, [addTransition]);

  const handleImportSessionReady = useCallback(
    (dataSource: DataSource) => {
      setSessionTable(dataSource.table as CsvUploadSessionTable);
      setPhase("preview-ready");
      addTransition(phaseLabelById["preview-ready"]);
    },
    [addTransition],
  );

  const handleImportSessionEnded = useCallback(
    (result: CsvUploadSessionEndResult) => {
      setSessionTable(undefined);
      const nextPhase = result.reason === "saved" ? "imported" : "idle";
      setPhase(nextPhase);
      addTransition(phaseLabelById[nextPhase]);
    },
    [addTransition],
  );

  const handleError = useCallback(
    (result: CsvUploadErrorResult | undefined) => {
      if (result) {
        setErrorMessage(
          result.errors.schemaError?.message ??
            result.errors.validationError?.message ??
            result.errors.importError?.message,
        );
        setPhase("failed");
        addTransition(phaseLabelById["failed"]);
      } else {
        setErrorMessage(undefined);
      }
    },
    [addTransition],
  );

  const handleClose = useCallback(() => {
    setDialogOpen(false);
    setPhase("importing");
    addTransition(phaseLabelById["importing"]);
  }, [addTransition]);

  const handleCancel = useCallback(() => {
    setDialogOpen(false);
  }, []);

  const handleReopen = useCallback(() => {
    setDialogOpen(true);
    setPhase("idle");
    setErrorMessage(undefined);
    setRecentTransitions([]);
  }, []);

  const transitionColor =
    phase === "failed"
      ? "#b42318"
      : phase === "imported"
        ? "#027a48"
        : "#155eef";

  return (
    <div style={{ padding: 12, display: "grid", gap: 12 }}>
      <h3 style={{ margin: 0 }}>CSV Upload RPC Lifecycle</h3>
      {!dialogOpen ? (
        <Button onClick={handleReopen}>Open Upload Dialog</Button>
      ) : null}
      <div
        style={{
          display: "grid",
          gap: 8,
          border: "1px solid #d0d5dd",
          borderRadius: 6,
          padding: 10,
          fontSize: 12,
        }}
      >
        <div>
          Phase:{" "}
          <strong style={{ color: transitionColor }}>
            {phaseLabelById[phase] ?? phase}
          </strong>
        </div>
        {sessionTable ? (
          <div style={{ fontFamily: "monospace", opacity: 0.8 }}>
            Session Table: {sessionTable.module}/{sessionTable.table}
          </div>
        ) : null}
        {errorMessage ? (
          <div style={{ color: "#b42318" }}>{errorMessage}</div>
        ) : null}
        <div style={{ opacity: 0.8 }}>Recent transitions:</div>
        <div style={{ display: "grid", gap: 4, fontFamily: "monospace" }}>
          {recentTransitions.length > 0
            ? recentTransitions.map((entry) => <div key={entry}>{entry}</div>)
            : "No transitions yet"}
        </div>
      </div>

      <CsvUpload
        dataSource={dataSource}
        maxRows={25000}
        onCancel={handleCancel}
        onClose={handleClose}
        onProcessingStarted={handleProcessingStarted}
        onImportSessionReady={handleImportSessionReady}
        onImportSessionEnded={handleImportSessionEnded}
        onError={handleError}
        open={dialogOpen}
      />
    </div>
  );
};

export const CsvUploadRpcLifecycleExample = () => {
  return (
    <LocalDataSourceProvider>
      <CsvUploadRpcLifecycleExampleContent />
    </LocalDataSourceProvider>
  );
};

const previewUndoColumn: ColumnDescriptor = {
  name: "undo",
  source: "client",
  width: 80,
  type: {
    name: "string",
    renderer: {
      name: UNDO_CELL_RENDERER,
    },
  },
};

const previewRowClassNameGenerators = [EDIT_ACTION_ROW_CLASS_NAME_GENERATOR];

/**
 * Example of a consumer's custom table component derived from `<Table />`.
 */
const ConsumerInstrumentsTable = (props: TableProps) => (
  <Table renderBufferSize={10} {...props} />
);

/**
 * Custom preview component built with the `useDataUploadPreview` hook directly,
 * rendering `ConsumerInstrumentsTable` instead of `<DataUploadPreview />`.
 */
const CustomConsumerUploadPreview = ({
  editSession,
  onClose,
}: {
  editSession: EditSession;
  onClose: () => void;
}) => {
  const dataSource = useMemo(
    () => getSessionDataSource(editSession),
    [editSession],
  );

  const {
    canCancel,
    canSave,
    hasSelection,
    onCancel,
    onDelete,
    onSave,
    sessionError,
  } = useDataUploadPreview({ dataSource, editSession, onClose });

  const isRowSelectable = useCallback(
    (dataRow: DataRow) => dataRow.vuuAction !== "deleteRow",
    [],
  );

  const config = useMemo<TableConfig>(() => {
    const columns = instrumentsSchema.columns.map<ColumnDescriptor>((column) =>
      column.name === "vuuMsg"
        ? {
            ...column,
            editable: false,
            hidden: false,
            label: "Error",
            width: 300,
          }
        : {
            ...column,
            editable: true,
          },
    );
    if (!columns.some(({ name }) => name === "vuuMsg")) {
      columns.push({
        editable: false,
        label: "Error",
        name: "vuuMsg",
        serverDataType: "string",
        width: 300,
      });
    }

    return {
      columns: columns.concat(
        { hidden: true, name: "vuuAction" },
        previewUndoColumn,
      ),
      columnDefaultWidth: 150,
      rowClassNameGenerators: previewRowClassNameGenerators,
      rowSeparators: true,
      zebraStripes: true,
    };
  }, []);

  return (
    <div
      data-testid="custom-consumer-upload-preview"
      style={{
        flex: "1 1 auto",
        display: "flex",
        flexDirection: "column",
        height: "100%",
      }}
    >
      {sessionError ? <div role="alert">{sessionError}</div> : null}
      <div style={{ flex: "1 1 auto" }}>
        <DataEditingProvider editSession={editSession}>
          <ConsumerInstrumentsTable
            config={config}
            data-viewport={dataSource.viewport}
            dataSource={dataSource}
            isRowSelectable={isRowSelectable}
            selectionModel="checkbox"
          />
        </DataEditingProvider>
      </div>
      <TableFooter>
        <TableFooterTray position="center">
          <EditButtons
            canCancel={canCancel}
            canSave={canSave}
            editSession={editSession}
            hasSelection={hasSelection}
            onCancel={onCancel}
            onDelete={onDelete}
            onSave={onSave}
            saveLabel="Submit"
          />
        </TableFooterTray>
      </TableFooter>
    </div>
  );
};

const CsvUploadUseDataUploadPreviewHookExampleContent = () => {
  const dataSource = useMemo(
    () =>
      simulModule.createDataSource(LOCAL_TABLE_NAME, undefined, {
        columns: instrumentsSchema.columns.map(toColumnName),
        range: Range(0, 100),
        table: instrumentsSchema.table,
      }),
    [],
  );

  const [uploadOpen, setUploadOpen] = useState(true);
  const [previewEditSession, setPreviewEditSession] = useState<
    EditSession | undefined
  >();
  const [errorMessage, setErrorMessage] = useState<string | undefined>();

  useEffect(() => {
    const noop = () => undefined;
    dataSource.subscribe({ range: Range(0, 100) }, noop);
    return () => {
      dataSource.unsubscribe(noop);
    };
  }, [dataSource]);

  const handleOpenUpload = useCallback(() => {
    setErrorMessage(undefined);
    setPreviewEditSession(undefined);
    setUploadOpen(true);
  }, []);

  const handleCancelUpload = useCallback(() => {
    setUploadOpen(false);
  }, []);

  const handleError = useCallback(
    (result: CsvUploadErrorResult | undefined) => {
      setErrorMessage(
        result?.errors.schemaError?.message ??
          result?.errors.validationError?.message ??
          result?.errors.importError?.message,
      );
    },
    [],
  );

  const handlePreview = useCallback(
    ({ editSession }: CsvUploadPreviewResult) => {
      setUploadOpen(false);
      setPreviewEditSession(editSession);
    },
    [],
  );

  const handleClosePreview = useCallback(() => {
    setPreviewEditSession(undefined);
  }, []);

  return (
    <div
      style={{
        padding: 12,
        display: "flex",
        flexDirection: "column",
        gap: 12,
        height: 480,
        boxSizing: "border-box",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <h3 style={{ margin: 0 }}>
          {previewEditSession
            ? "Edit Imported Records (useDataUploadPreview + Consumer Table)"
            : "CSV Upload with useDataUploadPreview Hook"}
        </h3>
        {!uploadOpen && !previewEditSession ? (
          <Button onClick={handleOpenUpload}>Open Upload Dialog</Button>
        ) : null}
      </div>

      {uploadOpen ? (
        <CsvUpload
          dataSource={dataSource}
          importMode="preview"
          maxRows={25000}
          onCancel={handleCancelUpload}
          onError={handleError}
          onPreview={handlePreview}
          open={uploadOpen}
        >
          {errorMessage ? (
            <div style={{ color: "#b42318", fontSize: 12, fontWeight: 600 }}>
              {errorMessage}
            </div>
          ) : null}
        </CsvUpload>
      ) : null}

      <div style={{ flex: "1 1 auto", minHeight: 0, display: "flex" }}>
        {previewEditSession ? (
          <CustomConsumerUploadPreview
            editSession={previewEditSession}
            onClose={handleClosePreview}
          />
        ) : (
          <div
            style={{
              flex: "1 1 auto",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div style={{ flex: "1 1 auto" }}>
              <ConsumerInstrumentsTable
                config={instrumentsTableConfig}
                dataSource={dataSource}
              />
            </div>
            <TableFooter>
              <DataSourceStats dataSource={dataSource} />
            </TableFooter>
          </div>
        )}
      </div>
    </div>
  );
};

export const CsvUploadUseDataUploadPreviewHookExample = () => {
  return (
    <LocalDataSourceProvider>
      <CsvUploadUseDataUploadPreviewHookExampleContent />
    </LocalDataSourceProvider>
  );
};

