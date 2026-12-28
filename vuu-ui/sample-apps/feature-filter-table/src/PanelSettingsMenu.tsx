import {
  Button,
  Dialog,
  DialogCloseButton,
  DialogContent,
  DialogHeader,
  Menu,
  MenuItem,
  MenuPanel,
  MenuTrigger,
} from "@salt-ds/core";
import type { TableSchema } from "@vuu-ui/vuu-data-types";
import { GridLayoutHeaderContribution } from "@vuu-ui/grid-layout";
import { TableSchemaViewer } from "@vuu-ui/vuu-table-extras";
import type {
  TableDisplayAttributeChangeHandler,
  TableDisplayAttributes,
} from "@vuu-ui/vuu-table-types";
import { useContextPanel, useContextPanelAvailable } from "@vuu-ui/core";
import { Icon, IconButton } from "@vuu-ui/vuu-ui-controls";
import { useState } from "react";
import { FilterTableSettings } from "./FilterTableSettings";
import type { PanelDisplaySettings } from "./usePanelDisplaySettings";

const classBase = "vuuFilterTablePanelSettings";

export interface PanelSettingsMenuProps {
  filterCount: number;
  onChange: (name: keyof PanelDisplaySettings, value: boolean) => void;
  onDisplayAttributeChange: TableDisplayAttributeChangeHandler;
  settings: PanelDisplaySettings;
  tableDisplayAttributes: TableDisplayAttributes;
  tableSchema: TableSchema;
  /** Names the table, module and table, in the context panel's title. */
  title: string;
}

const SettingItem = ({
  checked,
  children,
  onToggle,
}: {
  checked: boolean;
  children: string;
  onToggle: () => void;
}) => (
  <MenuItem aria-checked={checked} onClick={onToggle} role="menuitemcheckbox">
    <Icon
      className={`${classBase}-check`}
      name="tick"
      style={{ visibility: checked ? "visible" : "hidden" }}
    />
    {children}
  </MenuItem>
);

const filtersApplied = (count: number) =>
  `${count} ${count === 1 ? "filter" : "filters"} applied`;

/**
 * The panel header's settings button, and, while the filter bar is hidden,
 * a button showing the number of filters applied that shows the bar again.
 * With a context panel, settings opens Table settings there; without one,
 * a menu shows or hides the filter bar and footer. Rendered only when the
 * feature is hosted in a GridLayout item.
 */
export const PanelSettingsMenu = ({
  filterCount,
  onChange,
  onDisplayAttributeChange,
  settings,
  tableDisplayAttributes,
  tableSchema,
  title,
}: PanelSettingsMenuProps) => {
  const { showFilterBar, showFooter } = settings;
  const isContextPanelAvailable = useContextPanelAvailable();
  const showContextPanel = useContextPanel();
  const [schemaOpen, setSchemaOpen] = useState(false);

  const showSchema = () => setSchemaOpen(true);

  const showTableSettings = () =>
    showContextPanel(
      <FilterTableSettings
        displaySettings={settings}
        onChangeDisplaySetting={onChange}
        onDisplayAttributeChange={onDisplayAttributeChange}
        onViewSchema={showSchema}
        tableDisplayAttributes={tableDisplayAttributes}
      />,
      `Table settings · ${title}`,
    );

  return (
    <GridLayoutHeaderContribution className={classBase}>
      {!showFilterBar && filterCount > 0 ? (
        <Button
          appearance="transparent"
          aria-label={`${filtersApplied(filterCount)}, show the filter bar`}
          className={`${classBase}-filterCount`}
          onClick={() => onChange("showFilterBar", true)}
          sentiment="neutral"
        >
          <Icon name="filter" />
          {filterCount}
        </Button>
      ) : null}
      {isContextPanelAvailable ? (
        <IconButton
          appearance="transparent"
          aria-label="Table settings"
          icon="settings"
          onClick={showTableSettings}
          sentiment="neutral"
        />
      ) : (
        <Menu>
          <MenuTrigger>
            <IconButton
              appearance="transparent"
              aria-label="Panel settings"
              icon="settings"
              sentiment="neutral"
            />
          </MenuTrigger>
          <MenuPanel>
            <SettingItem
              checked={showFilterBar}
              onToggle={() => onChange("showFilterBar", !showFilterBar)}
            >
              Show filter bar
            </SettingItem>
            <SettingItem
              checked={showFooter}
              onToggle={() => onChange("showFooter", !showFooter)}
            >
              Show footer
            </SettingItem>
          </MenuPanel>
        </Menu>
      )}
      {schemaOpen ? (
        <Dialog
          className={`${classBase}-schemaDialog`}
          onOpenChange={setSchemaOpen}
          open
          size="large"
        >
          <DialogHeader header={`Table schema · ${title}`} />
          <DialogContent className={`${classBase}-schemaContent`}>
            <TableSchemaViewer tableSchema={tableSchema} />
          </DialogContent>
          <DialogCloseButton onClick={() => setSchemaOpen(false)} />
        </Dialog>
      ) : null}
    </GridLayoutHeaderContribution>
  );
};
