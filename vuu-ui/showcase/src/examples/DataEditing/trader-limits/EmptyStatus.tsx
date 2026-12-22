import { StackLayout, Text } from "@salt-ds/core";
import {
  TableEditorImportButton,
  TableEditorTemplateButton,
} from "@vuu-ui/vuu-table-extras";
import { Icon } from "@vuu-ui/vuu-ui-controls";

/**
 * Shown in the table body when there are no limits. Its buttons download the
 * template and import a file, as configured on the EditableTableContainer.
 */
export const EmptyStatus = () => (
  <StackLayout
    align="center"
    className="TraderLimits-emptyStatus"
    data-testid="empty-status"
    gap={2}
  >
    <Icon name="box" size={32} />
    <Text styleAs="h3">No limits</Text>
    <Text>
      Download the template, fill it in and import it, or switch to Edit to
      enter limits manually.
    </Text>
    <StackLayout direction="row" gap={1}>
      <TableEditorTemplateButton />
      <TableEditorImportButton appearance="solid" sentiment="accented" />
    </StackLayout>
  </StackLayout>
);
