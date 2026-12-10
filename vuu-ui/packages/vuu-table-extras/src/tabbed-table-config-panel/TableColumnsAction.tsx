import { Button, type ButtonProps } from "@salt-ds/core";
import type { TableDisplayAttributeChangeHandler } from "../table-settings-panel/TableSettingsPanel";
import {
  type TabbedTableConfigPanelHookProps,
  useTabbedTableConfigPanel,
} from "./useTabbedTableConfigPanel";

export interface TableColumnsActionProps
  extends Omit<ButtonProps, "onClick">,
    Omit<TabbedTableConfigPanelHookProps, "selectedTab"> {
  onDisplayAttributeChange: TableDisplayAttributeChangeHandler;
}

/**
 * A labelled button, Columns by default, that opens the table settings in
 * the context panel at the Table columns tab. With a columnSetModel, the
 * column picker there saves, renames and deletes column sets.
 */
export const TableColumnsAction = ({
  allowCreateCalculatedColumn,
  appearance = "transparent",
  children = "Columns",
  columnModel,
  columnSetModel,
  config,
  onDisplayAttributeChange,
  sentiment = "neutral",
  vuuTable,
  ...buttonProps
}: TableColumnsActionProps) => {
  const { showTabbedTableConfigPanel } = useTabbedTableConfigPanel({
    allowCreateCalculatedColumn,
    columnModel,
    columnSetModel,
    config,
    onDisplayAttributeChange,
    selectedTab: "table-columns",
    vuuTable,
  });

  return (
    <Button
      {...buttonProps}
      appearance={appearance}
      data-action="table-columns"
      onClick={() => showTabbedTableConfigPanel()}
      sentiment={sentiment}
    >
      {children}
    </Button>
  );
};
