import {
  Dropdown,
  FormField,
  FormFieldLabel,
  type Mode,
  Option,
  StackLayout,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
} from "@salt-ds/core";

const dateFormats = ["dd/mm/yyyy", "mm/dd/yyyy", "dd MMMM yyyy"] as const;

const regions = {
  apac: "Asia Pacific",
  emea: "Europe, Middle East & Africa",
  us: "US",
} as const;

type Region = keyof typeof regions;

export interface Settings {
  dateFormat: (typeof dateFormats)[number];
  greyscale: boolean;
  mode: Mode;
  region: Region;
}

export const defaultSettings: Omit<Settings, "mode"> = {
  dateFormat: "dd/mm/yyyy",
  greyscale: false,
  region: "apac",
};

export interface SettingsPanelProps {
  onChange: (settings: Settings) => void;
  settings: Settings;
}

export const SettingsPanel = ({ onChange, settings }: SettingsPanelProps) => {
  const change = (changes: Partial<Settings>) =>
    onChange({ ...settings, ...changes });

  return (
    <StackLayout gap={2}>
      <FormField>
        <FormFieldLabel>Mode</FormFieldLabel>
        <ToggleButtonGroup
          onChange={(e) => change({ mode: e.currentTarget.value as Mode })}
          value={settings.mode}
        >
          <ToggleButton value="light">Light</ToggleButton>
          <ToggleButton value="dark">Dark</ToggleButton>
        </ToggleButtonGroup>
      </FormField>
      <FormField>
        <FormFieldLabel>Date format</FormFieldLabel>
        <Dropdown
          onSelectionChange={(_, [dateFormat]) => change({ dateFormat })}
          selected={[settings.dateFormat]}
        >
          {dateFormats.map((dateFormat) => (
            <Option key={dateFormat} value={dateFormat} />
          ))}
        </Dropdown>
      </FormField>
      <FormField>
        <FormFieldLabel>Region</FormFieldLabel>
        <Dropdown
          onSelectionChange={(_, [region]) => change({ region })}
          selected={[settings.region]}
          valueToString={(region) => regions[region]}
        >
          {(Object.keys(regions) as Region[]).map((region) => (
            <Option key={region} value={region} />
          ))}
        </Dropdown>
      </FormField>
      <FormField>
        <FormFieldLabel>Greyscale</FormFieldLabel>
        <Switch
          checked={settings.greyscale}
          onChange={(e) => change({ greyscale: e.target.checked })}
        />
      </FormField>
    </StackLayout>
  );
};
