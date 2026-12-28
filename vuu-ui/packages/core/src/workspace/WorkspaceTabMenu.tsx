import {
  Menu,
  MenuItem,
  MenuPanel,
  MenuTrigger,
  TabAction,
} from "@salt-ds/core";
import { TabDialog } from "@vuu-ui/grid-layout";
import { Icon } from "@vuu-ui/vuu-ui-controls";
import { useCallback, useState } from "react";

export interface WorkspaceTabMenuProps {
  readonly label: string;
  readonly onClose: () => void;
  readonly onRename: (label: string) => void;
}

/**
 * The menu button on a workspace tab, offering Rename and Close. Rename
 * asks for the new name in a dialog.
 */
export const WorkspaceTabMenu = ({
  label,
  onClose,
  onRename,
}: WorkspaceTabMenuProps) => {
  const [renaming, setRenaming] = useState(false);
  const handleConfirm = useCallback(
    (value: string) => {
      setRenaming(false);
      const title = value.trim();
      if (title && title !== label) {
        onRename(title);
      }
    },
    [label, onRename],
  );
  const handleCancel = useCallback(() => setRenaming(false), []);

  return (
    <>
      <Menu>
        <MenuTrigger>
          <TabAction
            aria-label={`${label} menu`}
            className="vuuWorkspaceTabMenu"
          >
            <Icon aria-hidden name="more-vert" />
          </TabAction>
        </MenuTrigger>
        <MenuPanel>
          <MenuItem onClick={() => setRenaming(true)}>Rename</MenuItem>
          <MenuItem onClick={onClose}>Close</MenuItem>
        </MenuPanel>
      </Menu>
      {renaming ? (
        <TabDialog
          onCancel={handleCancel}
          onConfirm={handleConfirm}
          open
          tabLabel={label}
          title="Rename Tab"
        />
      ) : null}
    </>
  );
};
