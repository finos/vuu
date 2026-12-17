import { Button, Switch } from "@salt-ds/core";
import { TableSettings, TableSettingsSection } from "@vuu-ui/vuu-table-extras";
import type {
  TableDisplayAttributeChangeHandler,
  TableDisplayAttributes,
} from "@vuu-ui/vuu-table-types";
import { useState } from "react";
import type { PanelDisplaySettings } from "./usePanelDisplaySettings";

export interface FilterTableSettingsProps {
  displaySettings: PanelDisplaySettings;
  onChangeDisplaySetting: (
    name: keyof PanelDisplaySettings,
    value: boolean,
  ) => void;
  onDisplayAttributeChange: TableDisplayAttributeChangeHandler;
  /** Shows the table's schema in place of these settings. */
  onViewSchema: () => void;
  tableDisplayAttributes: TableDisplayAttributes;
}

/**
 * Table settings, in the context panel: whether the panel shows its filter
 * bar and footer, the Table's display settings, and the table's schema.
 */
export const FilterTableSettings = ({
  displaySettings,
  onChangeDisplaySetting,
  onDisplayAttributeChange,
  onViewSchema,
  tableDisplayAttributes,
}: FilterTableSettingsProps) => {
  const [settings, setSettings] = useState(displaySettings);
  const toggle = (name: keyof PanelDisplaySettings) => {
    const value = !settings[name];
    setSettings({ ...settings, [name]: value });
    onChangeDisplaySetting(name, value);
  };

  return (
    <TableSettings
      footer={
        <Button
          appearance="bordered"
          onClick={onViewSchema}
          sentiment="neutral"
        >
          View schema
        </Button>
      }
      onDisplayAttributeChange={onDisplayAttributeChange}
      tableDisplayAttributes={tableDisplayAttributes}
    >
      <TableSettingsSection title="Show">
        <Switch
          checked={settings.showFilterBar}
          label="Filter bar"
          onChange={() => toggle("showFilterBar")}
        />
        <Switch
          checked={settings.showFooter}
          label="Footer"
          onChange={() => toggle("showFooter")}
        />
      </TableSettingsSection>
    </TableSettings>
  );
};
