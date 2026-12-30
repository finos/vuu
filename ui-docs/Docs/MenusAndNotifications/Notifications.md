# Notifications

A notification tells the user something without waiting for an answer. `@vuu-ui/vuu-notifications` has two types: a **toast**, which appears for a few seconds at the top right, and a **workspace** notification, which covers the workspace.

Put a `NotificationsProvider` near the top of the app. Any component below it can then call `showNotification`:

```tsx
const statuses: ValidationStatus[] = ["success", "info", "warning", "error"];

const ToastButtons = () => {
  const { showNotification } = useNotifications();

  return (
    <div className="docs-row">
      {statuses.map((status) => (
        <Button
          key={status}
          onClick={() =>
            showNotification({
              content: "Order 1001, AAPL.OQ",
              header: `This is ${status}`,
              status,
              type: "toast",
            })
          }
        >
          {status}
        </Button>
      ))}
    </div>
  );
};

export const Toasts = () => (
  <NotificationsProvider>
    <ToastButtons />
  </NotificationsProvider>
);
```

## Toasts

| Property          | Effect                                                                                                |
| ----------------- | ----------------------------------------------------------------------------------------------------- |
| `type`            | `"toast"`. Required.                                                                                  |
| `status`          | `"success"`, `"info"`, `"warning"` or `"error"`. Sets the colour and icon. Required.                  |
| `header`          | The main line. Required.                                                                              |
| `content`         | A second line, as text or any React content.                                                          |
| `dismissal`       | `"automatic"`, the default, removes it after 6 seconds. `"manual"` keeps it, and adds a close button. |
| `showCloseButton` | Adds a close button to an automatic toast too.                                                        |
| `icon`            | The name of another Vuu icon, or `false` for none.                                                    |
| `animationType`   | `"slide-in"`, `"slide-out"` or `"slide-in,slide-out"`. Without it, the toast fades.                   |
| `className`       | Adds the class `vuuToastNotification-<status>-<className>`, for styling.                              |

A toast stays while the mouse is over it, and goes 2 seconds after the mouse leaves.

> This applies to `"manual"` toasts too, so moving the mouse across one removes it. Don't use a toast as the only place that shows something important.

`showNotification` returns an id. Pass it to `hideNotification` to remove a toast yourself, when what it says is no longer true:

```tsx
const ConnectionButtons = () => {
  const { hideNotification, showNotification } = useNotifications();
  const toastId = useRef<string>(undefined);

  const disconnect = () => {
    if (toastId.current === undefined) {
      toastId.current = showNotification({
        content: "Prices are not updating",
        dismissal: "manual",
        header: "Connection lost",
        status: "error",
        type: "toast",
      });
    }
  };

  const reconnect = () => {
    if (toastId.current !== undefined) {
      hideNotification(toastId.current);
      toastId.current = undefined;
    }
  };

  return (
    <div className="docs-row">
      <Button onClick={disconnect}>Lose connection</Button>
      <Button onClick={reconnect}>Reconnect</Button>
    </div>
  );
};

export const StayUntilHidden = () => (
  <NotificationsProvider>
    <ConnectionButtons />
  </NotificationsProvider>
);
```

### Keep them short

Toast text doesn't wrap. A line wider than 600px runs out of the toast, so keep the header and content to a few words. If you need more than one line, pass your own element as `content`, with `white-space: normal`.

Keep toasts to a similar height as well. A toast's place in the stack is worked out from its own height, so a short one below a tall one overlaps it.

## Cover the workspace

A workspace notification is for news that affects everything on screen:

```tsx
const WorkspaceButtons = () => {
  const { hideNotification, showNotification } = useNotifications();

  const showMaintenance = () =>
    showNotification({
      content: (
        <div className="docs-row">
          <Text>Trading is closed for maintenance.</Text>
          <Button onClick={() => hideNotification()}>Close</Button>
        </div>
      ),
      status: "info",
      type: "workspace",
    });

  return (
    <>
      <Button onClick={showMaintenance}>Start maintenance</Button>
      <div className="docs-workspace" id="vuu-workspace-container">
        The workspace
      </div>
    </>
  );
};

export const CoverTheWorkspace = () => (
  <NotificationsProvider>
    <WorkspaceButtons />
  </NotificationsProvider>
);
```

It covers the element with the id `vuu-workspace-container`. Put this id on the element that holds your main content. Without it, the notification is a 200px square at the top left.

It has no close button, and no styling for its `status`. Give the content a way to close it, which is to call `hideNotification` with no id. Only one shows at a time.

## Keep a history

A toast is easily missed. `interceptor` on the provider sees every notification before it's shown, so you can record it. Return `"present"` to show it, or `"suppress"` not to:

```tsx
const FillOrderButton = ({ label }: { label: string }) => {
  const { showNotification } = useNotifications();
  return (
    <Button
      onClick={() =>
        showNotification({
          header: `Filled in ${label}`,
          status: "success",
          type: "toast",
        })
      }
    >
      Fill an order in {label}
    </Button>
  );
};

/** Every notification goes in the history. Those from Research aren't shown. */
export const NotificationHistory = () => {
  const [history, setHistory] = useState<string[]>([]);

  const interceptor = useCallback<NotificationInterceptor>((notification) => {
    if (isToastNotification(notification)) {
      const moduleId = notification.origin?.moduleId;
      setHistory((items) => [...items, `${moduleId}: ${notification.header}`]);
      return moduleId === "research" ? "suppress" : "present";
    }
    return "present";
  }, []);

  return (
    <NotificationsProvider interceptor={interceptor}>
      <div className="docs-row">
        <NotificationOriginProvider moduleId="trading">
          <FillOrderButton label="Trading" />
        </NotificationOriginProvider>
        <NotificationOriginProvider moduleId="research">
          <FillOrderButton label="Research" />
        </NotificationOriginProvider>
      </div>
      <ol aria-label="History">
        {history.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ol>
    </NotificationsProvider>
  );
};
```

The example also uses `NotificationOriginProvider`, which marks each notification raised below it with an `origin`. It takes a `moduleId` and a `connectionId`. This is for a portal that hosts several apps: it can show where a notification came from, or mute one app, as this does with Research.

A hosted app can keep its own `NotificationsProvider`. Inside another one it does nothing, so each notification is shown once, by the host.

## After a page reload

To show a toast after the page reloads, for example when a setting needs a reload to take effect, add `renderPostRefresh: true` and then reload. The toast isn't shown now. It's saved in local storage, and shown if the app starts within 10 seconds. Its `content` must be text.

## Styling

| Variable                                                             | Changes                             |
| -------------------------------------------------------------------- | ----------------------------------- |
| `--vuuToast-<status>-background`, `--vuuToast-<status>-foreground`   | The colours for one status.         |
| `--vuuToast-<status>-icon`                                           | The icon for one status.            |
| `--vuuToast-background`, `--vuuToast-foreground`                     | The colours for every status.       |
| `--vuuToast-minWidth`, `--vuuToast-maxWidth`                         | The width: 300px to 600px.          |
| `--vuuToast-padding`, `--vuuToast-borderRadius`                      | The space inside, and the corners.  |
| `--vuuToast-header-fontSize`                                         | The size of the header.             |

### Best practices

- Say what happened and to what: "Order 1001 cancelled", not "Success".
- Don't report what the user can already see. If the row changes in front of them, they don't need a toast.
- Show errors next to the field or row that caused them when you can. A toast that fades is a poor place for something to fix.
- Use a [prompt](https://finos.github.io/vuu/ui-docs/Docs/MenusAndNotifications/PromptsAndDialogs.md) when you need an answer.

## Next steps

- [Show what the server reports](https://finos.github.io/vuu/ui-docs/Docs/MenusAndNotifications/ServerNotifications.md).
- See more in the [Notifications examples](https://finos.github.io/vuu/ui-docs/MenusAndNotifications.md).
