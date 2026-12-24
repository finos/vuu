import { limitsModule } from "@vuu-ui/vuu-data-test";
import { useSavedFilters } from "@vuu-ui/vuu-filters";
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
import { useEffect, useState } from "react";
import { LimitsFilterToggleButton } from "./LimitsFilterToggleButton";
import { LimitsPageLayout } from "./LimitsPageLayout";
import { NextBusinessDayButton } from "./NextBusinessDayButton";
import { limitsImport, limitsTemplate } from "./trader-limits-config";
import { useLimitsColumns } from "./useLimitsColumns";
import { useLimitsDataSource } from "./useLimitsDataSource";
import { useSaveError } from "./useSaveError";

/** On local data, the number of Active limits the page starts with. */
const SEEDED_LIMIT_COUNT = 1000;

/**
 * As the Trader limits page, starting with limits in place, and with
 * filters. On local data the limits table is given 1000 Active limits, if it
 * holds none. The FilterToggleButton in the toolbar shows the current
 * filter, and opens or closes a TabbedFilterContainer in the context panel.
 * The current filter, held by the FilterProvider around the page, is applied
 * to the table's DataSource, and followed by the edit session in Edit mode.
 */
export const TraderLimitsFiltersPage = () => {
  const { isLocalData } = useData();
  // before the DataSource subscribes, so the table opens with every limit
  useState(() => {
    if (isLocalData) limitsModule.seedLimits(SEEDED_LIMIT_COUNT);
  });

  const dataSource = useLimitsDataSource();
  const [mode, setMode] = useState<EditableTableMode>("view");
  const { columnModel, tableConfig } = useLimitsColumns(mode);
  const saveError = useSaveError();

  const { currentFilter } = useSavedFilters();
  useEffect(() => {
    if (currentFilter.filter !== null) {
      dataSource.setFilter?.(currentFilter.filter);
    } else {
      dataSource.clearFilter?.();
    }
  }, [currentFilter, dataSource]);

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
          <LimitsFilterToggleButton dataSource={dataSource} />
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
