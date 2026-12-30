# Menus, prompts and notifications

The ways an application offers actions, asks questions and reports what happened, outside its main view.

| You want                                                  | Use                                                                  |
| --------------------------------------------------------- | -------------------------------------------------------------------- |
| A menu on right-click                                     | `ContextMenuProvider`, from `@vuu-ui/vuu-context-menu`               |
| A menu on a button                                        | `PopupMenu`, from `@vuu-ui/vuu-ui-controls`, or a Salt `Menu`        |
| A main action, with variations of it in a menu            | `SplitButton`, from `@vuu-ui/vuu-ui-controls`                        |
| To ask the user to confirm something, or for a few values | `Prompt`, from `@vuu-ui/vuu-ui-controls`                             |
| To report that something happened                         | `useNotifications`, from `@vuu-ui/vuu-notifications`                 |

## Chapters

- [Context menus](https://finos.github.io/vuu/ui-docs/Docs/MenusAndNotifications/ContextMenus.md): adding a right-click menu to any component, and combining menus.
- [Popup menus and split buttons](https://finos.github.io/vuu/ui-docs/Docs/MenusAndNotifications/PopupMenus.md): menus that open from a button.
- [Prompts and dialogs](https://finos.github.io/vuu/ui-docs/Docs/MenusAndNotifications/PromptsAndDialogs.md): confirming an action, asking for input, and opening dialogs from a hook.
- [Notifications](https://finos.github.io/vuu/ui-docs/Docs/MenusAndNotifications/Notifications.md): toasts, covering the workspace, and keeping a history.
- [Server notifications](https://finos.github.io/vuu/ui-docs/Docs/MenusAndNotifications/ServerNotifications.md): showing what the Vuu server reports.

## Setting up an application

Three providers go near the top of the app. Each one shows what the components below it ask for:

```tsx
<ModalProvider>
  <NotificationsProvider>
    <ContextMenuProvider>
      <App />
    </ContextMenuProvider>
  </NotificationsProvider>
</ModalProvider>
```

| Provider                | Needed for                                                                  |
| ----------------------- | --------------------------------------------------------------------------- |
| `ModalProvider`         | `useModal`, and the menus a Vuu server defines.                             |
| `NotificationsProvider` | `useNotifications`.                                                         |
| `ContextMenuProvider`   | `useContextMenu`. Add more lower down, for menus that belong to one screen. |

`PopupMenu`, `SplitButton` and `Prompt` work without a provider.

See the [Menus and notifications examples](https://finos.github.io/vuu/ui-docs/MenusAndNotifications.md) for more variations.
