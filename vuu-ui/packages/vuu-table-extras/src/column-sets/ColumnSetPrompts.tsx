import {
  FormField,
  FormFieldHelperText,
  FormFieldLabel,
  Input,
} from "@salt-ds/core";
import { Prompt } from "@vuu-ui/vuu-ui-controls";
import { useEffect, useRef, useState } from "react";

export interface ColumnSetNamePromptProps {
  confirmLabel: string;
  /** Shown below the name while it has no error. */
  helperText?: string;
  initialName?: string;
  onClose: () => void;
  onConfirm: (name: string) => void;
  title: string;
  validate: (name: string) => string | undefined;
}

/** Asks for a column set name. Enter confirms a valid name, Esc cancels. */
export const ColumnSetNamePrompt = ({
  confirmLabel,
  helperText,
  initialName = "",
  onClose,
  onConfirm,
  title,
  validate,
}: ColumnSetNamePromptProps) => {
  const [value, setValue] = useState(initialName);
  const inputRef = useRef<HTMLInputElement>(null);
  const name = value.trim();
  const error = name ? validate(name) : undefined;
  const valid = name !== "" && error === undefined;

  // The dialog takes focus as it opens; give it to the name.
  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.select(), 50);
    return () => clearTimeout(timer);
  }, []);

  const confirm = () => {
    if (!valid) return false;
    onConfirm(name);
  };

  return (
    <Prompt
      confirmButtonProps={{ disabled: !valid, label: confirmLabel }}
      disableAccent
      onClose={onClose}
      onConfirm={confirm}
      open
      title={title}
    >
      <FormField validationStatus={error ? "error" : undefined}>
        <FormFieldLabel>Name</FormFieldLabel>
        <Input
          inputProps={{
            autoComplete: "off",
            onChange: (evt) => setValue(evt.target.value),
            onKeyDown: (evt) => {
              if (evt.key === "Enter") {
                evt.preventDefault();
                if (confirm() !== false) onClose();
              }
            },
            spellCheck: false,
          }}
          inputRef={inputRef}
          value={value}
        />
        {error || helperText ? (
          <FormFieldHelperText>{error ?? helperText}</FormFieldHelperText>
        ) : null}
      </FormField>
    </Prompt>
  );
};

export interface DeleteColumnSetPromptProps {
  name: string;
  onClose: () => void;
  onConfirm: () => void;
}

/** Asks to confirm deleting a column set. */
export const DeleteColumnSetPrompt = ({
  name,
  onClose,
  onConfirm,
}: DeleteColumnSetPromptProps) => (
  <Prompt
    confirmButtonProps={{ label: "Delete" }}
    disableAccent
    initialFocusedItem="cancel"
    onClose={onClose}
    onConfirm={onConfirm}
    open
    status="warning"
    title={`Delete ${name}?`}
  >
    The column set is removed. The columns in view stay as they are.
  </Prompt>
);
