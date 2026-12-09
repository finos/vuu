import {
  Button,
  Dialog,
  DialogActions,
  DialogCloseButton,
  DialogContent,
  DialogHeader,
  Text,
} from "@salt-ds/core";
import { useWorkspace } from "@vuu-ui/workspace";
import { useState } from "react";
import { useSavedLayouts } from "./layouts";

export interface DeleteLayoutDialogProps {
  id: string;
  name: string;
  onClose: () => void;
}

/** Confirms, then deletes a saved layout and closes its open tabs. */
export const DeleteLayoutDialog = ({
  id,
  name,
  onClose,
}: DeleteLayoutDialogProps) => {
  const { deleteNamedWorkspace } = useWorkspace();
  const { setLayoutInfo } = useSavedLayouts();
  const [error, setError] = useState<string>();

  const handleDelete = async () => {
    try {
      await deleteNamedWorkspace(id);
      await setLayoutInfo(id, undefined);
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
      <DialogHeader header="Delete layout" />
      <DialogContent>
        <Text>
          {error ??
            `Delete "${name}"? Any tab showing it is closed. This can't be undone.`}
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
