import {
  Button,
  Dialog,
  DialogActions,
  DialogCloseButton,
  DialogContent,
  DialogHeader,
  Text,
} from "@salt-ds/core";
import { useWorkspace } from "@vuu-ui/core/workspace";
import { useState } from "react";

export interface DeleteWorkspaceDialogProps {
  id: string;
  name: string;
  onClose: () => void;
}

/** Confirms, then deletes a workspace and closes its tab. */
export const DeleteWorkspaceDialog = ({
  id,
  name,
  onClose,
}: DeleteWorkspaceDialogProps) => {
  const { deleteNamedWorkspace } = useWorkspace();
  const [error, setError] = useState<string>();

  const handleDelete = async () => {
    try {
      await deleteNamedWorkspace(id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <Dialog
      onOpenChange={(isOpen) => !isOpen && onClose()}
      open
      status={error ? "error" : "warning"}
    >
      <DialogHeader header="Delete workspace" />
      <DialogContent>
        <Text>
          {error ??
            `Delete "${name}"? Its tab is closed. This can't be undone.`}
        </Text>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          appearance="solid"
          onClick={() => void handleDelete()}
          sentiment="negative"
        >
          Delete
        </Button>
      </DialogActions>
      <DialogCloseButton onClick={onClose} />
    </Dialog>
  );
};
