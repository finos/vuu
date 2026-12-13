import { Text } from "@salt-ds/core";
import {
  ContextMenuProvider,
  type MenuActionHandler,
  type MenuBuilder,
  useContextMenu,
} from "@vuu-ui/vuu-context-menu";
import { type MouseEvent, type ReactNode, useCallback, useState } from "react";
import "./menu-examples.css";

type PanelName = "orders" | "trades";

const Panel = ({ children, name }: { children: ReactNode; name: PanelName }) => {
  const showContextMenu = useContextMenu();
  return (
    <div
      className="docs-menu-panel"
      onContextMenu={(e: MouseEvent) => showContextMenu(e, name, { name })}
      tabIndex={0}
    >
      {children}
    </div>
  );
};

const buildPanelMenu: MenuBuilder = (_location, options) => [
  { icon: "edit", id: "rename", label: "Rename", options },
  {
    label: "Export",
    children: [
      { id: "export-csv", label: "CSV", options },
      { id: "export-json", label: "JSON", options },
    ],
  },
  { disabled: true, dividerBefore: true, id: "delete", label: "Delete" },
];

export const BasicContextMenu = () => {
  const [message, setMessage] = useState("Right-click a panel");

  const handleMenuAction = useCallback<MenuActionHandler>(
    (menuItemId, options) => {
      const { name } = options as { name: PanelName };
      setMessage(`${menuItemId}: ${name}`);
      return true;
    },
    [],
  );

  return (
    <ContextMenuProvider
      menuActionHandler={handleMenuAction}
      menuBuilder={buildPanelMenu}
    >
      <div className="docs-menu-panels">
        <Panel name="orders">Orders</Panel>
        <Panel name="trades">Trades</Panel>
      </div>
      <Text aria-live="polite">{message}</Text>
    </ContextMenuProvider>
  );
};

const buildAppMenu: MenuBuilder = (location) =>
  location === "orders"
    ? [
        { id: "refresh", label: "Refresh" },
        { id: "new-order", label: "New order" },
      ]
    : [{ id: "refresh", label: "Refresh" }];

const buildTradesMenu: MenuBuilder = () => [
  { dividerBefore: true, id: "allocate", label: "Allocate trade" },
];

export const NestedProviders = () => {
  const [message, setMessage] = useState("Right-click each panel");

  const handleAppAction = useCallback<MenuActionHandler>((menuItemId) => {
    setMessage(`The app handled ${menuItemId}`);
    return true;
  }, []);

  const handleTradesAction = useCallback<MenuActionHandler>((menuItemId) => {
    if (menuItemId === "allocate") {
      setMessage("The trades panel handled allocate");
      return true;
    }
    return false;
  }, []);

  return (
    <ContextMenuProvider
      menuActionHandler={handleAppAction}
      menuBuilder={buildAppMenu}
    >
      <div className="docs-menu-panels">
        <Panel name="orders">Orders</Panel>
        <ContextMenuProvider
          menuActionHandler={handleTradesAction}
          menuBuilder={buildTradesMenu}
        >
          <Panel name="trades">Trades</Panel>
        </ContextMenuProvider>
      </div>
      <Text aria-live="polite">{message}</Text>
    </ContextMenuProvider>
  );
};
