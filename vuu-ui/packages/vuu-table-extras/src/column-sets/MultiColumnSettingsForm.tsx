import {
  Dropdown,
  FormField,
  FormFieldLabel,
  Option,
  Text,
  ToggleButton,
  ToggleButtonGroup,
} from "@salt-ds/core";
import type { DataValueTypeSimple } from "@vuu-ui/vuu-data-types";
import type {
  ColumnDescriptor,
  ColumnTypeFormatting,
  ColumnTypeRendering,
} from "@vuu-ui/vuu-table-types";
import {
  getColumnLabel,
  getDefaultAlignment,
  getTypeFormattingFromColumn,
  isTypeDescriptor,
  isValidColumnAlignment,
  isValidPinLocation,
  updateColumnFormatting,
  updateColumnRenderProps,
  updateColumnType,
} from "@vuu-ui/vuu-utils";
import { useCallback, useMemo } from "react";
import { ColumnFormattingPanel } from "../column-formatting-settings";
import { getAvailableCellRenderers } from "../column-settings-panel/useColumnSettings";
import type { ColumnSetModel, ColumnSettingsScope } from "./ColumnSetModel";
import { CommitInput, toggleValue } from "./ColumnSettingsForm";
import { useColumnSetsState } from "./useColumnSetModel";

const classBase = "vuuColumnSettingsForm";

/** Selects no button of a ToggleButtonGroup, where the columns differ. */
const MIXED = "mixed";

export interface MultiColumnSettingsFormProps {
  columnNames: readonly string[];
  columnSetModel: ColumnSetModel;
  /** Invoked to add or remove columns. */
  onChangeColumns: (names: string[]) => void;
  /** The columns in view, in order, offered to add. */
  selectedColumns: readonly ColumnDescriptor[];
}

/** The value every item gives, or undefined if they differ. */
const shared = <T, V>(items: readonly T[], getValue: (item: T) => V) => {
  const values = new Set(items.map(getValue));
  return values.size === 1 ? { value: [...values][0] } : undefined;
};

/** A plain object holding the entries on which every object agrees. */
const agreed = <T extends object>(objects: readonly T[]): Partial<T> => {
  const [first, ...others] = objects;
  const result: Partial<T> = {};
  for (const key of Object.keys(first ?? {}) as (keyof T)[]) {
    if (others.every((obj) => obj[key] === first[key])) {
      result[key] = first[key];
    }
  }
  return result;
};

/**
 * For columns of one data type, a column standing for them all in the
 * formatting fields: it holds the formatting and renderer they agree on.
 */
const getFormattingColumn = (columns: readonly ColumnDescriptor[]) => {
  const [first] = columns;
  if (
    first === undefined ||
    shared(columns, (c) => c.serverDataType) === undefined
  ) {
    return undefined;
  }
  const column = updateColumnFormatting(
    first,
    agreed(columns.map(getTypeFormattingFromColumn)),
  );
  const renderer = shared(columns, ({ type }) =>
    isTypeDescriptor(type) ? JSON.stringify(type.renderer) : undefined,
  );
  if (renderer === undefined && isTypeDescriptor(column.type)) {
    const { renderer: _, ...type } = column.type;
    return { ...column, type };
  }
  return column;
};

/**
 * The settings several columns share: width, alignment, pin and, when the
 * columns are of one data type, formatting. A field the columns differ on
 * is blank; setting it gives every column that value, as one change.
 */
export const MultiColumnSettingsForm = ({
  columnNames,
  columnSetModel,
  onChangeColumns,
  selectedColumns,
}: MultiColumnSettingsFormProps) => {
  const { activeColumnSet } = useColumnSetsState(columnSetModel);
  const { isNewColumnSet } = columnSetModel;
  const columns = columnNames
    .map((name) => columnSetModel.getColumn(name))
    .filter((column): column is ColumnDescriptor => column !== undefined);

  const options = useMemo(() => {
    const names = selectedColumns.map(({ name }) => name);
    return names.concat(columnNames.filter((name) => !names.includes(name)));
  }, [columnNames, selectedColumns]);

  const labelOf = useCallback(
    (name: string) => {
      const col = columnSetModel.getColumn(name);
      return col ? getColumnLabel(col) : name;
    },
    [columnSetModel],
  );

  const updateAll = (change: (column: ColumnDescriptor) => ColumnDescriptor) =>
    columnSetModel.updateColumns(columns.map(change));

  const dataTypes = [...new Set(columns.map((c) => c.serverDataType))];

  const formattingColumn = getFormattingColumn(columns);
  const availableRenderers = formattingColumn
    ? getAvailableCellRenderers(formattingColumn)
    : [];

  const handleChangeFormatting = (formatting: ColumnTypeFormatting) =>
    updateAll((column) =>
      updateColumnFormatting(column, {
        ...getTypeFormattingFromColumn(column),
        ...formatting,
      }),
    );
  const handleChangeRendering = (renderProps: ColumnTypeRendering) =>
    updateAll((column) => updateColumnRenderProps(column, renderProps));
  const handleChangeType = (type: DataValueTypeSimple) =>
    updateAll((column) => updateColumnType(column, type));

  const width = shared(columns, (c) => c.width);
  const align = shared(
    columns,
    (c) => c.align ?? getDefaultAlignment(c.serverDataType),
  );
  const pin = shared(columns, (c) => c.pin || "");
  const scope = shared(columns, (c) =>
    columnSetModel.getColumnSettingsScope(c.name),
  );

  return (
    <div className={classBase}>
      <FormField>
        <FormFieldLabel>{`Columns · ${columns.length}`}</FormFieldLabel>
        <Dropdown<string>
          bordered
          className={`${classBase}-columns`}
          multiselect
          onSelectionChange={(_evt, names) => onChangeColumns(names)}
          selected={columnNames as string[]}
          value={columnNames.map(labelOf).join(", ")}
        >
          {options.map((name) => (
            <Option key={name} value={name}>
              {labelOf(name)}
            </Option>
          ))}
        </Dropdown>
      </FormField>

      {activeColumnSet && !isNewColumnSet ? (
        <FormField className={`${classBase}-scope`}>
          <FormFieldLabel>Use</FormFieldLabel>
          <ToggleButtonGroup
            onChange={toggleValue<ColumnSettingsScope>((value) =>
              columnSetModel.setColumnSettingsScope(
                columns.map(({ name }) => name),
                value,
              ),
            )}
            value={scope?.value ?? MIXED}
          >
            <ToggleButton value="always">Always</ToggleButton>
            <ToggleButton value="column-set">
              {`Only in ${activeColumnSet}`}
            </ToggleButton>
          </ToggleButtonGroup>
        </FormField>
      ) : null}

      <div className={`${classBase}-row`}>
        <FormField className={`${classBase}-width`}>
          <FormFieldLabel>Width</FormFieldLabel>
          <CommitInput
            numeric
            onCommit={(value) => {
              const newWidth = parseInt(value, 10);
              updateAll((column) => ({
                ...column,
                width: Number.isNaN(newWidth) ? undefined : newWidth,
              }));
            }}
            placeholder={width ? undefined : "Mixed"}
            value={width?.value === undefined ? "" : String(width.value)}
          />
        </FormField>
        <FormField>
          <FormFieldLabel>Alignment</FormFieldLabel>
          <ToggleButtonGroup
            onChange={toggleValue((value) => {
              if (isValidColumnAlignment(value)) {
                updateAll((column) => ({ ...column, align: value }));
              }
            })}
            value={align?.value ?? MIXED}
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
              updateAll((column) => ({ ...column, pin: undefined }));
            } else if (isValidPinLocation(value)) {
              updateAll((column) => ({ ...column, pin: value }));
            }
          })}
          value={pin?.value ?? MIXED}
        >
          <ToggleButton value="">None</ToggleButton>
          <ToggleButton value="left">Left</ToggleButton>
          <ToggleButton value="right">Right</ToggleButton>
        </ToggleButtonGroup>
      </FormField>

      <Text className={`${classBase}-hint`} styleAs="label">
        Label is set one column at a time. Blank fields differ between the
        columns; setting one gives every column the same value.
      </Text>

      {formattingColumn ? (
        <ColumnFormattingPanel
          availableRenderers={availableRenderers}
          className={`${classBase}-formatting`}
          column={formattingColumn}
          key={columnNames.join()}
          onChangeColumnType={handleChangeType}
          onChangeFormatting={handleChangeFormatting}
          onChangeRendering={handleChangeRendering}
        />
      ) : (
        <div className="vuuColumnSettingsPanel-header">
          <div>Formatting</div>
          <Text className={`${classBase}-hint`} styleAs="label">
            {`Formatting is set for columns of one data type. These are ${dataTypes.join(" and ")}.`}
          </Text>
        </div>
      )}
    </div>
  );
};
