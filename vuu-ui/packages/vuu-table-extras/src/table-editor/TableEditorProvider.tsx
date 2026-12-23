import { SidePanelProvider } from "@salt-ds/core";
import {
  type ConfirmSubmitHandler,
  DataEditingProvider,
  DirectEditSession,
  type EditableTableHookProps,
  type EditFormValues,
  getDataRowValues,
  runExclusive,
  saveEditSession,
  useDataEditingEditor,
  useDataEditingMode,
  useEditableTable,
} from "@vuu-ui/vuu-data-editing";
import type { DataSource, DataValueDescriptor } from "@vuu-ui/vuu-data-types";
import type { DataRow } from "@vuu-ui/vuu-table-types";
import { type ReactNode, useCallback, useMemo, useRef, useState } from "react";
import {
  type ConfirmDiscardOptions,
  useConfirmDiscardPrompt,
} from "../editable-table/useConfirmDiscard";
import type { ConfirmSubmitOptions } from "../editable-table/ConfirmSubmitPrompt";
import { useConfirmSubmit } from "../editable-table/useConfirmSubmit";
import {
  TableEditorContext,
  type TableEditorContextValue,
  type TableEditorCreateStrategy,
  type TableEditorEditModel,
  type TableEditorEditStrategy,
  type TableEditorFormHandle,
  type TableEditorMode,
  type TableEditorPanelVisibility,
} from "./TableEditorContext";
import {
  type TableEditorCsvProps,
  useTableEditorCsv,
} from "./useTableEditorCsv";

export interface TableEditorProviderProps
  extends
    Pick<
      EditableTableHookProps,
      "deleteMode" | "editSessionApi" | "onError" | "rowDefaults"
    >,
    TableEditorCsvProps {
  /**
   * Inline session editing: show a checkbox column, and a Delete button in
   * `TableEditorButtons`, so selected rows can be deleted.
   */
  allowDelete?: boolean;
  children: ReactNode;
  /**
   * Asked before unsaved changes are discarded, instead of the
   * `confirmDiscard` Prompt.
   */
  confirmCancel?: () => boolean | Promise<boolean>;
  /**
   * Before unsaved changes are discarded, ask the user to confirm, in a
   * Prompt. Pass options to change its text or icon, false to discard
   * without asking. @default true
   */
  confirmDiscard?: boolean | ConfirmDiscardOptions;
  /**
   * Inline session editing: on Save, ask the user to confirm, in a Prompt
   * that shows the changed rows. Pass options to change its text or the
   * columns of its table, or a function to ask in some other way.
   */
  confirmSubmit?: boolean | ConfirmSubmitOptions | ConfirmSubmitHandler;
  /** Inline session editing: rows copied into the edit session. @default "All" */
  copyOption?: EditableTableHookProps["copyOption"];
  /**
   * How rows are added. Always `form` with `editStrategy="form"`.
   * @default "inline"
   */
  createStrategy?: TableEditorCreateStrategy;
  dataSource: DataSource;
  /** @default "session" */
  editModel?: TableEditorEditModel;
  /** @default "inline" */
  editStrategy?: TableEditorEditStrategy;
  /** Called once changes have been discarded. */
  onCancelled?: () => void;
  /** Called once changes (or a new row) have been saved. */
  onSaved?: () => void;
  /** Form editing: when the side panel is open. @default "on-select" */
  panelVisibility?: TableEditorPanelVisibility;
}

const COMPONENT_NAME = "EditableTableContainer";

/** State shared by every variant: the table's columns and the mounted form. */
const useFormState = () => {
  const [columns, setColumns] = useState<
    readonly DataValueDescriptor[] | undefined
  >();
  const formHandleRef = useRef<TableEditorFormHandle | undefined>(undefined);
  return { columns, formHandleRef, setColumns };
};

/** Discards the mounted form, asking `confirmCancel` first if it is dirty. */
const cancelForm = async (
  form: TableEditorFormHandle | undefined,
  confirmCancel: TableEditorProviderProps["confirmCancel"],
  onNoForm: () => void,
) => {
  if (form === undefined) {
    onNoForm();
  } else if (!confirmCancel || !form.isDirty || (await confirmCancel())) {
    await form.cancel();
  }
};

/**
 * Inline editing with `createStrategy="form"`: new rows are added in a form,
 * in a side panel that is open only while creating.
 */
const useInlineCreate = ({
  createStrategy,
  mode,
  modeAfterCreate,
  setMode,
}: {
  createStrategy: TableEditorCreateStrategy;
  mode: TableEditorMode;
  /** Defaults to the mode before the new row was started. */
  modeAfterCreate?: TableEditorMode;
  setMode: (mode: TableEditorMode) => void;
}) => {
  const [createKey, setCreateKey] = useState(0);
  const modeBeforeCreateRef = useRef<TableEditorMode>("view");
  const hasCreateForm = createStrategy === "form";
  const canCreate = hasCreateForm && mode !== "create";

  // read through a ref, so startCreate is stable across mode changes
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const startCreate = useCallback(() => {
    const currentMode = modeRef.current;
    if (hasCreateForm && currentMode !== "create") {
      modeBeforeCreateRef.current = currentMode;
      setCreateKey((key) => key + 1);
      setMode("create");
    }
  }, [hasCreateForm, setMode]);

  const endCreate = useCallback(() => {
    setMode(modeAfterCreate ?? modeBeforeCreateRef.current);
  }, [modeAfterCreate, setMode]);

  return {
    canCreate,
    createKey,
    endCreate,
    panelOpen: hasCreateForm && mode === "create",
    startCreate,
  };
};

const NO_FORM_SESSION_PROPS = undefined;
const noop = () => undefined;
const noSave = async () => undefined;

/** The context value, less the CSV state added by `Providers`. */
type EditorValue = Omit<
  TableEditorContextValue,
  "downloadTemplate" | "importItems" | "isDownloadingTemplate"
>;

type ProvidersProps = TableEditorCsvProps &
  Pick<TableEditorProviderProps, "rowDefaults"> & {
    children: ReactNode;
    value: EditorValue;
  };

const Providers = ({
  children,
  csvImport,
  csvTemplate,
  rowDefaults,
  value: editorValue,
}: ProvidersProps) => {
  const { dataSource, editSession, isEditing } = editorValue;
  const { downloadTemplate, importDialog, importItems, isDownloadingTemplate } =
    useTableEditorCsv({
      csvImport,
      csvTemplate,
      dataSource,
      editSession: isEditing ? editSession : undefined,
      rowDefaults,
    });
  const value = useMemo<TableEditorContextValue>(
    () => ({
      ...editorValue,
      downloadTemplate,
      importItems,
      isDownloadingTemplate,
    }),
    [downloadTemplate, editorValue, importItems, isDownloadingTemplate],
  );
  return (
    <TableEditorContext.Provider value={value}>
      <SidePanelProvider
        onOpenChange={value.setPanelOpen}
        open={value.panelOpen}
      >
        {children}
      </SidePanelProvider>
      {importDialog}
    </TableEditorContext.Provider>
  );
};

const InlineSessionProvider = ({
  allowDelete = false,
  children,
  csvImport,
  csvTemplate,
  confirmCancel,
  confirmSubmit,
  copyOption,
  createStrategy = "inline",
  dataSource,
  deleteMode = allowDelete ? "soft" : undefined,
  editSessionApi,
  onCancelled,
  onError,
  onSaved,
  rowDefaults,
}: Omit<TableEditorProviderProps, "editModel" | "editStrategy">) => {
  const { mode, setMode } = useDataEditingMode(COMPONENT_NAME);
  // the session stays active while a new row is added to it
  const isEditing = mode !== "view";
  const { columns, formHandleRef, setColumns } = useFormState();

  const handleCancelled = useCallback(() => {
    setMode("view");
    onCancelled?.();
  }, [onCancelled, setMode]);

  const handleSaved = useCallback(() => {
    setMode("view");
    onSaved?.();
  }, [onSaved, setMode]);

  const editableTable = useEditableTable({
    copyOption,
    dataSource,
    deleteMode,
    editSessionApi,
    isEditMode: isEditing,
    onCancel: handleCancelled,
    onError,
    onSave: handleSaved,
    rowDefaults,
  });
  const { editSession, onCancel: cancelEdit, onSave: saveEdit } = editableTable;
  const customConfirm =
    typeof confirmSubmit === "function" ? confirmSubmit : undefined;
  const { confirmSave: promptConfirm, prompt: confirmSubmitPrompt } =
    useConfirmSubmit(
      typeof confirmSubmit === "function" ? undefined : confirmSubmit,
      editableTable,
    );
  const confirmSave = customConfirm ?? promptConfirm;

  const save = useCallback(
    () =>
      saveEditSession({ confirmSave, editSession, onError, onSave: saveEdit }),
    [confirmSave, editSession, onError, saveEdit],
  );

  // the new row joins the session, which is then saved or cancelled as a whole
  const { canCreate, createKey, endCreate, panelOpen, startCreate } =
    useInlineCreate({ createStrategy, mode, modeAfterCreate: "edit", setMode });

  const cancel = useCallback(async () => {
    if (mode === "create") {
      await cancelForm(formHandleRef.current, confirmCancel, endCreate);
    } else if (
      isEditing &&
      (await runExclusive(
        editSession,
        () =>
          !confirmCancel ||
          editSession.editState === "clean" ||
          confirmCancel(),
      ))
    ) {
      cancelEdit();
    }
  }, [
    cancelEdit,
    confirmCancel,
    editSession,
    endCreate,
    formHandleRef,
    isEditing,
    mode,
  ]);

  const startEdit = useCallback(() => setMode("edit"), [setMode]);

  useDataEditingEditor(COMPONENT_NAME, {
    canChangeMode: mode !== "create",
    cancel,
    editSession,
    startEdit,
  });

  const value = useMemo<EditorValue>(
    () => ({
      allowDelete,
      canClosePanel: false,
      canCreate,
      cancel,
      columns,
      confirmCancel,
      confirmSave,
      createKey,
      createStrategy,
      dataSource,
      editModel: "session",
      editSession,
      editStrategy: "inline",
      editableTable,
      formHandleRef,
      formSessionProps: NO_FORM_SESSION_PROPS,
      isEditing,
      mode,
      onCreateDone: endCreate,
      onEditCancelled: noop,
      onEditSaved: noop,
      onError,
      onSelect: noop,
      panelOpen,
      save,
      setColumns,
      setPanelOpen: noop,
      startCreate,
      startEdit,
    }),
    [
      allowDelete,
      canCreate,
      cancel,
      columns,
      confirmCancel,
      confirmSave,
      createKey,
      createStrategy,
      dataSource,
      editSession,
      editableTable,
      endCreate,
      formHandleRef,
      isEditing,
      mode,
      onError,
      panelOpen,
      save,
      setColumns,
      startCreate,
      startEdit,
    ],
  );

  return (
    <Providers
      csvImport={csvImport}
      csvTemplate={csvTemplate}
      rowDefaults={rowDefaults}
      value={value}
    >
      <DataEditingProvider editSession={editSession}>
        {children}
        {confirmSubmitPrompt}
      </DataEditingProvider>
    </Providers>
  );
};

const InlineDirectProvider = ({
  children,
  csvImport,
  csvTemplate,
  confirmCancel,
  createStrategy = "inline",
  dataSource,
  deleteMode,
  editSessionApi,
  onCancelled,
  onError,
  onSaved,
  rowDefaults,
}: Omit<
  TableEditorProviderProps,
  "allowDelete" | "copyOption" | "editModel" | "editStrategy"
>) => {
  const { mode, setMode } = useDataEditingMode(COMPONENT_NAME);
  const isEditing = mode !== "view";
  const { columns, formHandleRef, setColumns } = useFormState();

  const editSession = useMemo(
    () => new DirectEditSession({ dataSource }),
    [dataSource],
  );

  const { canCreate, createKey, endCreate, panelOpen, startCreate } =
    useInlineCreate({ createStrategy, mode, setMode });

  const onCreateDone = useCallback(
    (saved = false) => {
      endCreate();
      if (saved) {
        onSaved?.();
      } else {
        onCancelled?.();
      }
    },
    [endCreate, onCancelled, onSaved],
  );

  // edits are committed as they are made, so there is nothing to discard
  const cancel = useCallback(async () => {
    if (mode === "create") {
      await cancelForm(formHandleRef.current, confirmCancel, onCreateDone);
    } else {
      setMode("view");
    }
  }, [confirmCancel, formHandleRef, mode, onCreateDone, setMode]);
  const startEdit = useCallback(() => setMode("edit"), [setMode]);

  useDataEditingEditor(COMPONENT_NAME, {
    canChangeMode: mode !== "create",
    cancel,
    editSession,
    startEdit,
  });

  const value = useMemo<EditorValue>(
    () => ({
      allowDelete: false,
      canClosePanel: false,
      canCreate,
      cancel,
      columns,
      confirmCancel,
      createKey,
      createStrategy,
      dataSource,
      editModel: "direct",
      editStrategy: "inline",
      formHandleRef,
      formSessionProps: { deleteMode, editSessionApi, onError, rowDefaults },
      isEditing,
      mode,
      onCreateDone,
      onEditCancelled: noop,
      onEditSaved: noop,
      onSelect: noop,
      panelOpen,
      save: noSave,
      setColumns,
      setPanelOpen: noop,
      startCreate,
      startEdit,
    }),
    [
      canCreate,
      cancel,
      columns,
      confirmCancel,
      createKey,
      createStrategy,
      dataSource,
      deleteMode,
      editSessionApi,
      formHandleRef,
      isEditing,
      mode,
      onCreateDone,
      onError,
      panelOpen,
      rowDefaults,
      setColumns,
      startCreate,
      startEdit,
    ],
  );

  return (
    <Providers
      csvImport={csvImport}
      csvTemplate={csvTemplate}
      rowDefaults={rowDefaults}
      value={value}
    >
      <DataEditingProvider editSession={editSession}>
        {children}
      </DataEditingProvider>
    </Providers>
  );
};

/** A plain snapshot of a row that, unlike a table DataRow, can be updated. */
const toRowSnapshot = (values: EditFormValues): DataRow => {
  const snapshot = { ...values };
  return {
    ...snapshot,
    hasColumn: (name: string) => name in snapshot,
  } as unknown as DataRow;
};

const FormProvider = ({
  children,
  csvImport,
  csvTemplate,
  confirmCancel,
  dataSource,
  deleteMode,
  editModel = "session",
  editSessionApi,
  onCancelled,
  onError,
  onSaved,
  panelVisibility = "on-select",
  rowDefaults,
}: Omit<
  TableEditorProviderProps,
  "allowDelete" | "copyOption" | "createStrategy" | "editStrategy"
>) => {
  const { mode, setMode } = useDataEditingMode(COMPONENT_NAME);
  const [selectedRow, setSelectedRow] = useState<DataRow | undefined>();
  const [createKey, setCreateKey] = useState(0);
  const [panelOpenState, setPanelOpenState] = useState(false);
  const panelOpenBeforeCreateRef = useRef(false);
  const { columns, formHandleRef, setColumns } = useFormState();

  const isEditing = mode !== "view";
  const alwaysVisible = panelVisibility === "always";
  const canClosePanel = !alwaysVisible && !isEditing;
  const panelOpen = alwaysVisible || isEditing || panelOpenState;

  const setPanelOpen = useCallback(
    (open: boolean) => {
      // the panel stays open while a form is being edited
      if (open || canClosePanel) {
        setPanelOpenState(open);
      }
    },
    [canClosePanel],
  );

  const onSelect = useCallback((dataRow: DataRow | null) => {
    setSelectedRow(
      dataRow ? toRowSnapshot(getDataRowValues(dataRow)) : undefined,
    );
    setPanelOpenState(dataRow !== null);
  }, []);

  const startEdit = useCallback(() => {
    if (selectedRow) {
      setPanelOpenState(true);
      setMode("edit");
    }
  }, [selectedRow, setMode]);

  // read through a ref, so startCreate is stable across mode changes
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const startCreate = useCallback(() => {
    if (modeRef.current === "view") {
      setCreateKey((key) => key + 1);
      panelOpenBeforeCreateRef.current = panelOpenState;
      setMode("create");
    }
  }, [panelOpenState, setMode]);

  const onCreateDone = useCallback(
    (saved = false) => {
      // restore the panel to how it was before the new row was started
      setPanelOpenState(panelOpenBeforeCreateRef.current);
      setMode("view");
      if (saved) {
        onSaved?.();
      } else {
        onCancelled?.();
      }
    },
    [onCancelled, onSaved, setMode],
  );

  const onEditCancelled = useCallback(() => {
    setMode("view");
    onCancelled?.();
  }, [onCancelled, setMode]);

  const onEditSaved = useCallback(
    (values?: EditFormValues) => {
      if (values) {
        setSelectedRow(toRowSnapshot(values));
      }
      setMode("view");
      onSaved?.();
    },
    [onSaved, setMode],
  );

  const cancel = useCallback(async () => {
    if (isEditing) {
      await cancelForm(formHandleRef.current, confirmCancel, () =>
        mode === "create" ? onCreateDone() : onEditCancelled(),
      );
    }
  }, [
    confirmCancel,
    formHandleRef,
    isEditing,
    mode,
    onCreateDone,
    onEditCancelled,
  ]);

  // the form edits the selected row, through its own edit session
  useDataEditingEditor(COMPONENT_NAME, {
    canChangeMode: mode !== "create" && selectedRow !== undefined,
    cancel,
    startEdit,
  });

  const value = useMemo<EditorValue>(
    () => ({
      allowDelete: false,
      canClosePanel,
      canCreate: !isEditing,
      cancel,
      columns,
      confirmCancel,
      createKey,
      createStrategy: "form",
      dataSource,
      editModel,
      editStrategy: "form",
      formHandleRef,
      formSessionProps: { deleteMode, editSessionApi, onError, rowDefaults },
      isEditing,
      mode,
      onCreateDone,
      onEditCancelled,
      onEditSaved,
      onSelect,
      panelOpen,
      save: noSave,
      selectedRow,
      setColumns,
      setPanelOpen,
      startCreate,
      startEdit,
    }),
    [
      canClosePanel,
      cancel,
      columns,
      confirmCancel,
      createKey,
      dataSource,
      deleteMode,
      editModel,
      editSessionApi,
      formHandleRef,
      isEditing,
      mode,
      onCreateDone,
      onEditCancelled,
      onEditSaved,
      onError,
      onSelect,
      panelOpen,
      rowDefaults,
      selectedRow,
      setColumns,
      setPanelOpen,
      startCreate,
      startEdit,
    ],
  );

  return (
    <Providers
      csvImport={csvImport}
      csvTemplate={csvTemplate}
      rowDefaults={rowDefaults}
      value={value}
    >
      {children}
    </Providers>
  );
};

/**
 * Internal: the provider behind `EditableTableContainer`. Owns the editing
 * state shared by the `TableEditor` components: the edit session and, with a
 * side panel, the selected row and the panel. The mode (view, edit or create)
 * is owned by the enclosing `DataEditingModeProvider`, with which this
 * registers how the table enters and leaves edit mode. Lay out `EditableTable`,
 * `TableEditorForm`, `TableEditorButtons` etc anywhere inside it; read its
 * state with `useTableEditor`.
 *
 * - `editStrategy="inline"`: cells are edited in `EditableTable`. With
 *   `editModel="session"` edits are staged in a session table and applied
 *   on Save; with `editModel="direct"` each edit is sent straight to
 *   `dataSource`. With `createStrategy="form"`, new rows are added in
 *   `TableEditorCreateForm`.
 * - `editStrategy="form"`: selecting a row in `EditableTable` shows it in
 *   `TableEditorForm`. Row selection is locked, and the panel cannot be
 *   closed, while the form is being edited.
 *
 * A Salt `SidePanelProvider` is provided, so a `SidePanel` placed inside
 * opens and closes with the form.
 */
export const TableEditorProvider = ({
  confirmCancel: confirmCancelProp,
  confirmDiscard,
  confirmSubmit,
  createStrategy,
  editModel = "session",
  editStrategy = "inline",
  ...props
}: TableEditorProviderProps) => {
  const { confirmCancel: confirmDiscardCancel, prompt } =
    useConfirmDiscardPrompt(confirmCancelProp ? false : confirmDiscard);
  const confirmCancel = confirmCancelProp ?? confirmDiscardCancel;
  return (
    <>
      {editStrategy === "form" ? (
        <FormProvider
          {...props}
          confirmCancel={confirmCancel}
          editModel={editModel}
        />
      ) : editModel === "direct" ? (
        <InlineDirectProvider
          {...props}
          confirmCancel={confirmCancel}
          createStrategy={createStrategy}
        />
      ) : (
        <InlineSessionProvider
          {...props}
          confirmCancel={confirmCancel}
          confirmSubmit={confirmSubmit}
          createStrategy={createStrategy}
        />
      )}
      {prompt}
    </>
  );
};
