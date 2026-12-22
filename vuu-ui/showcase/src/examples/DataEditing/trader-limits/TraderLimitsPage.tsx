import { Button, Text } from "@salt-ds/core";
import {
  ContextPanel,
  type ContextPanelProps,
  ContextPanelProvider,
  type ShowContextPanel,
} from "@vuu-ui/core";
import {
  ColumnPickerAction,
  DataSourceStats,
  type ConfirmSubmitOptions,
  EditableTableContainer,
  EditableTableFooter,
  type EditableTableMode,
  TableEditorModeToggle,
  EditableTable,
  EditableTableToolbar,
  TableEditorImportButton,
  TableEditorTemplateButton,
  TableFooterTray,
} from "@vuu-ui/vuu-table-extras";
import { useData, VuuShellLocation } from "@vuu-ui/vuu-utils";
import { isValidElement, useCallback, useMemo, useState } from "react";
import { EmptyStatus } from "./EmptyStatus";
import { LimitsActionsMenu, LimitsEmptyStatus } from "./LimitsActions";
import {
  getFixedLimitValues,
  LIMIT_DEFINITIONS_TABLE,
  limitColumnNames,
  limitsSessionConfig,
  limitsImport,
  limitsTemplate,
} from "./trader-limits-config";
import { useLimitsColumns } from "./useLimitsColumns";
import {
  activatePendingLimits,
  useNextBusinessDay,
} from "./useNextBusinessDay";
import { useSaveError } from "./useSaveError";

import "./TraderLimits.css";

/** The Submit changes Prompt, which shows the changed limits. */
const CONFIRM_SUBMIT: ConfirmSubmitOptions = { entityName: "limit" };

export interface TraderLimitsPageProps {
  /**
   * Offer Import, Export and Download template in an Actions menu, and in
   * the empty state, calling the EditableTableContainer's `importItems` and
   * `downloadTemplate`, instead of the ready-made buttons.
   */
  actionsMenu?: boolean;
  /**
   * Ask before saving, in a Prompt that shows the changed limits, and before
   * discarding unsaved changes. Without it, Save saves and Cancel discards.
   */
  confirmPrompts?: boolean;
  /**
   * The metric of every new limit, for a release that supports one metric.
   * The Metric column shows it, but it cannot be entered. When the metric
   * allows only one period, Period is fixed too.
   */
  fixedMetric?: string;
  /**
   * Show a button that simulates the start of the next business day, when
   * Pending limits become Active.
   */
  showNextBusinessDay?: boolean;
}

/**
 * Limit definitions, one row per limit. A new limit, or a change to an
 * Active limit, is Pending until the next business day, when it becomes
 * Active.
 *
 * - Edit mode: add limits with the inline add row, change the thresholds,
 *   currency, dates and owner of a limit, delete limits. Changes are saved
 *   as Pending on Save.
 * - Download a CSV template, fill it in and Import it.
 * - The column picker, from the footer, opens in the context panel.
 *
 * The View/Edit toggle is in the table's toolbar. The page holds the mode and
 * passes it to the EditableTableContainer, so it can disable buttons while
 * editing.
 */
export const TraderLimitsPage = ({
  actionsMenu = false,
  confirmPrompts = false,
  fixedMetric,
  showNextBusinessDay = false,
}: TraderLimitsPageProps) => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: limitColumnNames,
        session: limitsSessionConfig,
        table: LIMIT_DEFINITIONS_TABLE,
      }),
    [VuuDataSource],
  );
  const canActivatePending = useNextBusinessDay();
  const [mode, setMode] = useState<EditableTableMode>("view");
  const saveError = useSaveError();

  const [contextPanelProps, setContextPanelProps] = useState<
    ContextPanelProps | undefined
  >(undefined);
  const showContextPanel = useCallback<ShowContextPanel>((content, title) => {
    if (isValidElement(content)) {
      setContextPanelProps({ content, expanded: true, title });
    }
  }, []);
  const hideContextPanel = useCallback(() => {
    setContextPanelProps(undefined);
  }, []);

  const isViewMode = mode === "view";
  const fixedValues = useMemo(
    () => getFixedLimitValues(fixedMetric),
    [fixedMetric],
  );
  const { columnModel, tableConfig } = useLimitsColumns(mode, fixedValues);

  return (
    <ContextPanelProvider
      hideContextPanel={hideContextPanel}
      showContextPanel={showContextPanel}
    >
      <div className="TraderLimits">
        <div className="TraderLimits-main">
          <div className="TraderLimits-header">
            <Text styleAs="h2">Limits</Text>
          </div>
          {saveError.banner}
          <EditableTableContainer
            allowDelete
            confirmDiscard={confirmPrompts}
            confirmSubmit={confirmPrompts ? CONFIRM_SUBMIT : false}
            csvImport={limitsImport}
            csvTemplate={limitsTemplate}
            dataSource={dataSource}
            {...saveError.handlers}
            mode={mode}
            onModeChange={setMode}
            rowDefaults={fixedValues}
          >
            <EditableTableToolbar>
              <TableEditorModeToggle />
              <div className="TraderLimits-toolbarSpacer" />
              {showNextBusinessDay && canActivatePending ? (
                <Button
                  data-testid="next-business-day"
                  disabled={!isViewMode}
                  onClick={activatePendingLimits}
                >
                  Next business day
                </Button>
              ) : null}
              {actionsMenu ? (
                <LimitsActionsMenu tableConfig={tableConfig} />
              ) : (
                <>
                  <TableEditorTemplateButton />
                  <TableEditorImportButton />
                </>
              )}
            </EditableTableToolbar>
            <EditableTable
              EmptyDisplay={
                isViewMode
                  ? actionsMenu
                    ? LimitsEmptyStatus
                    : EmptyStatus
                  : undefined
              }
              className="TraderLimits-table"
              config={tableConfig}
              showColumnHeadersWhenEmpty
              showInlineAddRow
              undoColumn
            />
            <EditableTableFooter>
              <DataSourceStats dataSource={dataSource} />
              <TableFooterTray>
                <ColumnPickerAction columnModel={columnModel} />
              </TableFooterTray>
            </EditableTableFooter>
          </EditableTableContainer>
        </div>
        <ContextPanel
          {...contextPanelProps}
          id={VuuShellLocation.ContextPanel}
        />
      </div>
    </ContextPanelProvider>
  );
};
