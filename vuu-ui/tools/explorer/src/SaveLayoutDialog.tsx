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
import { outlineLayout, useSavedLayouts } from "./layouts";

export interface SaveLayoutDialogProps {
  onClose: () => void;
  open: boolean;
}

/**
 * Saves the active workspace as a named layout, listed in My Layouts under
 * its group.
 */
export const SaveLayoutDialog = ({ onClose, open }: SaveLayoutDialogProps) => {
  const { activeWorkspace, saveActiveWorkspaceAs } = useWorkspace();
  const { setLayoutInfo } = useSavedLayouts();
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

  const hasPanels = (preview?.panels.length ?? 0) > 0;

  const handleSubmit = async (evt: FormEvent) => {
    evt.preventDefault();
    if (!activeWorkspace || !hasPanels || !name.trim()) {
      return;
    }
    try {
      const outline = outlineLayout(activeWorkspace.snapshot, group.trim());
      const id = await saveActiveWorkspaceAs(name.trim());
      await setLayoutInfo(id, outline);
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
              {error ??
                (hasPanels
                  ? "Saves the panels, their table settings and filters."
                  : "Add a table to the workspace before saving it.")}
            </Text>
          </StackLayout>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} type="button">
            Cancel
          </Button>
          <Button
            appearance="solid"
            disabled={!hasPanels || !name.trim()}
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
