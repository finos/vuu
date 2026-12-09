import {
  Button,
  Dialog,
  DialogActions,
  DialogCloseButton,
  DialogContent,
  DialogHeader,
  FormField,
  FormFieldLabel,
  Input,
  StackLayout,
  Text,
} from "@salt-ds/core";
import { useWorkspace } from "@vuu-ui/workspace";
import { type FormEvent, useMemo, useState } from "react";
import { LayoutThumbnail } from "./LayoutsPanel";
import {
  SAVED_LAYOUTS_SETTING,
  outlineLayout,
  toSavedLayouts,
} from "./layouts";

export interface SaveLayoutDialogProps {
  onClose: () => void;
  open: boolean;
}

/**
 * Saves the active workspace as a named layout, listed in My Layouts under
 * its group.
 */
export const SaveLayoutDialog = ({ onClose, open }: SaveLayoutDialogProps) => {
  const {
    activeWorkspace,
    getApplicationSetting,
    saveActiveWorkspaceAs,
    setApplicationSetting,
  } = useWorkspace();
  const [name, setName] = useState("");
  const [group, setGroup] = useState("");
  const [error, setError] = useState<string>();

  const preview = useMemo(
    () =>
      open && activeWorkspace
        ? outlineLayout(activeWorkspace.snapshot, group)
        : undefined,
    [activeWorkspace, group, open],
  );

  const handleSubmit = async (evt: FormEvent) => {
    evt.preventDefault();
    if (!activeWorkspace || !name.trim()) {
      return;
    }
    try {
      const outline = outlineLayout(activeWorkspace.snapshot, group.trim());
      const id = await saveActiveWorkspaceAs(name.trim());
      await setApplicationSetting(SAVED_LAYOUTS_SETTING, {
        ...toSavedLayouts(getApplicationSetting(SAVED_LAYOUTS_SETTING)),
        [id]: outline,
      } as never);
      setName("");
      setGroup("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <Dialog onOpenChange={(isOpen) => !isOpen && onClose()} open={open}>
      <form onSubmit={handleSubmit}>
        <DialogHeader header="Save layout" />
        <DialogContent>
          <StackLayout gap={2}>
            {preview ? (
              <div aria-label="Layout preview" role="img">
                <LayoutThumbnail info={preview} showLabels />
              </div>
            ) : null}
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
            </FormField>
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
            <Text color="secondary" styleAs="label">
              {error ?? "Saves the panels, their table settings and filters."}
            </Text>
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
