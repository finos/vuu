import {
  Button,
  FormField,
  FormFieldHelperText,
  FormFieldLabel,
  Input,
  Text,
} from "@salt-ds/core";
import { ModalProvider, useModal } from "@vuu-ui/core";
import { useConfirmDiscard } from "@vuu-ui/vuu-data-editing";
import { Prompt } from "@vuu-ui/vuu-ui-controls";
import { useState } from "react";
import "./menu-examples.css";
import "./prompt-examples.css";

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
