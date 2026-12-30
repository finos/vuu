# Popup menus and split buttons

`PopupMenu` is a button that opens a menu. `SplitButton` is a button for a main action, with a menu of related actions beside it. Both are in `@vuu-ui/vuu-ui-controls`, and use the same menu builders and handlers as [context menus](https://finos.github.io/vuu/ui-docs/Docs/MenusAndNotifications/ContextMenus.md).

When the items never change and nothing else shares them, a Salt `Menu` is simpler. Use `PopupMenu` when the items depend on state, or when a context menu offers the same ones.

## PopupMenu

```tsx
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
```

Without a `label`, the button shows only an icon. Give it an `aria-label` that says what the menu is for; the default is just "Popup menu".

| Prop                        | Effect                                                                         |
| --------------------------- | ------------------------------------------------------------------------------ |
| `menuBuilder`               | Returns the items. Called each time the menu opens.                            |
| `menuActionHandler`         | Does the work when the user picks one.                                         |
| `menuOptions`               | Passed to `menuBuilder`.                                                       |
| `menuLocation`              | Also passed to `menuBuilder`. The default is `"header"`.                       |
| `label`, `icon`             | What the button shows.                                                         |
| `appearance`, `sentiment`   | How the button looks, as on a Salt `Button`.                                   |
| `anchorElement`             | A ref to another element for the menu to open below, at least as wide as it.   |
| `onMenuOpen`, `onMenuClose` | Called when the menu opens and closes.                                         |

`menuOptions` go to the builder only. To give them to the handler as well, put them on each item as its `options`.

### Inside a ContextMenuProvider

A `PopupMenu` needs no provider. But if there's a `ContextMenuProvider` above it, the popup menu shows that provider's items too, after its own.

This is useful when a button and a right-click should offer the same thing: give them the same location. When you don't want it, set a `menuLocation` that the provider's builder returns nothing for.

## SplitButton

```tsx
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
```

Clicking the main part calls `onClick`. The menu takes its props from `PopupMenuProps`, and opens below the whole button.

| Prop             | Effect                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------ |
| `variant`        | `"primary"`, `"secondary"` or `"cta"`.                                                     |
| `segmented`      | Draws a line between the two parts, and lets the user tab to each one.                     |
| `disabled`       | Disables both parts.                                                                       |
| `ButtonProps`    | Extra props for the main part.                                                             |
| `PopupMenuProps` | The menu. `anchorElement` and `onMenuClose` are ignored, as the split button sets its own. |

With the keyboard, Down Arrow on the main part opens the menu. Tab skips the menu part, unless the button is `segmented`.

`SplitStateButton` is a split button that can be on or off. You keep the state and pass it as `selected`.

### Best practices

- Put the action that users want most on the button, and only variations of it in the menu.
- Keep the main action the same. If it changes to the last one picked, users can't click it without reading it.
- Use a divider before anything destructive.

## Next steps

- [Ask before doing something destructive](https://finos.github.io/vuu/ui-docs/Docs/MenusAndNotifications/PromptsAndDialogs.md).
- See more in the [Menus examples](https://finos.github.io/vuu/ui-docs/MenusAndNotifications.md).
