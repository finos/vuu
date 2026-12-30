# Context panel

The context panel is a drawer at the right edge of the app, for content that belongs with what the user is looking at: the details of a selected row, a column picker, a form. A component asks for the panel. The app decides where the panel is, and who has it when several parts of the app want it.

Everything here is in `@vuu-ui/core`.

## Showing content

A component shows content with `useContextPanel`, and hides it with `useHideContextPanel`:

```tsx
import { useContextPanel, useHideContextPanel } from "@vuu-ui/core";

const OrderToolbar = () => {
  const showContextPanel = useContextPanel();
  const hideContextPanel = useHideContextPanel();
  return (
    <>
      <Button onClick={() => showContextPanel(<OrderDetails />, "Order")}>
        Show details
      </Button>
      <Button onClick={hideContextPanel}>Hide</Button>
    </>
  );
};
```

`showContextPanel(content, title)` takes a React element and the panel's title. The component doesn't need to know where the panel is, or whether there is one: with no panel above it, the content opens in a dialog. `useContextPanelAvailable()` returns `true` when there is a panel, for a component that would rather offer something else.

## One panel for the app

Put `ShellContextPanelProvider` around the app, and `ShellContextPanel` where the panel goes, at the right of the app's content. Every component below the provider can then show content in that one panel.

Show details from Orders, then from Baskets, then close Baskets:

```tsx
const Module = ({ name }: { name: string }) => (
  <div className="docs-context-panel-module">
    <ModuleName.Provider value={name}>
      <ModuleContextPanel>
        <ModuleToolbar />
      </ModuleContextPanel>
    </ModuleName.Provider>
  </div>
);

const Shell = ({ children }: { children: ReactNode }) => (
  <ShellContextPanelProvider>
    <div className="docs-context-panel-shell">
      <div className="docs-context-panel-content">{children}</div>
      <ShellContextPanel />
    </div>
  </ShellContextPanelProvider>
);

export const SharedPanel = () => {
  const [showBaskets, setShowBaskets] = useState(true);
  return (
    <Shell>
      <Module name="Orders" />
      {showBaskets ? <Module name="Baskets" /> : null}
      <Button onClick={() => setShowBaskets((show) => !show)}>
        {showBaskets ? "Close Baskets" : "Open Baskets"}
      </Button>
    </Shell>
  );
};
```

- **The content stays where it was created.** It is rendered into the panel with a React portal, so it sees the context of the component that showed it, not the shell's. In the example, `ModuleDetails` reads `ModuleName`, which only each module provides.
- **The last to show content has the panel.** When Baskets shows its details, Orders loses the panel, and its Hide button no longer closes it.
- **The panel closes when its owner goes.** Close Baskets while its details are showing, and the panel closes.
- **Focus moves to the panel's close button when it opens**, and back to where it was when it closes. **Escape** closes the panel.

`ShellContextPanelProvider` and `ShellContextPanel` replace the code you would otherwise write with `ContextPanel` and a `ContextPanelProvider` of your own. See [your own panel](#your-own-panel).

## A module's own panel

`ModuleContextPanel` wraps a module, a part of the app that is built and released on its own. It decides where the module's content goes:

- `placement="shell"`, the default: the app's panel, shared with the rest of the app.
- `placement="module"`: a panel within the module's own frame, which only that module uses.

Here Baskets has a panel of its own, so Orders and Baskets can show details at the same time:

```tsx
export const ModulePanel = () => (
  <Shell>
    <Module name="Orders" />
    <Module name="Baskets" placement="module" />
  </Shell>
);
```

A module panel covers the right edge of the module's frame, so give the frame `position: relative`.

## Overlay or inline

By default the panel slides out over the content. With `placement: "inline"` it takes its own column instead, and the content shrinks to make room. Set the default for the app on the provider:

```tsx
<ShellContextPanelProvider defaultPlacement="inline">
```

A component that needs the other placement for its own content asks for it when it claims the panel, below.

## Claiming the panel directly

`useContextPanel` covers most content. For more control, claim the panel with `useContextPanelSlot`. The slot is the panel the component would show content in. Claim it with an owner, any object that identifies the component, and render the content into `slot.target`:

```tsx
import { useContextPanelSlot } from "@vuu-ui/core";
import { createPortal } from "react-dom";

const OrderTicket = () => {
  const slot = useContextPanelSlot();
  const [owner] = useState(() => ({}));
  const [open, setOpen] = useState(false);

  // Give up the panel when this component unmounts.
  useEffect(() => () => slot?.release(owner), [owner, slot]);

  const openTicket = () => {
    setOpen(true);
    slot?.claim(owner, "New order", () => setOpen(false), {
      placement: "inline",
      keepOnNavigation: true,
    });
  };

  return (
    <>
      <Button onClick={openTicket}>New order</Button>
      {open && slot?.owner === owner && slot.target
        ? createPortal(<TicketForm />, slot.target)
        : null}
    </>
  );
};
```

`claim(owner, title, onRelease, options)` opens the panel for `owner`. `onRelease` is called with the reason when the owner loses the panel: `"close"` when it was closed by its close button, **Escape** or navigation, `"replaced"` when another owner claimed it. `release(owner)` closes the panel if `owner` still has it.

The options:

| Option             | Default         | What it does                                                                                                   |
| ------------------ | --------------- | -------------------------------------------------------------------------------------------------------------- |
| `placement`        | the provider's  | `"overlay"` or `"inline"`, while this owner has the panel.                                                     |
| `keepOnNavigation` | `false`         | Keeps the panel open when the app navigates. The owner releases it when it unmounts.                           |
| `autoFocus`        | `true`          | Moves focus to the panel when it opens. Set `false` for content the user didn't ask for, or that moves focus itself. |

`useContextPanelSlot` returns `undefined` outside a `ShellContextPanelProvider` or a module panel.

## Closing on navigation

Content belongs to the screen that showed it, so the panel should close when the user goes to another screen. The panel doesn't know about your router: call the slot's `closeOnNavigation` when the route changes. It closes the panel unless its owner claimed it with `keepOnNavigation`.

```tsx
const CloseContextPanelOnNavigation = () => {
  const slot = useContextPanelSlot();
  const { pathname } = useLocation();
  const closeOnNavigation = slot?.closeOnNavigation;
  useEffect(() => {
    closeOnNavigation?.();
  }, [closeOnNavigation, pathname]);
  return null;
};
```

Render it once, inside the `ShellContextPanelProvider` and the router.

## Your own panel

`ContextPanel` and `ContextPanelProvider` are the parts the shell panel is built from. Use them when the panel needs to be somewhere the shell panel can't go, or to show content some other way. `ContextPanelProvider` takes your own `showContextPanel` and `hideContextPanel`, and `ContextPanel` displays the content. [Column settings](https://finos.github.io/vuu/ui-docs/Docs/Table/ColumnSettings.md) shows one.

`ContextPanelProvider` also takes `resolveComponent`, which turns a component name into an element, for content shown by name rather than as an element. The shell and module panels need an element.

## Next steps

- Show the column picker and column settings in the panel in [Column settings](https://finos.github.io/vuu/ui-docs/Docs/Table/ColumnSettings.md).
- Open components in tabs of layouts in [Workspaces](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/Workspaces.md).
- See more arrangements in the [Layout examples](https://finos.github.io/vuu/ui-docs/Layout.md), under Context panel.
