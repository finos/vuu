import { Button } from "@salt-ds/core";
import type { EditErrorHandler } from "./edit-errors";
import type { EditSession } from "./EditSession";
import { useCallback } from "react";
import {
  type ConfirmSubmitHandler,
  runExclusive,
  saveEditSession,
} from "./saveEditSession";
import { useEditSessionState } from "./useEditSessionState";

export interface EditButtonProps {
  /**
   * Enables the Cancel button. Defaults to `editSession.canCancel`, so only
   * provide this to override the session-derived value.
   */
  canCancel?: boolean;
  /**
   * An extra condition for enabling Save. Save is only enabled when this is
   * not false and `editSession.canSave` is true.
   */
  canSave?: boolean;
  editSession?: EditSession;
  hasSelection?: boolean;
  onCancel?: () => void;
  onDelete?: () => void;
  /** Called when `confirmSave` fails. Defaults to console.error. */
  onError?: EditErrorHandler;
  onSave: (force?: boolean) => void;
  saveLabel?: string;
  /** Return false (or resolve false) to abort the save. */
  confirmSave?: ConfirmSubmitHandler;
  /**
   * Called before cancelling a session with unsaved changes. Return false
   * (or resolve false) to keep editing. See `useConfirmDiscard`.
   */
  confirmCancel?: () => boolean | Promise<boolean>;
}

/**
 * Delete, Save and Cancel buttons for an edit session. Save switches to
 * "Save (force)" when the last save was rejected as stale.
 */
export const EditButtons = ({
  canCancel,
  canSave: _canSave,
  confirmCancel,
  confirmSave,
  editSession,
  hasSelection = false,
  onCancel,
  onDelete,
  onError,
  onSave,
  saveLabel = "Save",
}: EditButtonProps) => {
  const {
    canCancel: sessionCanCancel,
    canSave: sessionCanSave,
    editState,
    isDirty,
  } = useEditSessionState(editSession);
  const canSave = canSaveProp !== false && sessionCanSave;
  const canCancel = canCancelProp ?? sessionCanCancel;

  const handleSave = useCallback(
    () => saveEditSession({ confirmSave, editSession, onError, onSave }),
    [confirmSave, editSession, onError, onSave],
  );

  const handleCancel = useCallback(async () => {
    const confirmed = await runExclusive(
      editSession,
      () => !confirmCancel || !isDirty || confirmCancel(),
    );
    if (confirmed) {
      onCancel?.();
    }
  }, [confirmCancel, editSession, isDirty, onCancel]);

  return (
    <>
      {onDelete && (
        <Button
          disabled={!hasSelection}
          onClick={onDelete}
          sentiment="negative"
        >
          Delete
        </Button>
      )}
      <Button
        disabled={!editSession?.canSave}
        onClick={handleSave}
        sentiment="accented"
      >
        {editState === "stale" ? `${saveLabel} (force)` : saveLabel}
      </Button>
      {onCancel && (
        <Button
          disabled={!canCancel}
          onClick={handleCancel}
        >
          Cancel
        </Button>
      )}
    </>
  );
};
