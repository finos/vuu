import {
  ColumnPickerAction,
  DataSourceStats,
  EditableTable,
  EditableTableContainer,
  EditableTableFooter,
  type EditableTableMode,
  EditableTableToolbar,
  TableEditorImportButton,
  TableEditorModeToggle,
  TableEditorTemplateButton,
  TableFooterTray,
} from "@vuu-ui/vuu-table-extras";
import { useState } from "react";
import { EmptyStatus } from "./EmptyStatus";
import { LimitsPageLayout } from "./LimitsPageLayout";
import { NextBusinessDayButton } from "./NextBusinessDayButton";
import { limitsImport, limitsTemplate } from "./trader-limits-config";
import { useLimitsColumns } from "./useLimitsColumns";
import { useLimitsDataSource } from "./useLimitsDataSource";
import { useSaveError } from "./useSaveError";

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
 * The View/Edit toggle is in the table's toolbar. The page holds the mode, so
 * it can show the columns of each mode, and the empty state in View mode.
 */
export const TraderLimitsPage = () => {
  const dataSource = useLimitsDataSource();
  const [mode, setMode] = useState<EditableTableMode>("view");
  const { columnModel, tableConfig } = useLimitsColumns(mode);
  const saveError = useSaveError();

  return (
    <LimitsPageLayout>
      {saveError.banner}
      <EditableTableContainer
        allowDelete
        csvImport={limitsImport}
        csvTemplate={limitsTemplate}
        dataSource={dataSource}
        {...saveError.handlers}
        mode={mode}
        onModeChange={setMode}
      >
        <EditableTableToolbar>
          <TableEditorModeToggle />
          <div className="TraderLimits-toolbarSpacer" />
          <NextBusinessDayButton />
          <TableEditorTemplateButton />
          <TableEditorImportButton />
        </EditableTableToolbar>
        <EditableTable
          EmptyDisplay={mode === "view" ? EmptyStatus : undefined}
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
    </LimitsPageLayout>
  );
};
