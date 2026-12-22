import { FormField, FormFieldLabel, Input, Switch } from "@salt-ds/core";
import {
  ColumnTypeFormatting,
  FormattingSettingsProps,
} from "@vuu-ui/vuu-table-types";
import { getTypeFormattingFromColumn } from "@vuu-ui/vuu-utils";
import {
  ChangeEvent,
  KeyboardEvent,
  SyntheticEvent,
  useCallback,
  useState,
} from "react";

const classBase = "vuuFormattingSettings";

/** Integer data types: there are no decimals to configure. */
const isIntegral = ({ serverDataType }: FormattingSettingsProps["column"]) =>
  serverDataType === "int" || serverDataType === "long";

export const BaseNumericFormattingSettings = ({
  column,
  onChangeFormatting: onChange,
}: FormattingSettingsProps) => {
  const [formattingSettings, setFormattingSettings] =
    useState<ColumnTypeFormatting>(getTypeFormattingFromColumn(column));

  const handleInputKeyDown = useCallback(
    (evt: KeyboardEvent<HTMLInputElement>) => {
      if (evt.key === "Enter" || evt.key === "Tab") {
        onChange(formattingSettings);
      }
    },
    [formattingSettings, onChange],
  );

  const handleChangeDecimals = useCallback(
    (evt: SyntheticEvent) => {
      const { value } = evt.target as HTMLFormElement;
      const numericValue: number | undefined =
        value === ""
          ? undefined
          : isNaN(parseInt(value))
            ? undefined
            : parseInt(value);

      const newFormattingSettings = {
        ...formattingSettings,
        decimals: numericValue,
      };
      setFormattingSettings(newFormattingSettings);
    },
    [formattingSettings],
  );

  const handleChangeAlignDecimals = useCallback(
    (evt: ChangeEvent<HTMLInputElement>) => {
      const { checked } = evt.target as HTMLInputElement;
      const newFormattingSettings = {
        ...formattingSettings,
        alignOnDecimals: checked,
      };
      setFormattingSettings(newFormattingSettings);
      onChange(newFormattingSettings);
    },
    [formattingSettings, onChange],
  );

  const handleChangeZeroPad = useCallback(
    (evt: ChangeEvent<HTMLInputElement>) => {
      const { checked } = evt.target as HTMLInputElement;
      const newFormattingSettings = {
        ...formattingSettings,
        zeroPad: checked,
      };
      setFormattingSettings(newFormattingSettings);
      onChange(newFormattingSettings);
    },
    [formattingSettings, onChange],
  );

  const handleChangeUseLocaleString = useCallback(
    (evt: ChangeEvent<HTMLInputElement>) => {
      const { checked } = evt.target as HTMLInputElement;
      const newFormattingSettings = {
        ...formattingSettings,
        useLocaleString: checked,
      };
      setFormattingSettings(newFormattingSettings);
      onChange(newFormattingSettings);
    },
    [formattingSettings, onChange],
  );

  const localeFormattingSwitch = (
    <FormField labelPlacement="left">
      <FormFieldLabel>Locale formatting</FormFieldLabel>
      <Switch
        checked={formattingSettings.useLocaleString ?? true}
        onChange={handleChangeUseLocaleString}
        value="use-locale-string"
      />
    </FormField>
  );

  if (isIntegral(column)) {
    return <div className={classBase}>{localeFormattingSwitch}</div>;
  }

  return (
    <div className={classBase}>
      {localeFormattingSwitch}
      <FormField data-field="decimals">
        <FormFieldLabel>Number of decimals</FormFieldLabel>
        <Input
          bordered
          className="vuuInput"
          onChange={handleChangeDecimals}
          onKeyDown={handleInputKeyDown}
          value={formattingSettings.decimals ?? ""}
        />
      </FormField>

      <FormField labelPlacement="left">
        <FormFieldLabel>Align on decimals</FormFieldLabel>
        <Switch
          checked={formattingSettings.alignOnDecimals ?? false}
          onChange={handleChangeAlignDecimals}
          value="align-decimals"
        />
      </FormField>
      <FormField labelPlacement="left">
        <FormFieldLabel>Zero pad decimals</FormFieldLabel>
        <Switch
          checked={formattingSettings.zeroPad ?? false}
          onChange={handleChangeZeroPad}
          value="zero-pad"
        />
      </FormField>
    </div>
  );
};
