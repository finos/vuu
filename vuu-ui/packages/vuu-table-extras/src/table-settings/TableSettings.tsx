import {
  FormField,
  FormFieldLabel,
  Input,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
} from "@salt-ds/core";
import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import type {
  TableDisplayAttributeChangeHandler,
  TableDisplayAttributes,
} from "@vuu-ui/vuu-table-types";
import { Icon } from "@vuu-ui/vuu-ui-controls";
import { queryClosest } from "@vuu-ui/vuu-utils";
import cx from "clsx";
import {
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  useState,
} from "react";

import tableSettingsCss from "./TableSettings.css";

const classBase = "vuuTableSettings";

type GridLine = "zebraStripes" | "rowSeparators" | "columnSeparators";

const GRID_LINES: { icon: string; label: string; value: GridLine }[] = [
  { icon: "row-striping", label: "Stripes", value: "zebraStripes" },
  { icon: "row-lines", label: "Row lines", value: "rowSeparators" },
  { icon: "col-lines", label: "Column lines", value: "columnSeparators" },
];

export interface TableSettingsProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "onChange"> {
  /** Shown first, e.g. the host's own settings. */
  children?: ReactNode;
  /** Shown below the settings, at the foot of the panel, e.g. actions. */
  footer?: ReactNode;
  /** Invoked with every change, with all the display attributes. */
  onDisplayAttributeChange: TableDisplayAttributeChangeHandler;
  /** The settings shown initially. The panel keeps them as they change. */
  tableDisplayAttributes: TableDisplayAttributes;
}

/**
 * The display settings of a Table, for a context panel: column labels, grid
 * lines and default column width. Changes apply at once.
 */
export const TableSettings = ({
  children,
  className,
  footer,
  onDisplayAttributeChange,
  tableDisplayAttributes,
  ...htmlAttributes
}: TableSettingsProps) => {
  const targetWindow = useWindow();
  useComponentCssInjection({
    testId: "vuu-table-settings",
    css: tableSettingsCss,
    window: targetWindow,
  });

  const [attributes, setAttributes] = useState(tableDisplayAttributes);
  const [width, setWidth] = useState(
    String(tableDisplayAttributes.columnDefaultWidth ?? ""),
  );

  const change = (changes: Partial<TableDisplayAttributes>) => {
    const next = { ...attributes, ...changes };
    setAttributes(next);
    onDisplayAttributeChange(next);
  };

  const commitWidth = () => {
    const columnDefaultWidth = parseInt(width, 10);
    if (
      !Number.isNaN(columnDefaultWidth) &&
      columnDefaultWidth !== attributes.columnDefaultWidth
    ) {
      change({ columnDefaultWidth });
    }
  };

  return (
    <div {...htmlAttributes} className={cx(classBase, className)}>
      <div className={`${classBase}-fields`}>
        {children}
        <FormField>
          <FormFieldLabel>Column labels</FormFieldLabel>
          <ToggleButtonGroup
            onChange={(evt) => {
              const button = queryClosest<HTMLButtonElement>(
                evt.target,
                "button",
              );
              change({
                columnFormatHeader:
                  button?.value === "uppercase" ? "uppercase" : undefined,
              });
            }}
            value={attributes.columnFormatHeader ?? "as-named"}
          >
            <ToggleButton value="as-named">As named</ToggleButton>
            <ToggleButton value="uppercase">UPPER CASE</ToggleButton>
          </ToggleButtonGroup>
        </FormField>
        <FormField>
          <FormFieldLabel>Column widths</FormFieldLabel>
          <ToggleButtonGroup
            onChange={(evt) => {
              const button = queryClosest<HTMLButtonElement>(
                evt.target,
                "button",
              );
              change({
                columnLayout: button?.value === "fit" ? "fit" : "static",
              });
            }}
            value={attributes.columnLayout === "fit" ? "fit" : "static"}
          >
            <ToggleButton value="static">As set</ToggleButton>
            <ToggleButton value="fit">Fit to table</ToggleButton>
          </ToggleButtonGroup>
        </FormField>
        <FormField>
          <FormFieldLabel>Grid lines</FormFieldLabel>
          <div
            aria-label="Grid lines"
            className={cx(
              // Styled as a toggle button group, but each button toggles on
              // its own: any number of lines can be shown.
              "saltToggleButtonGroup",
              "saltToggleButtonGroup-horizontal",
              "vuuStateButtonGroup",
              `${classBase}-gridLines`,
            )}
            role="group"
          >
            {GRID_LINES.map(({ icon, label, value }) => (
              <Tooltip content={label} key={value}>
                <ToggleButton
                  aria-label={label}
                  onChange={() => change({ [value]: !attributes[value] })}
                  selected={attributes[value] ?? false}
                  value={value}
                >
                  <Icon name={icon} />
                </ToggleButton>
              </Tooltip>
            ))}
          </div>
        </FormField>
        <FormField className={`${classBase}-width`}>
          <FormFieldLabel>Default column width</FormFieldLabel>
          <Input
            bordered
            endAdornment="px"
            inputProps={{
              inputMode: "numeric",
              onBlur: commitWidth,
              onKeyDown: (evt: KeyboardEvent<HTMLInputElement>) => {
                if (evt.key === "Enter") commitWidth();
              },
            }}
            onChange={(evt) => setWidth((evt.target as HTMLInputElement).value)}
            textAlign="right"
            value={width}
          />
        </FormField>
      </div>
      {footer ? <div className={`${classBase}-footer`}>{footer}</div> : null}
    </div>
  );
};

export interface TableSettingsSectionProps {
  children: ReactNode;
  title: string;
}

/** A titled group of settings, e.g. a host's own, in TableSettings. */
export const TableSettingsSection = ({
  children,
  title,
}: TableSettingsSectionProps) => (
  <section aria-label={title} className={`${classBase}-section`}>
    <h2 className={`${classBase}-sectionTitle`}>{title}</h2>
    {children}
  </section>
);
