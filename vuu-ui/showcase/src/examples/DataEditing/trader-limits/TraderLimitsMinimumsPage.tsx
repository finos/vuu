import { limitsModule } from "@vuu-ui/vuu-data-test";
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
import { useData } from "@vuu-ui/vuu-utils";
import { useState } from "react";
import { LimitMinimumsButton } from "./LimitMinimumsButton";
import { LimitsPageLayout } from "./LimitsPageLayout";
import { NextBusinessDayButton } from "./NextBusinessDayButton";
import { limitsImport, limitsTemplate } from "./trader-limits-config";
import { useLimitsColumns } from "./useLimitsColumns";
import { useLimitsDataSource } from "./useLimitsDataSource";
import { useSaveError } from "./useSaveError";

/** On local data, the number of Active limits the page starts with. */
const SEEDED_LIMIT_COUNT = 1000;

/**
 * As the Trader limits page, starting with limits in place, with the
 * minimum hard limits in the context panel, opened from the page header.
 * The server refuses a hard value below the minimum in effect for the
 * limit's entity and metric, as it is entered in a cell, the inline add row,
 * a bulk edit or an imported row, and saves no limit that breaks it. On
 * local data the limits table is given 1000 Active limits, if it holds none.
 */
export const TraderLimitsMinimumsPage = () => {
  const { isLocalData } = useData();
  // before the DataSource subscribes, so the table opens with every limit
  useState(() => {
    if (isLocalData) limitsModule.seedLimits(SEEDED_LIMIT_COUNT);
  });

  const dataSource = useLimitsDataSource();
  const [mode, setMode] = useState<EditableTableMode>("view");
  const { columnModel, tableConfig } = useLimitsColumns(mode);
  const saveError = useSaveError();

  return (
    <LimitsPageLayout headerEnd={<LimitMinimumsButton />}>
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
