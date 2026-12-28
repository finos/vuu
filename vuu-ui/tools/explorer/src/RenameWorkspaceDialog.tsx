import {
  Button,
  Dialog,
  DialogActions,
  DialogCloseButton,
  DialogContent,
  DialogHeader,
  FormField,
  FormFieldHelperText,
  FormFieldLabel,
  Input,
} from "@salt-ds/core";
import { useWorkspace } from "@vuu-ui/core/workspace";
import { type FormEvent, useState } from "react";

export interface RenameWorkspaceDialogProps {
  id: string;
  name: string;
  onClose: () => void;
}

/** Renames a workspace, and its tab if open. */
export const RenameWorkspaceDialog = ({
  id,
  name: initialName,
  onClose,
}: RenameWorkspaceDialogProps) => {
  const { renameNamedWorkspace } = useWorkspace();
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string>();

  const handleSubmit = async (evt: FormEvent) => {
    evt.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      return;
    }
    try {
      if (trimmedName !== initialName) {
        await renameNamedWorkspace(id, trimmedName);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <Dialog onOpenChange={(isOpen) => !isOpen && onClose()} open>
      <form onSubmit={handleSubmit}>
        <DialogHeader header="Rename workspace" />
        <DialogContent>
          <FormField
            necessity="required"
            validationStatus={error ? "error" : undefined}
          >
            <FormFieldLabel>Name</FormFieldLabel>
            <Input
              inputProps={{ name: "name" }}
              onChange={(evt) =>
                setName((evt.target as HTMLInputElement).value)
              }
              value={name}
            />
            {error ? <FormFieldHelperText>{error}</FormFieldHelperText> : null}
          </FormField>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} type="button">
            Cancel
          </Button>
          <Button
            appearance="solid"
            disabled={!name.trim()}
            sentiment="accented"
            type="submit"
          >
            Save
          </Button>
        </DialogActions>
        <DialogCloseButton onClick={onClose} />
      </form>
    </Dialog>
  );
};
