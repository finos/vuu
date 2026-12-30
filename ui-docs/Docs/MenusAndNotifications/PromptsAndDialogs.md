# Prompts and dialogs

A `Prompt` is a Salt `Dialog` with its header and buttons already in place. Use it to confirm an action, or to ask for a value or two. It's in `@vuu-ui/vuu-ui-controls`.

For anything bigger, such as a form with sections or steps, use the Salt `Dialog` itself.

## Confirm an action

```tsx
export const ConfirmAction = () => {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("3 open orders");

  return (
    <>
      <Button onClick={() => setOpen(true)}>Cancel all orders</Button>
      <Text aria-live="polite">{message}</Text>
      <Prompt
        cancelButtonLabel="Keep orders"
        confirmButtonLabel="Cancel orders"
        initialFocusedItem="cancel"
        onConfirm={() => setMessage("Orders cancelled")}
        onOpenChange={setOpen}
        open={open}
        status="warning"
        title="Cancel all orders?"
      >
        This cancels 3 open orders. You can't undo it.
      </Prompt>
    </>
  );
};
```

You keep the open state, and `onOpenChange` tells you when to change it.

| Prop                                                          | Effect                                                                  |
| ------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `title`                                                       | The heading. Required.                                                  |
| `icon`, `headerTag`                                           | Shown in the header, before and after the title.                        |
| `status`                                                      | `"info"`, `"success"`, `"warning"` or `"error"`, as on a Salt `Dialog`. |
| `confirmButtonLabel`, `cancelButtonLabel`                     | The button labels.                                                      |
| `confirmButtonProps`, `cancelButtonProps`                     | An object with `label`, `disabled` and `ref`, for more control.         |
| `showConfirmButton`, `showCancelButton`, `showCloseButton`    | Set to `false` to leave a button out.                                   |
| `customAction`                                                | Content placed before the buttons.                                      |
| `initialFocusedItem`                                          | `"confirm"`, `"cancel"` or `"close"`: the button that has focus first.  |
| `disableDismiss`                                              | Stops Escape, or a click outside, from closing it.                      |

## Knowing how it closed

There are four callbacks. Which ones are called depends on what the user did:

| The user                          | Called, in this order                        |
| --------------------------------- | -------------------------------------------- |
| Confirms                          | `onConfirm`, `onClose`, `onOpenChange(false)` |
| Cancels                           | `onCancel`, `onClose`, `onOpenChange(false)`  |
| Uses the close button             | `onClose`, `onOpenChange(false)`              |
| Presses Escape, or clicks outside | `onOpenChange(false)`                         |

So close the prompt in `onOpenChange`, which is always called. If you use `onClose` for this, Escape won't close it. For the same reason, don't rely on `onCancel` to learn that the user said no.

## Ask for a value

Return `false` from `onConfirm` to keep the prompt open, for example when the value isn't valid. Try saving without a name:

```tsx
const NamePrompt = ({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (name: string) => void;
}) => {
  const [name, setName] = useState("");
  const [error, setError] = useState<string>();

  const save = () => {
    if (name.trim() === "") {
      setError("Enter a name");
      return false;
    }
    onSave(name.trim());
  };

  return (
    <Prompt
      confirmButtonLabel="Save"
      icon="edit"
      onConfirm={save}
      onOpenChange={onClose}
      open
      title="Save filter"
    >
      <FormField validationStatus={error ? "error" : undefined}>
        <FormFieldLabel>Name</FormFieldLabel>
        <Input
          inputProps={{
            onChange: (e) => {
              setName(e.target.value);
              setError(undefined);
            },
          }}
          value={name}
        />
        {error ? <FormFieldHelperText>{error}</FormFieldHelperText> : null}
      </FormField>
    </Prompt>
  );
};

export const AskForAName = () => {
  const [open, setOpen] = useState(false);
  const [savedName, setSavedName] = useState<string>();

  return (
    <>
      <Button onClick={() => setOpen(true)}>Save filter</Button>
      <Text aria-live="polite">
        {savedName ? `Saved as ${savedName}` : "Not saved"}
      </Text>
      {open ? (
        <NamePrompt onClose={() => setOpen(false)} onSave={setSavedName} />
      ) : null}
    </>
  );
};
```

Render the prompt only while it's open, as here, and it starts empty each time.

## Open one from a hook

Sometimes the code that needs a prompt isn't a component that can easily render one, such as a menu action handler. Put a `ModalProvider` at the top of the app, and `useModal` can open a prompt or a dialog from anywhere below it:

```tsx
const ModalButtons = () => {
  const { closeDialog, showDialog, showPrompt } = useModal();
  const confirmDiscard = useConfirmDiscard();
  const [message, setMessage] = useState("Open a prompt or dialog");

  const askToReset = () =>
    showPrompt(<Text>All columns go back to their original places.</Text>, {
      confirmButtonLabel: "Reset",
      onConfirm: () => setMessage("Layout reset"),
      title: "Reset layout?",
    });

  const showDetails = () =>
    showDialog(<Text>AAPL.OQ, 500 at 227.52</Text>, "Order 1001", [
      <Button key="close" onClick={closeDialog}>
        Close
      </Button>,
    ]);

  const leave = async () => {
    const discard = await confirmDiscard();
    setMessage(discard ? "Changes discarded" : "Still editing");
  };

  return (
    <>
      <div className="docs-row">
        <Button onClick={askToReset}>Reset layout</Button>
        <Button onClick={showDetails}>Order details</Button>
        <Button onClick={leave}>Leave without saving</Button>
      </div>
      <Text aria-live="polite">{message}</Text>
    </>
  );
};

export const ModalsFromAnywhere = () => (
  <ModalProvider>
    <ModalButtons />
  </ModalProvider>
);
```

| Function                                                  | What it does                                                                                          |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `showPrompt(content, promptProps)`                        | Opens a `Prompt`. It closes itself when the user answers.                                             |
| `closePrompt()`                                           | Closes it from code.                                                                                  |
| `showDialog(content, title, actions?, hideCloseButton?)`  | Opens a plain dialog. `actions` is an array of buttons, which you close it from. Give each one a `key`. |
| `closeDialog()`                                           | Closes it from code.                                                                                  |

The content is rendered by the `ModalProvider`, not by your component. This has two effects:

- It isn't updated when your component renders again. Content that changes must be a component with its own state.
- It can't read a React context that is provided below the `ModalProvider`.

`useConfirmDiscard`, from `@vuu-ui/vuu-data-editing`, builds on this. It returns a function that asks whether to discard changes, and resolves to `true` or `false`. [Editable tables](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditableTables.md) use it.

### One at a time

A `ModalProvider` shows one dialog or one prompt at a time, so there are some things it can't do:

- **A prompt over a dialog.** The prompt stays hidden until the dialog closes. To ask something from inside a dialog, render a `Prompt` in the dialog's content instead.
- **A second prompt from `onConfirm`.** It's closed along with the first. Render your own `Prompt` components when you need a sequence.
- **`onClose` in the props for `showPrompt`.** It isn't called. Use `onOpenChange`.

Use one `ModalProvider` for the whole app. All providers share the same state, so with two, only the last one to load opens anything.

## Styling

A prompt is at least 380px wide and 257px high. For a short question, make it smaller with CSS variables, set on the prompt's `style` or `className`:

| Variable                                         | Changes                            |
| ------------------------------------------------ | ---------------------------------- |
| `--vuuPrompt-minWidth`, `--vuuPrompt-minHeight`  | The smallest size.                 |
| `--vuuPrompt-maxWidth`                           | The largest width.                 |
| `--vuuPrompt-icon-color`, `--vuuPrompt-icon-size` | The icon in the header.           |

### Best practices

- Ask only before something that can't be undone. Users stop reading prompts that appear too often.
- Name the action on the button. "Cancel orders" and "Keep orders" are clearer than "Confirm" and "Cancel".
- Put the first focus on the safe answer when the action is destructive.
- Use a [notification](https://finos.github.io/vuu/ui-docs/Docs/MenusAndNotifications/Notifications.md) when there is nothing to answer.

## Next steps

- [Tell the user it worked](https://finos.github.io/vuu/ui-docs/Docs/MenusAndNotifications/Notifications.md).
- See more in the [Prompts examples](https://finos.github.io/vuu/ui-docs/MenusAndNotifications.md).
