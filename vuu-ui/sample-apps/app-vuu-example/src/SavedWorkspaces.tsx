import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogHeader,
  Text,
} from "@salt-ds/core";
import { IconButton } from "@vuu-ui/vuu-ui-controls";
import { useWorkspace } from "@vuu-ui/core/workspace";
import { useState } from "react";

/**
 * The workspaces of the user, which are saved as they change. Select one to
 * show it, in a new tab if it has been closed.
 */
export const SavedWorkspaces = () => {
  const {
    activeWorkspaceId,
    deleteNamedWorkspace,
    namedWorkspaces,
    setActiveWorkspace,
  } = useWorkspace();
  const [deleting, setDeleting] = useState<{ id: string; name: string }>();
  const closeDialog = () => setDeleting(undefined);

  // WorkspaceProvider notifies the user when an operation fails
  const handleDelete = () => {
    if (deleting) {
      void deleteNamedWorkspace(deleting.id).catch(() => undefined);
    }
    closeDialog();
  };

  return (
    <>
      <ul aria-label="Workspaces" className="vuuAppNav-list">
        {namedWorkspaces.map(({ id, name }) => (
          <li className="vuuAppNav-item" key={id}>
            <Button
              appearance="transparent"
              aria-current={id === activeWorkspaceId ? "true" : undefined}
              className="vuuAppNav-itemButton"
              onClick={() => void setActiveWorkspace(id).catch(() => undefined)}
              sentiment="neutral"
            >
              {name}
            </Button>
            <IconButton
              appearance="transparent"
              aria-label={`Delete ${name}`}
              icon="close"
              onClick={() => setDeleting({ id, name })}
              sentiment="neutral"
            />
          </li>
        ))}
      </ul>
      {deleting ? (
        <Dialog
          onOpenChange={(isOpen) => !isOpen && closeDialog()}
          open
          status="warning"
        >
          <DialogHeader header="Delete workspace" />
          <DialogContent>
            <Text>Delete "{deleting.name}"? This can't be undone.</Text>
          </DialogContent>
          <DialogActions>
            <Button onClick={closeDialog}>Cancel</Button>
            <Button
              appearance="solid"
              onClick={handleDelete}
              sentiment="negative"
            >
              Delete
            </Button>
          </DialogActions>
        </Dialog>
      ) : null}
    </>
  );
};
