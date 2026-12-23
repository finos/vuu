import {
  ColumnPickerAction,
  type ConfirmSubmitOptions,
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

/** The Submit changes Prompt, which shows the changed limits. */
const CONFIRM_SUBMIT: ConfirmSubmitOptions = { entityName: "limit" };

/**
 * Limit definitions, asking before Save submits changes, in a Prompt that
 * shows the changed limits, read only (`confirmSubmit`), and before Cancel
 * discards unsaved changes (`confirmDiscard`).
 */
export const TraderLimitsConfirmPromptsPage = () => {
  const dataSource = useLimitsDataSource();
  const [mode, setMode] = useState<EditableTableMode>("view");
  const { columnModel, tableConfig } = useLimitsColumns(mode);
  const saveError = useSaveError();

  return (
    <LimitsPageLayout>
      {saveError.banner}
      <EditableTableContainer
        allowDelete
        confirmDiscard
        confirmSubmit={CONFIRM_SUBMIT}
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
