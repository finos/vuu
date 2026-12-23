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
import {
  getFixedLimitValues,
  limitsImport,
  limitsTemplate,
} from "./trader-limits-config";
import { useLimitsColumns } from "./useLimitsColumns";
import { useLimitsDataSource } from "./useLimitsDataSource";
import { useSaveError } from "./useSaveError";

/**
 * The values every new limit is given, for a first release that supports one
 * metric: the metric, and the period too, as the metric allows only one.
 * `rowDefaults` gives them to new rows, and `useLimitsColumns` makes the
 * columns they name read only.
 */
const ONE_METRIC = getFixedLimitValues("Max order quantity");

/**
 * Limit definitions, for a first release that supports one metric: every new
 * limit is for Max order quantity, Per order. The Metric and Period columns
 * stay, in the inline add row and the table, showing those values, but they
 * cannot be entered and Tab passes over them.
 */
export const TraderLimitsOneMetricPage = () => {
  const dataSource = useLimitsDataSource();
  const [mode, setMode] = useState<EditableTableMode>("view");
  const { columnModel, tableConfig } = useLimitsColumns(mode, ONE_METRIC);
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
        rowDefaults={ONE_METRIC}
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
