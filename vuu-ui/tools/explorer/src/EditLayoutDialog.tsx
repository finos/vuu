import {
  Button,
  Dialog,
  DialogActions,
  DialogCloseButton,
  DialogContent,
  DialogHeader,
  FormField,
  FormFieldHelperText,
  FormFieldLabel,
  Input,
  StackLayout,
} from "@salt-ds/core";
import { useWorkspace } from "@vuu-ui/workspace";
import { type FormEvent, useState } from "react";
import { type SavedLayoutInfo, useSavedLayouts } from "./layouts";

export interface EditLayoutDialogProps {
  id: string;
  info?: SavedLayoutInfo;
  name: string;
  onClose: () => void;
}

/** Renames a saved layout and moves it to another group. */
export const EditLayoutDialog = ({
  id,
  info,
  name: initialName,
  onClose,
}: EditLayoutDialogProps) => {
  const { renameNamedWorkspace } = useWorkspace();
  const { setLayoutInfo } = useSavedLayouts();
  const [name, setName] = useState(initialName);
  const [group, setGroup] = useState(info?.group ?? "");
  const [error, setError] = useState<string>();

  const handleSubmit = async (evt: FormEvent) => {
    evt.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      return;
    }
    try {
      if (trimmedName !== initialName) {
        await renameNamedWorkspace(id, trimmedName);
      }
      if (info && group.trim() !== info.group) {
        await setLayoutInfo(id, { ...info, group: group.trim() });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <Dialog onOpenChange={(isOpen) => !isOpen && onClose()} open>
      <form onSubmit={handleSubmit}>
        <DialogHeader header="Rename layout" />
        <DialogContent>
          <StackLayout gap={2}>
            <FormField
              necessity="required"
              validationStatus={error ? "error" : undefined}
            >
              <FormFieldLabel>Name</FormFieldLabel>
              <Input
                inputProps={{ name: "name" }}
                onChange={(evt) =>
                  setName((evt.target as HTMLInputElement).value)
                }
                value={name}
              />
              {error ? (
                <FormFieldHelperText>{error}</FormFieldHelperText>
              ) : null}
            </FormField>
            {info ? (
              <FormField>
                <FormFieldLabel>Group</FormFieldLabel>
                <Input
                  inputProps={{ name: "group" }}
                  onChange={(evt) =>
                    setGroup((evt.target as HTMLInputElement).value)
                  }
                  value={group}
                />
              </FormField>
            ) : null}
          </StackLayout>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} type="button">
            Cancel
          </Button>
          <Button
            appearance="solid"
            disabled={!name.trim()}
            sentiment="accented"
            type="submit"
          >
            Save
          </Button>
        </DialogActions>
        <DialogCloseButton onClick={onClose} />
      </form>
    </Dialog>
  );
};
