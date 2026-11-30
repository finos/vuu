import type { useEditableTable } from "@vuu-ui/vuu-data-editing";
import { useCallback } from "react";
import { usePromptRequest } from "./ConfirmPrompt";
import {
  type ConfirmSubmitOptions,
  ConfirmSubmitPrompt,
} from "./ConfirmSubmitPrompt";

type EditableTableState = ReturnType<typeof useEditableTable>;

/**
 * Asks the user to confirm saving the changes of an edit session, in a
 * `ConfirmSubmitPrompt`. Returns `confirmSave`, for `EditButtons`, and the
 * Prompt, to render within the `EditableTableContainer`'s context.
 */
export const useConfirmSubmit = (
  options: boolean | ConfirmSubmitOptions | undefined,
  { editSchema, editSession, sessionDataSource }: EditableTableState,
) => {
  const { ask, request, settle } = usePromptRequest<undefined>();
  const canShowRows =
    editSchema?.key !== undefined && sessionDataSource?.table !== undefined;

  const confirmSave = useCallback(
    async () => !canShowRows || ask(undefined),
    [ask, canShowRows],
  );

  const prompt =
    options && request ? (
      <ConfirmSubmitPrompt
        {...(typeof options === "object" ? options : undefined)}
        editSession={editSession}
        onSettle={settle}
      />
    ) : null;

  return { confirmSave: options ? confirmSave : undefined, prompt };
};
