import {
  Button,
  Dropdown,
  FormField,
  FormFieldLabel,
  Option,
  Text,
  ToggleButton,
  ToggleButtonGroup,
} from "@salt-ds/core";
import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import type { VuuColumnDataType } from "@vuu-ui/vuu-protocol-types";
import type { ColumnDescriptor } from "@vuu-ui/vuu-table-types";
import { IconButton } from "@vuu-ui/vuu-ui-controls";
import {
  getDefaultAlignment,
  getDefaultColumnType,
  getTypeFormattingFromColumn,
  getValueFormatter,
  isTypeDescriptor,
  isValidColumnAlignment,
} from "@vuu-ui/vuu-utils";
import { useState } from "react";
import { ColumnFormattingPanel } from "../column-formatting-settings";
import { getAvailableCellRenderers } from "../column-settings-panel/useColumnSettings";
import columnSetPanelCss from "../column-sets/ColumnSetPanel.css";
import { CommitInput, toggleValue } from "../column-sets/ColumnSettingsForm";
import {
  DEFAULTABLE_DATA_TYPES,
  type DataFormattingDefaults,
  type DataTypeDefaults,
} from "./dataFormattingDefaults";

const classBase = "vuuColumnSettingsForm";

const SAMPLE_TIME = Date.UTC(2026, 11, 16, 22, 18, 4);
const SAMPLE_VALUES: Partial<Record<VuuColumnDataType, unknown>> = {
  boolean: true,
  char: "A",
  double: 1234.5,
  epochtimestamp: SAMPLE_TIME,
  epochtimestampnano: SAMPLE_TIME * 1_000_000,
  int: 1234,
  long: 1234500,
  string: "Alpha Aerospace plc",
};

/** A column of the data type, holding its defaults, for the form. */
const columnFor = (
  dataType: VuuColumnDataType,
  { align, formatting, renderer, width }: DataTypeDefaults = {},
): ColumnDescriptor => ({
  align,
  name: dataType,
  serverDataType: dataType,
  type: {
    formatting,
    name: getDefaultColumnType(dataType),
    ...(renderer ? { renderer } : undefined),
  },
  width,
});

const preview = (column: ColumnDescriptor) => {
  const value = SAMPLE_VALUES[column.serverDataType ?? "string"];
  try {
    return String(getValueFormatter(column)(value));
  } catch {
    return String(value);
  }
};

export interface DataFormattingDefaultsPanelProps {
  defaults: DataFormattingDefaults;
  onChange: (defaults: DataFormattingDefaults) => void;
}

/**
 * Default formatting by data type, for columns without their own: the
 * Column settings form, for a data type instead of a column.
 */
export const DataFormattingDefaultsPanel = ({
  defaults,
  onChange,
}: DataFormattingDefaultsPanelProps) => {
  const targetWindow = useWindow();
  useComponentCssInjection({
    testId: "vuu-column-set-panel",
    css: columnSetPanelCss,
    window: targetWindow,
  });

  const [dataType, setDataType] = useState<VuuColumnDataType>(
    DEFAULTABLE_DATA_TYPES[0],
  );
  const typeDefaults = defaults[dataType];
  const column = columnFor(dataType, typeDefaults);
  const index = DEFAULTABLE_DATA_TYPES.indexOf(dataType);
  const prev = DEFAULTABLE_DATA_TYPES[index - 1];
  const next = DEFAULTABLE_DATA_TYPES[index + 1];

  const update = (changes: DataTypeDefaults) => {
    const updated = { ...typeDefaults, ...changes };
    for (const key of Object.keys(updated) as (keyof DataTypeDefaults)[]) {
      if (updated[key] === undefined) delete updated[key];
    }
    const { [dataType]: _, ...others } = defaults;
    onChange(
      Object.keys(updated).length > 0
        ? { ...others, [dataType]: updated }
        : others,
    );
  };

  return (
    <div className={`${classBase} vuuDataFormattingDefaults`}>
      <Text color="secondary" styleAs="label">
        By data type, for columns without their own
      </Text>
      <div className={`${classBase}-chooser`}>
        <IconButton
          appearance="bordered"
          aria-label="Previous data type"
          disabled={prev === undefined}
          icon="chevron-left"
          onClick={() => prev && setDataType(prev)}
          sentiment="neutral"
        />
        <Dropdown<VuuColumnDataType>
          aria-label="Data type"
          bordered
          className={`${classBase}-column`}
          onSelectionChange={(_evt, [type]) => {
            if (type) setDataType(type);
          }}
          selected={[dataType]}
          value={dataType}
        >
          {DEFAULTABLE_DATA_TYPES.map((type) => (
            <Option key={type} value={type}>
              {type}
            </Option>
          ))}
        </Dropdown>
        <IconButton
          appearance="bordered"
          aria-label="Next data type"
          disabled={next === undefined}
          icon="chevron-right"
          onClick={() => next && setDataType(next)}
          sentiment="neutral"
        />
      </div>

      <div className={`${classBase}-row`}>
        <FormField className={`${classBase}-width`}>
          <FormFieldLabel>Width</FormFieldLabel>
          <CommitInput
            numeric
            onCommit={(value) => {
              const width = parseInt(value, 10);
              update({ width: Number.isNaN(width) ? undefined : width });
            }}
            value={
              typeDefaults?.width === undefined
                ? ""
                : String(typeDefaults.width)
            }
          />
        </FormField>
        <FormField>
          <FormFieldLabel>Alignment</FormFieldLabel>
          <ToggleButtonGroup
            onChange={toggleValue((value) => {
              if (isValidColumnAlignment(value)) update({ align: value });
            })}
            value={typeDefaults?.align ?? getDefaultAlignment(dataType)}
          >
            <ToggleButton value="left">Left</ToggleButton>
            <ToggleButton value="right">Right</ToggleButton>
          </ToggleButtonGroup>
        </FormField>
      </div>

      <ColumnFormattingPanel
        availableRenderers={getAvailableCellRenderers(column)}
        className={`${classBase}-formatting`}
        column={column}
        key={dataType}
        onChangeColumnType={() => undefined}
        onChangeFormatting={(formatting) =>
          update({
            formatting: {
              ...getTypeFormattingFromColumn(column),
              ...formatting,
            },
          })
        }
        onChangeRendering={(renderer) =>
          update({
            renderer: isTypeDescriptor(column.type)
              ? { ...column.type.renderer, ...renderer }
              : renderer,
          })
        }
      />

      <div className="vuuDataFormattingDefaults-preview">
        <Text color="secondary" styleAs="label">
          Preview
        </Text>
        <Text aria-label="Preview">{preview(column)}</Text>
      </div>

      <div className="vuuDataFormattingDefaults-footer">
        <Button
          appearance="bordered"
          disabled={typeDefaults === undefined}
          onClick={() => {
            const { [dataType]: _, ...others } = defaults;
            onChange(others);
          }}
          sentiment="neutral"
        >
          {`Reset ${dataType}`}
        </Button>
      </div>
    </div>
  );
};
