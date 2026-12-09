import { Button, Text } from "@salt-ds/core";
import { ContextPanel, type ContextPanelProps } from "@vuu-ui/vuu-shell";
import {
  ColumnPickerAction,
  DataSourceStats,
  type ConfirmSubmitOptions,
  EditableTableContainer,
  EditableTableFooter,
  type EditableTableMode,
  exportCsvTemplate,
  TableEditorModeToggle,
  EditableTable,
  EditableTableToolbar,
  TableFooterTray,
} from "@vuu-ui/vuu-table-extras";
import {
  ContextPanelProvider,
  type ShowContextPanel,
} from "@vuu-ui/vuu-ui-controls";
import { useData, VuuShellLocation } from "@vuu-ui/vuu-utils";
import { isValidElement, useCallback, useMemo, useState } from "react";
import { EmptyStatusActions, TraderLimitsEmptyStatus } from "./EmptyStatus";
import {
  getFixedLimitValues,
  LIMIT_DEFINITIONS_TABLE,
  limitColumnNames,
  limitsSessionConfig,
  limitsTemplateOverrides,
} from "./trader-limits-config";
import { useLimitsColumns } from "./useLimitsColumns";
import { useLimitsImport } from "./useLimitsImport";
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
  const { chooseFile, importElements } = useLimitsImport(dataSource);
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

  const downloadTemplate = useCallback(() => {
    exportCsvTemplate(dataSource, {
      filename: "limits-template.csv",
      overrides: limitsTemplateOverrides,
      onError: (err) => console.error(err.message),
    });
  }, [dataSource]);

  const emptyStatusActions = useMemo(
    () => ({ onDownloadTemplate: downloadTemplate, onImport: chooseFile }),
    [chooseFile, downloadTemplate],
  );

  return (
    <EmptyStatusActions.Provider value={emptyStatusActions}>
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
                <Button disabled={!isViewMode} onClick={downloadTemplate}>
                  Download
                </Button>
                <Button disabled={!isViewMode} onClick={chooseFile}>
                  Import
                </Button>
              </EditableTableToolbar>
              <EditableTable
                EmptyDisplay={isViewMode ? TraderLimitsEmptyStatus : undefined}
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
            {importElements}
          </div>
          <ContextPanel
            {...contextPanelProps}
            id={VuuShellLocation.ContextPanel}
          />
        </div>
      </ContextPanelProvider>
    </EmptyStatusActions.Provider>
  );
};
