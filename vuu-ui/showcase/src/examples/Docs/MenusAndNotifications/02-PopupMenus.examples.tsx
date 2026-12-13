import { Text } from "@salt-ds/core";
import type { MenuActionHandler, MenuBuilder } from "@vuu-ui/vuu-context-menu";
import {
  PopupMenu,
  SplitButton,
  SplitStateButton,
} from "@vuu-ui/vuu-ui-controls";
import { useCallback, useMemo, useState } from "react";
import "./menu-examples.css";

const buildFilterMenu: MenuBuilder = (_location, options) => {
  const { pinned } = options as { pinned: boolean };
  return [
    { id: "pin", label: pinned ? "Unpin" : "Pin" },
    { id: "rename", label: "Rename" },
    { dividerBefore: true, id: "delete", label: "Delete" },
  ];
};

export const PopupMenus = () => {
  const [pinned, setPinned] = useState(false);
  const [message, setMessage] = useState("Open a menu");
  const menuOptions = useMemo(() => ({ pinned }), [pinned]);

  const handleMenuAction = useCallback<MenuActionHandler>((menuItemId) => {
    if (menuItemId === "pin") {
      setPinned((isPinned) => !isPinned);
    }
    setMessage(`Picked ${menuItemId}`);
    return true;
  }, []);

  const menuProps = {
    menuActionHandler: handleMenuAction,
    menuBuilder: buildFilterMenu,
    menuLocation: "saved-filter",
    menuOptions,
  };

  return (
    <>
      <div className="docs-row">
        <Text>Tech stocks</Text>
        <PopupMenu aria-label="Tech stocks menu" {...menuProps} />
        <PopupMenu label="Actions" {...menuProps} />
        <PopupMenu
          appearance="solid"
          icon="settings"
          label="Settings"
          {...menuProps}
        />
      </div>
      <Text aria-live="polite">{message}</Text>
    </>
  );
};

const buildSaveMenu: MenuBuilder = () => [
  { id: "save-as", label: "Save as..." },
  { id: "save-all", label: "Save all" },
];

export const SplitButtons = () => {
  const [message, setMessage] = useState("Nothing saved");
  const [live, setLive] = useState(true);

  const PopupMenuProps = {
    "aria-label": "More ways to save",
    menuActionHandler: useCallback<MenuActionHandler>((menuItemId) => {
      setMessage(`Picked ${menuItemId}`);
      return true;
    }, []),
    menuBuilder: buildSaveMenu,
    menuLocation: "save",
  };

  return (
    <>
      <div className="docs-row">
        <SplitButton
          onClick={() => setMessage("Saved")}
          PopupMenuProps={PopupMenuProps}
        >
          Save
        </SplitButton>
        <SplitButton
          onClick={() => setMessage("Saved")}
          PopupMenuProps={PopupMenuProps}
          segmented
        >
          Save
        </SplitButton>
        <SplitStateButton
          onClick={() => setLive((isLive) => !isLive)}
          PopupMenuProps={PopupMenuProps}
          selected={live}
        >
          Live
        </SplitStateButton>
      </div>
      <Text aria-live="polite">{message}</Text>
    </>
  );
};
