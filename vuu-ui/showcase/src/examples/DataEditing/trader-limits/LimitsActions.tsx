import {
  Button,
  Menu,
  MenuItem,
  MenuPanel,
  MenuTrigger,
  StackLayout,
  Text,
} from "@salt-ds/core";
import { useCsvExport, useTableEditor } from "@vuu-ui/vuu-table-extras";
import type { TableConfig } from "@vuu-ui/vuu-table-types";
import { Icon } from "@vuu-ui/vuu-ui-controls";

/**
 * Import limits, Export limits and Download template, in a menu. Import and
 * the template are the EditableTableContainer's, from `useTableEditor`;
 * export is the table's own, `useCsvExport`.
 */
export const LimitsActionsMenu = ({
  tableConfig,
}: {
  tableConfig: TableConfig;
}) => {
  const { dataSource, downloadTemplate, importItems, isEditing } =
    useTableEditor() ?? {};
  const { exportCsv } = useCsvExport({ dataSource, tableConfig });
  return (
    <Menu>
      <MenuTrigger>
        <Button data-testid="limits-actions" disabled={isEditing}>
          Actions
        </Button>
      </MenuTrigger>
      <MenuPanel>
        <MenuItem onClick={importItems}>Import limits</MenuItem>
        <MenuItem onClick={() => exportCsv({ filename: "limits.csv" })}>
          Export limits
        </MenuItem>
        <MenuItem onClick={downloadTemplate}>Download template</MenuItem>
      </MenuPanel>
    </Menu>
  );
};

/**
 * Shown in the table body when there are no limits. Its buttons call the
 * EditableTableContainer's `downloadTemplate` and `importItems`.
 */
export const LimitsEmptyStatus = () => {
  const { downloadTemplate, importItems, isDownloadingTemplate } =
    useTableEditor() ?? {};
  return (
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
        <Button disabled={isDownloadingTemplate} onClick={downloadTemplate}>
          Download template
        </Button>
        <Button appearance="solid" onClick={importItems} sentiment="accented">
          Import limits
        </Button>
      </StackLayout>
    </StackLayout>
  );
};
