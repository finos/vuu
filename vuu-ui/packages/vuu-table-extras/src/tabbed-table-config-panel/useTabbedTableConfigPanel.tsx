import { VuuTable } from "@vuu-ui/vuu-protocol-types";
import { TableProps } from "@vuu-ui/vuu-table";
import { useContextPanel } from "@vuu-ui/vuu-ui-controls";
import { useCallback, useRef } from "react";
import { TableSettingsPanelProps } from "../table-settings-panel/TableSettingsPanel";
import {
  TabbedTableConfigPanel,
  type TabbedTableConfigPanelProps,
  type TabbedTableConfigPanelTab,
} from "./TabbedTableConfigPanel";

export interface TabbedTableConfigPanelHookProps
  extends
    Pick<TabbedTableConfigPanelProps, "columnModel" | "columnSetModel">,
    Pick<TableSettingsPanelProps, "onDisplayAttributeChange">,
    Pick<TableProps, "config"> {
  /**
   * only required for calculated columns
   */
  vuuTable?: VuuTable;
  allowCreateCalculatedColumn?: boolean;
  /** The tab the panel opens on. Default: "table-settings". */
  selectedTab?: TabbedTableConfigPanelTab;
}

export const useTabbedTableConfigPanel = ({
  allowCreateCalculatedColumn,
  columnModel,
  columnSetModel,
  config,
  onDisplayAttributeChange,
  selectedTab,
  vuuTable,
}: TabbedTableConfigPanelHookProps) => {
  const showContextPanel = useContextPanel();
  //   const hideContextPanel = useHideContextPanel();
  const contextPanelShowing = useRef(false);

  const showTabbedTableConfigPanel = useCallback(
    (title = "Table settings") => {
      contextPanelShowing.current = true;
      showContextPanel(
        <TabbedTableConfigPanel
          allowCreateCalculatedColumn={allowCreateCalculatedColumn}
          columnModel={columnModel}
          columnSetModel={columnSetModel}
          config={config}
          onDisplayAttributeChange={onDisplayAttributeChange}
          selectedTab={selectedTab}
          vuuTable={vuuTable}
        />,
        title,
      );
    },
    [
      allowCreateCalculatedColumn,
      columnModel,
      columnSetModel,
      config,
      onDisplayAttributeChange,
      selectedTab,
      showContextPanel,
      vuuTable,
    ],
  );

  return {
    showTabbedTableConfigPanel,
  };
};
