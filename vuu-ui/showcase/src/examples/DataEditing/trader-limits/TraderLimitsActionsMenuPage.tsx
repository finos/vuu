import {
  ColumnPickerAction,
  DataSourceStats,
  EditableTable,
  EditableTableContainer,
  EditableTableFooter,
  type EditableTableMode,
  EditableTableToolbar,
  TableEditorModeToggle,
  TableFooterTray,
} from "@vuu-ui/vuu-table-extras";
import { useState } from "react";
import { LimitsActionsMenu, LimitsEmptyStatus } from "./LimitsActions";
import { LimitsPageLayout } from "./LimitsPageLayout";
import { NextBusinessDayButton } from "./NextBusinessDayButton";
import { limitsImport, limitsTemplate } from "./trader-limits-config";
import { useLimitsColumns } from "./useLimitsColumns";
import { useLimitsDataSource } from "./useLimitsDataSource";
import { useSaveError } from "./useSaveError";

/**
 * Limit definitions, with Import limits, Export limits and Download template
 * in an Actions menu, and Download template and Import limits in the empty
 * state, in place of the ready-made template and import buttons. The menu and
 * the empty state call `importItems` and `downloadTemplate` from
 * `useTableEditor`, which the EditableTableContainer provides as configured
 * by its `csvImport` and `csvTemplate`. Export limits calls `useCsvExport`.
 */
export const TraderLimitsActionsMenuPage = () => {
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
          <LimitsActionsMenu tableConfig={tableConfig} />
        </EditableTableToolbar>
        <EditableTable
          EmptyDisplay={mode === "view" ? LimitsEmptyStatus : undefined}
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
