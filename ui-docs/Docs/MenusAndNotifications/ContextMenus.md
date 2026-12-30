# Context menus

A context menu opens where the user right-clicks. `@vuu-ui/vuu-context-menu` adds one to any component. If yours is for a `Table`, read [Context menus on a Table](https://finos.github.io/vuu/ui-docs/Docs/Table/ContextMenus.md), because the Table already does half the work.

There are two parts:

- `ContextMenuProvider` goes above the component. It says which items to show and what they do.
- `useContextMenu` goes in the component. It returns a function that opens the menu.

```tsx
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
```

The function from `useContextMenu` takes the event, a location and some options. It stops the browser's own menu and opens yours at the mouse.

It returns `true` if a menu opened. If there are no items, nothing opens.

## Building the menu

`menuBuilder` is called each time a menu opens, with the location and options the component passed. The location is a name you choose for the kind of thing that was clicked. The options describe the actual one.

Each item has a `label` and an `id`. The rest are optional:

| Property        | Effect                                                        |
| --------------- | ------------------------------------------------------------- |
| `options`       | Passed to `menuActionHandler` with the id.                    |
| `icon`          | The name of a Vuu icon.                                       |
| `disabled`      | Shows the item, but the user can't pick it.                   |
| `dividerBefore` | Draws a line above the item.                                  |
| `className`     | A class name for the item.                                    |
| `children`      | Makes the item a sub-menu. It then needs no `id`, and its `icon` isn't shown. |

`menuActionHandler` gets only what the item carries. If it needs to know what was clicked, put `options` on the item, as the example does.

## Combining menus

Providers can be nested, so an app can offer some items everywhere and a panel can add its own. Right-click each panel:

```tsx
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
```

- **Items** from every provider are shown, outermost first.
- **The choice** goes to the innermost handler first. If it doesn't return `true`, the next one out is tried, and so on.

So return `true` only for the items you handle. A handler that forgets to return `true` lets the outer handlers act on the same choice.

A component can also pass its own builder and handler, as `useContextMenu(menuBuilder, menuActionHandler)`. Its items come before those from the providers. It still needs a provider above it, because the provider shows the menu.

## Closing the menu

The menu closes when the user picks an item, presses Escape or clicks elsewhere. To close it from code, for example when the thing it belongs to goes away, call the function from `useHideContextMenu`.

To know when it closes, pass `onOpenChange` in the fourth argument:

```tsx
showContextMenu(e, "orders", options, {
  onOpenChange: (open) => setHighlighted(open),
});
```

It's called with `false` when the menu closes. The same argument takes `x` and `y`, to open the menu somewhere other than the mouse, and a `className`.

### Best practices

- Offer the same actions somewhere visible too, such as a button or a [popup menu](https://finos.github.io/vuu/ui-docs/Docs/MenusAndNotifications/PopupMenus.md). Nothing on screen shows that a context menu exists.
- Make the component focusable. Then the Menu key, or Shift+F10, opens the menu for keyboard users on Windows.
- Disable an item that doesn't apply right now, rather than leaving it out. The menu keeps its shape, and users learn where things are.
- In a provider near the top of the app, check the location. Otherwise its items appear in every menu below it, including [popup menus](https://finos.github.io/vuu/ui-docs/Docs/MenusAndNotifications/PopupMenus.md#inside-a-contextmenuprovider).

## Next steps

- [Open a menu from a button](https://finos.github.io/vuu/ui-docs/Docs/MenusAndNotifications/PopupMenus.md).
- [Show the menus defined on the server](https://finos.github.io/vuu/ui-docs/Docs/MenusAndNotifications/ServerNotifications.md#menu-items).
