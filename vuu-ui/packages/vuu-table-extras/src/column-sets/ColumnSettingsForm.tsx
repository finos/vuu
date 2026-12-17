import {
  Dropdown,
  FormField,
  FormFieldLabel,
  Input,
  Option,
  ToggleButton,
  ToggleButtonGroup,
} from "@salt-ds/core";
import type { DataValueTypeSimple } from "@vuu-ui/vuu-data-types";
import type {
  ColumnDescriptor,
  ColumnTypeFormatting,
  ColumnTypeRendering,
} from "@vuu-ui/vuu-table-types";
import { IconButton } from "@vuu-ui/vuu-ui-controls";
import {
  getColumnLabel,
  getDefaultAlignment,
  isValidColumnAlignment,
  isValidPinLocation,
  queryClosest,
  updateColumnFormatting,
  updateColumnRenderProps,
  updateColumnType,
} from "@vuu-ui/vuu-utils";
import {
  type KeyboardEvent,
  type SyntheticEvent,
  useCallback,
  useMemo,
  useState,
} from "react";
import { ColumnFormattingPanel } from "../column-formatting-settings";
import { getAvailableCellRenderers } from "../column-settings-panel/useColumnSettings";
import type { ColumnSetModel, ColumnSettingsScope } from "./ColumnSetModel";
import { useDataFormattingDefaults } from "../data-formatting-defaults/DataFormattingDefaultsContext";
import { useColumnSetsState } from "./useColumnSetModel";

const classBase = "vuuColumnSettingsForm";

export interface ColumnSettingsFormProps {
  columnName: string;
  columnSetModel: ColumnSetModel;
  /** Invoked to show the settings of another column. */
  onChangeColumn: (name: string) => void;
  /** The columns in view, in order. Previous and Next step through them. */
  selectedColumns: readonly ColumnDescriptor[];
}

/** A text field that commits its value on Enter or when it loses focus. */
export const CommitInput = ({
  ariaLabel,
  numeric = false,
  onCommit,
  placeholder,
  value: valueProp,
}: {
  ariaLabel?: string;
  numeric?: boolean;
  onCommit: (value: string) => void;
  placeholder?: string;
  value: string;
}) => {
  const [value, setValue] = useState(valueProp);
  const [committed, setCommitted] = useState(valueProp);
  if (valueProp !== committed) {
    setCommitted(valueProp);
    setValue(valueProp);
  }
  const commit = () => {
    if (value !== valueProp) onCommit(value);
  };
  return (
    <Input
      bordered
      inputProps={{
        "aria-label": ariaLabel,
        inputMode: numeric ? "numeric" : undefined,
        onBlur: commit,
        onKeyDown: (evt: KeyboardEvent<HTMLInputElement>) => {
          if (evt.key === "Enter") commit();
        },
        spellCheck: false,
      }}
      onChange={(evt) => setValue((evt.target as HTMLInputElement).value)}
      placeholder={placeholder}
      textAlign={numeric ? "right" : "left"}
      value={value}
    />
  );
};

/** A ToggleButtonGroup onChange that passes the value of the button. */
export const toggleValue =
  <T extends string>(apply: (value: T) => void) =>
  (evt: SyntheticEvent<HTMLButtonElement>) => {
    const button = queryClosest<HTMLButtonElement>(evt.target, "button");
    if (button) apply(button.value as T);
  };

/**
 * The settings of one column: label, width, alignment, pin and formatting.
 * Changes apply at once. With a column set in view, Use keeps the column's
 * settings to that set.
 */
export const ColumnSettingsForm = ({
  columnName,
  columnSetModel,
  onChangeColumn,
  selectedColumns,
}: ColumnSettingsFormProps) => {
  const { activeColumnSet } = useColumnSetsState(columnSetModel);
  const { isNewColumnSet } = columnSetModel;
  const { defaults: dataFormattingDefaults } = useDataFormattingDefaults();
  const column = columnSetModel.getColumn(columnName);

  const columnNames = useMemo(() => {
    const names = selectedColumns.map(({ name }) => name);
    return names.includes(columnName) ? names : [columnName, ...names];
  }, [columnName, selectedColumns]);

  const labelOf = useCallback(
    (name: string) => {
      const col = columnSetModel.getColumn(name);
      return col ? getColumnLabel(col) : name;
    },
    [columnSetModel],
  );

  const availableRenderers = useMemo(
    () => (column ? getAvailableCellRenderers(column) : []),
    [column],
  );

  const update = useCallback(
    (updated: ColumnDescriptor) => columnSetModel.updateColumn(updated),
    [columnSetModel],
  );

  const handleChangeFormatting = useCallback(
    (formatting: ColumnTypeFormatting) =>
      column && update(updateColumnFormatting(column, formatting)),
    [column, update],
  );
  const handleChangeRendering = useCallback(
    (renderProps: ColumnTypeRendering) =>
      column && update(updateColumnRenderProps(column, renderProps)),
    [column, update],
  );
  const handleChangeType = useCallback(
    (type: DataValueTypeSimple) =>
      column && update(updateColumnType(column, type)),
    [column, update],
  );

  if (column === undefined) {
    return null;
  }

  const index = selectedColumns.findIndex(({ name }) => name === columnName);
  const prev = index > 0 ? selectedColumns[index - 1] : undefined;
  const next =
    index !== -1 && index < selectedColumns.length - 1
      ? selectedColumns[index + 1]
      : undefined;

  // Where the column doesn't set its own, its data type's defaults apply.
  const typeDefaults = column.serverDataType
    ? dataFormattingDefaults[column.serverDataType]
    : undefined;
  const {
    align = typeDefaults?.align ?? getDefaultAlignment(column.serverDataType),
    label,
    pin,
    width,
  } = column;

  return (
    <div className={classBase}>
      <div className={`${classBase}-chooser`}>
        <IconButton
          appearance="bordered"
          aria-label="Previous column"
          disabled={prev === undefined}
          icon="chevron-left"
          onClick={() => prev && onChangeColumn(prev.name)}
          sentiment="neutral"
        />
        <Dropdown<string>
          aria-label="Column"
          bordered
          className={`${classBase}-column`}
          onSelectionChange={(_evt, [name]) => {
            if (name) onChangeColumn(name);
          }}
          selected={[columnName]}
          value={labelOf(columnName)}
        >
          {columnNames.map((name) => (
            <Option key={name} value={name}>
              {labelOf(name)}
            </Option>
          ))}
        </Dropdown>
        <IconButton
          appearance="bordered"
          aria-label="Next column"
          disabled={next === undefined}
          icon="chevron-right"
          onClick={() => next && onChangeColumn(next.name)}
          sentiment="neutral"
        />
      </div>

      {activeColumnSet && !isNewColumnSet ? (
        <FormField className={`${classBase}-scope`}>
          <FormFieldLabel>Use</FormFieldLabel>
          <ToggleButtonGroup
            onChange={toggleValue<ColumnSettingsScope>((scope) =>
              columnSetModel.setColumnSettingsScope(columnName, scope),
            )}
            value={columnSetModel.getColumnSettingsScope(columnName)}
          >
            <ToggleButton value="always">Always</ToggleButton>
            <ToggleButton value="column-set">
              {`Only in ${activeColumnSet}`}
            </ToggleButton>
          </ToggleButtonGroup>
        </FormField>
      ) : null}

      <FormField>
        <FormFieldLabel>Label</FormFieldLabel>
        <CommitInput
          onCommit={(value) =>
            update({ ...column, label: value.trim() || undefined })
          }
          value={label ?? getColumnLabel(column)}
        />
      </FormField>

      <div className={`${classBase}-row`}>
        <FormField className={`${classBase}-width`}>
          <FormFieldLabel>Width</FormFieldLabel>
          <CommitInput
            numeric
            onCommit={(value) => {
              const newWidth = parseInt(value, 10);
              update({
                ...column,
                width: Number.isNaN(newWidth) ? undefined : newWidth,
              });
            }}
            placeholder={
              typeDefaults?.width === undefined
                ? undefined
                : String(typeDefaults.width)
            }
            value={width === undefined ? "" : String(width)}
          />
        </FormField>
        <FormField>
          <FormFieldLabel>Alignment</FormFieldLabel>
          <ToggleButtonGroup
            onChange={toggleValue((value) => {
              if (isValidColumnAlignment(value)) {
                update({ ...column, align: value });
              }
            })}
            value={align}
          >
            <ToggleButton value="left">Left</ToggleButton>
            <ToggleButton value="right">Right</ToggleButton>
          </ToggleButtonGroup>
        </FormField>
      </div>

      <FormField>
        <FormFieldLabel>Pin</FormFieldLabel>
        <ToggleButtonGroup
          onChange={toggleValue((value) => {
            if (value === "") {
              update({ ...column, pin: undefined });
            } else if (isValidPinLocation(value)) {
              update({ ...column, pin: value });
            }
          })}
          value={pin || ""}
        >
          <ToggleButton value="">None</ToggleButton>
          <ToggleButton value="left">Left</ToggleButton>
          <ToggleButton value="right">Right</ToggleButton>
        </ToggleButtonGroup>
      </FormField>

      <ColumnFormattingPanel
        availableRenderers={availableRenderers}
        className={`${classBase}-formatting`}
        column={column}
        onChangeColumnType={handleChangeType}
        onChangeFormatting={handleChangeFormatting}
        onChangeRendering={handleChangeRendering}
      />
    </div>
  );
};
