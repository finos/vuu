import { Button, type ButtonProps, SidePanelCloseButton } from "@salt-ds/core";
import {
  EditButtons,
  EditFormButtons,
  EditModeToggle,
  type EditModeToggleProps,
  useCanUndo,
  useEditFormContext,
} from "@vuu-ui/vuu-data-editing";
import { forwardRef } from "react";
import { useTableEditorContext } from "./TableEditorContext";

export interface TableEditorButtonsProps {
  hideCancel?: boolean;
  /** @default "Save", or "Create" for a new row */
  saveLabel?: string;
}

/**
 * Save and Cancel (and, for inline editing with `allowDelete`, Delete) buttons
 * for the enclosing `EditableTableContainer`. Disabled outside edit mode.
 * Within a form, they are the form's buttons: render them within the `children`
 * of `TableEditorForm` (which then omits its own buttons), or within
 * `TableEditorCreateForm` with `showButtons={false}`. Renders nothing for
 * inline direct editing, which has nothing to save.
 */
export const TableEditorButtons = ({
  hideCancel,
  saveLabel,
}: TableEditorButtonsProps) => {
  const {
    allowDelete,
    confirmCancel,
    confirmSave,
    editStrategy,
    editableTable,
    onError,
  } = useTableEditorContext("TableEditorButtons");
  const form = useEditFormContext();

  if (form || editStrategy === "form") {
    return form ? (
      <EditFormButtons
        confirmCancel={confirmCancel}
        hideCancel={hideCancel}
        saveLabel={saveLabel}
      />
    ) : null;
  } else if (editableTable) {
    const {
      canCancel,
      canSave,
      editSession,
      hasSelection,
      onCancel,
      onDelete,
      onSave,
    } = editableTable;
    return (
      <EditButtons
        canCancel={canCancel}
        canSave={canSave}
        confirmCancel={confirmCancel}
        confirmSave={confirmSave}
        editSession={editSession}
        hasSelection={allowDelete ? hasSelection : undefined}
        onCancel={hideCancel ? undefined : onCancel}
        onDelete={allowDelete ? onDelete : undefined}
        onError={onError}
        onSave={onSave}
        saveLabel={saveLabel}
      />
    );
  }
  return null;
};

export type TableEditorModeToggleProps = EditModeToggleProps;

/**
 * View/Edit toggle for the enclosing `EditableTableContainer`: an
 * `EditModeToggle`. Switching to View discards changes, asking `confirmCancel`
 * first. It is disabled while a row is being created and, when editing in a
 * form, until a row is selected.
 */
export const TableEditorModeToggle = EditModeToggle;

export type TableEditorEditButtonProps = Omit<ButtonProps, "onClick">;

/**
 * Form editing: makes the selected row's form editable. Disabled while
 * editing and when no row is selected.
 */
export const TableEditorEditButton = forwardRef<
  HTMLButtonElement,
  TableEditorEditButtonProps
>(function TableEditorEditButton(
  { children = "Edit", disabled, ...props },
  ref,
) {
  const { isEditing, selectedRow, startEdit } = useTableEditorContext(
    "TableEditorEditButton",
  );
  return (
    <Button
      {...props}
      disabled={disabled || isEditing || selectedRow === undefined}
      onClick={startEdit}
      ref={ref}
    >
      {children}
    </Button>
  );
});

export type TableEditorNewButtonProps = Omit<ButtonProps, "onClick">;

/**
 * Starts a new row, shown in `TableEditorCreateForm`, with
 * `editStrategy="form"` or `createStrategy="form"`. Disabled while a new row
 * can't be started: while editing in a form, or while already creating.
 */
export const TableEditorNewButton = forwardRef<
  HTMLButtonElement,
  TableEditorNewButtonProps
>(function TableEditorNewButton({ children = "New", disabled, ...props }, ref) {
  const { canCreate, startCreate } = useTableEditorContext(
    "TableEditorNewButton",
  );
  return (
    <Button
      {...props}
      disabled={disabled || !canCreate}
      onClick={startCreate}
      ref={ref}
    >
      {children}
    </Button>
  );
});

export type TableEditorImportButtonProps = Omit<ButtonProps, "onClick">;

/**
 * Opens the import dialog of the enclosing `EditableTableContainer`, which
 * must have `csvImport` set. Disabled while editing.
 */
export const TableEditorImportButton = forwardRef<
  HTMLButtonElement,
  TableEditorImportButtonProps
>(function TableEditorImportButton(
  { children = "Import", disabled, ...props },
  ref,
) {
  const { importItems, isEditing } = useTableEditorContext(
    "TableEditorImportButton",
  );
  return (
    <Button
      {...props}
      disabled={disabled || isEditing || importItems === undefined}
      onClick={importItems}
      ref={ref}
    >
      {children}
    </Button>
  );
});

export type TableEditorTemplateButtonProps = Omit<ButtonProps, "onClick">;

/**
 * Downloads the CSV template of the enclosing `EditableTableContainer`,
 * which must have `csvTemplate` set. Disabled while the template is being
 * prepared.
 */
export const TableEditorTemplateButton = forwardRef<
  HTMLButtonElement,
  TableEditorTemplateButtonProps
>(function TableEditorTemplateButton(
  { children = "Download template", disabled, ...props },
  ref,
) {
  const { downloadTemplate, isDownloadingTemplate } = useTableEditorContext(
    "TableEditorTemplateButton",
  );
  return (
    <Button
      {...props}
      disabled={
        disabled || isDownloadingTemplate || downloadTemplate === undefined
      }
      onClick={downloadTemplate}
      ref={ref}
    >
      {children}
    </Button>
  );
});

/**
 * A Salt `SidePanelCloseButton` that is only rendered while the side panel
 * can be closed, i.e. not while editing.
 */
export const TableEditorPanelCloseButton = forwardRef<
  HTMLButtonElement,
  ButtonProps
>(function TableEditorPanelCloseButton(props, ref) {
  const { canClosePanel } = useTableEditorContext(
    "TableEditorPanelCloseButton",
  );
  return canClosePanel ? <SidePanelCloseButton {...props} ref={ref} /> : null;
});

export type TableEditorUndoButtonProps = Omit<ButtonProps, "onClick">;

/**
 * Inline session editing: undoes the latest change, whether one cell or
 * several edited together. Ctrl+Z (Cmd+Z on a Mac) in the table does the
 * same. Disabled when there is nothing to undo.
 */
export const TableEditorUndoButton = forwardRef<
  HTMLButtonElement,
  TableEditorUndoButtonProps
>(function TableEditorUndoButton(
  { children = "Undo", disabled, ...props },
  ref,
) {
  const { editSession } = useTableEditorContext("TableEditorUndoButton");
  const canUndo = useCanUndo(editSession);
  return (
    <Button
      {...props}
      disabled={disabled || !canUndo}
      onClick={() => editSession?.undoLastChange()}
      ref={ref}
    >
      {children}
    </Button>
  );
});
