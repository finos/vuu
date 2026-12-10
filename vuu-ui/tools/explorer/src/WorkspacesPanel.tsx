import {
  Button,
  Menu,
  MenuItem,
  MenuPanel,
  MenuTrigger,
  Text,
} from "@salt-ds/core";
import { Icon, IconButton } from "@vuu-ui/vuu-ui-controls";
import { useWorkspace } from "@vuu-ui/workspace";
import { useMemo, useState } from "react";
import { DeleteWorkspaceDialog } from "./DeleteWorkspaceDialog";
import { RenameWorkspaceDialog } from "./RenameWorkspaceDialog";
import { copyName } from "./workspaceNames";

/**
 * The user's workspaces, by name. Selecting one shows it, opening a tab for
 * it if it has none. Workspaces save themselves as they change.
 */
export const WorkspacesPanel = () => {
  const {
    activeWorkspaceId,
    createWorkspace,
    duplicateNamedWorkspace,
    namedWorkspaces,
    setActiveWorkspace,
  } = useWorkspace();
  const [action, setAction] = useState<{
    id: string;
    name: string;
    type: "delete" | "rename";
  }>();
  const closeAction = () => setAction(undefined);

  const workspaces = useMemo(
    () => [...namedWorkspaces].sort((a, b) => a.name.localeCompare(b.name)),
    [namedWorkspaces],
  );

  const duplicate = (id: string, name: string) =>
    void duplicateNamedWorkspace(
      id,
      copyName(
        name,
        namedWorkspaces.map((workspace) => workspace.name),
      ),
    ).catch(() => undefined);

  return (
    <div className="vuuExplorerWorkspaces">
      <Button
        appearance="bordered"
        className="vuuExplorerWorkspaces-new"
        onClick={() => void createWorkspace().catch(() => undefined)}
        sentiment="neutral"
      >
        <Icon name="add" />
        New workspace
      </Button>
      {workspaces.length === 0 ? (
        <Text className="vuuExplorerPanel-message" color="secondary">
          No workspaces yet.
        </Text>
      ) : (
        <ul aria-label="Workspaces" className="vuuExplorerWorkspaces-list">
          {workspaces.map(({ id, name }) => (
            <li className="vuuExplorerWorkspaces-item" key={id}>
              <Button
                appearance="transparent"
                aria-current={id === activeWorkspaceId ? "true" : undefined}
                className="vuuExplorerWorkspaces-open"
                onClick={() =>
                  void setActiveWorkspace(id).catch(() => undefined)
                }
                sentiment="neutral"
              >
                <Icon name="tabs" />
                <Text>{name}</Text>
              </Button>
              <Menu>
                <MenuTrigger>
                  <IconButton
                    appearance="transparent"
                    aria-label={`${name} menu`}
                    className="vuuExplorerWorkspaces-menu"
                    icon="more-vert"
                    sentiment="neutral"
                  />
                </MenuTrigger>
                <MenuPanel>
                  <MenuItem
                    onClick={() => setAction({ id, name, type: "rename" })}
                  >
                    Rename
                  </MenuItem>
                  <MenuItem onClick={() => duplicate(id, name)}>
                    Duplicate
                  </MenuItem>
                  <MenuItem
                    onClick={() => setAction({ id, name, type: "delete" })}
                  >
                    Delete
                  </MenuItem>
                </MenuPanel>
              </Menu>
            </li>
          ))}
        </ul>
      )}
      {action?.type === "rename" ? (
        <RenameWorkspaceDialog
          id={action.id}
          name={action.name}
          onClose={closeAction}
        />
      ) : action?.type === "delete" ? (
        <DeleteWorkspaceDialog
          id={action.id}
          name={action.name}
          onClose={closeAction}
        />
      ) : null}
    </div>
  );
};
