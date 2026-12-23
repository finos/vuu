import {
  DataEditingModeProvider,
  EditModeToggle,
  useDataEditing,
} from "@vuu-ui/vuu-data-editing";
import {
  ColumnPickerAction,
  DataSourceStats,
  EditableTable,
  EditableTableContainer,
  EditableTableFooter,
  EditableTableToolbar,
  TableEditorImportButton,
  TableEditorTemplateButton,
  TableFooterTray,
} from "@vuu-ui/vuu-table-extras";
import { EmptyStatus } from "./EmptyStatus";
import { LimitsPageLayout } from "./LimitsPageLayout";
import { NextBusinessDayButton } from "./NextBusinessDayButton";
import { limitsImport, limitsTemplate } from "./trader-limits-config";
import { useLimitsColumns } from "./useLimitsColumns";
import { useLimitsDataSource } from "./useLimitsDataSource";
import { useSaveError } from "./useSaveError";

/**
 * Limit definitions, with the View/Edit toggle in the page header, outside
 * the EditableTableContainer. A DataEditingModeProvider around the page holds
 * the mode. The toggle and the EditableTableContainer both use it, and the
 * page reads it with `useDataEditing`.
 */
export const TraderLimitsHeaderTogglePage = () => (
  <DataEditingModeProvider>
    <LimitsWithHeaderToggle />
  </DataEditingModeProvider>
);

/** Within the DataEditingModeProvider, so it can read the mode. */
const LimitsWithHeaderToggle = () => {
  const dataSource = useLimitsDataSource();
  const { mode } = useDataEditing("TraderLimitsHeaderTogglePage");
  const { columnModel, tableConfig } = useLimitsColumns(mode);
  const saveError = useSaveError();

  return (
    <LimitsPageLayout headerEnd={<EditModeToggle />}>
      {saveError.banner}
      <EditableTableContainer
        allowDelete
        csvImport={limitsImport}
        csvTemplate={limitsTemplate}
        dataSource={dataSource}
        {...saveError.handlers}
      >
        <EditableTableToolbar>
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
