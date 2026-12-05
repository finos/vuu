import { type EditErrorHandler, reportEditError } from "./edit-errors";
import type { EditSession } from "./EditSession";

/** What a submit confirmation is told about the save it guards. */
export interface ConfirmSubmitContext {
  /** The session being saved: changedRowKeys, getRowAction, getEditedValues, … */
  editSession: EditSession;
  /** True when the save will be forced (the session is stale). */
  force: boolean;
}

/**
 * Asked before an edit session is saved. Resolve true to save, false to
 * keep editing. A rejection counts as false and is reported to onError.
 */
export type ConfirmSubmitHandler = (
  context: ConfirmSubmitContext,
) => boolean | Promise<boolean>;

/**
 * Keyed by session data source, which is new each time editing begins, so a
 * confirmation that never settles only affects the session it was asked for.
 */
const inFlight = new WeakSet<object>();

/**
 * Runs `action`, unless another is still in flight for the same edit
 * session, in which case it resolves undefined. Every Save and Cancel of a
 * session goes through this, so only one confirmation is open at a time.
 */
export const runExclusive = async <T>(
  editSession: EditSession | undefined,
  action: () => T | Promise<T>,
): Promise<T | undefined> => {
  const key = editSession?.sessionDataSource ?? editSession;
  if (key === undefined) {
    return action();
  }
  if (inFlight.has(key)) {
    return undefined;
  }
  inFlight.add(key);
  try {
    return await action();
  } finally {
    inFlight.delete(key);
  }
};

export interface SaveEditSessionOptions {
  confirmSave?: ConfirmSubmitHandler;
  editSession: EditSession | undefined;
  /** Told when `confirmSave` fails. Defaults to console.error. */
  onError?: EditErrorHandler;
  /** Performs the save, and reports its own errors. */
  onSave: (force: boolean) => unknown;
}

/**
 * Saves an edit session, asking `confirmSave` first. Used by `EditButtons`
 * and by `useTableEditor().save`. Does nothing when there is nothing to
 * save, or while another Save or Cancel of the session is in flight.
 */
export const saveEditSession = async ({
  confirmSave,
  editSession,
  onError,
  onSave,
}: SaveEditSessionOptions): Promise<void> => {
  if (!editSession?.canSave) {
    return;
  }
  await runExclusive(editSession, async () => {
    const force = editSession.editState === "stale";
    if (confirmSave) {
      const { sessionDataSource } = editSession;
      try {
        if (!(await confirmSave({ editSession, force }))) {
          return;
        }
      } catch (error) {
        reportEditError("saveEditSession", onError, error, "save");
        return;
      }
      // the session may have ended, or become invalid, while asking
      if (
        !editSession.canSave ||
        editSession.sessionDataSource !== sessionDataSource
      ) {
        return;
      }
    }
    await onSave(force);
  });
};
