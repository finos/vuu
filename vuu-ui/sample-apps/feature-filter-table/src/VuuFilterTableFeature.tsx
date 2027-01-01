import { ContextMenuProvider } from "@vuu-ui/vuu-context-menu";
import { FilterBar } from "@vuu-ui/vuu-filters";
import { Table } from "@vuu-ui/vuu-table";
import {
  ColumnSetPanel,
  type ColumnSetModel,
  ColumnSetTabs,
  DataSourceStats,
  TableFooter,
  TableFooterTray,
} from "@vuu-ui/vuu-table-extras";
import { ContextPanelProvider, useContextPanel } from "@vuu-ui/core";
import { IconButton } from "@vuu-ui/vuu-ui-controls";
import { DataSourceProvider } from "@vuu-ui/vuu-utils";
import type { CSSProperties } from "react";
import { AlsoApplied } from "./AlsoApplied";
import { PanelSettingsMenu } from "./PanelSettingsMenu";
import { RemoveLinkButton } from "./RemoveLinkButton";
import {
  useFilterTableFeature,
  type VuuFilterTableFeatureProps,
} from "./useFilterTableFeature";

import "./VuuFilterTableFeature.css";

const classBase = "vuuFilterTableFeature";

// Inline, as the filter bar and table read them as they first render: the
// filter bar keeps its height and the table takes the rest.
const layoutStyle = {
  "--vuuFilterBar-flex": "0 0 auto",
  "--vuuMeasuredContainer-flex": "1 1 auto",
  display: "flex",
  flexDirection: "column",
  height: "100%",
} as CSSProperties;

/** Opens the column sets, columns and quick filters in the context panel. */
const ColumnsAction = ({
  columnSetModel,
  title,
}: {
  columnSetModel: ColumnSetModel;
  title: string;
}) => {
  const showContextPanel = useContextPanel();
  return (
    <IconButton
      appearance="transparent"
      aria-label="Columns"
      data-action="table-columns"
      data-embedded
      icon="columns"
      onClick={() =>
        showContextPanel(
          <ColumnSetPanel columnSetModel={columnSetModel} quickFilters />,
          `Columns · ${title}`,
        )
      }
      sentiment="neutral"
    />
  );
};

const VuuFilterTableFeature = ({
  componentId,
  footerActions,
  getDefaultColumnConfig,
  tableSchema,
  title,
}: VuuFilterTableFeatureProps) => {
  const {
    alsoApplied,
    clearAlsoApplied,
    columnSetModel,
    displaySettings: { setSetting, settings },
    filterBarProps,
    filterColumns,
    filterCount,
    menuActionHandler,
    menuBuilder,
    onTableDisplayChange,
    tableConfig,
    tableProps,
  } = useFilterTableFeature({
    componentId,
    getDefaultColumnConfig,
    tableSchema,
    title,
  });
  const tableName = `${tableSchema.table.module}.${tableSchema.table.table}`;
  return (
    <ContextMenuProvider
      menuActionHandler={menuActionHandler}
      menuBuilder={menuBuilder}
    >
      <ContextPanelProvider>
        <PanelSettingsMenu
          filterCount={filterCount}
          onChange={setSetting}
          onDisplayAttributeChange={onTableDisplayChange}
          settings={settings}
          tableDisplayAttributes={tableConfig}
          tableSchema={tableSchema}
          title={tableName}
        />
        <DataSourceProvider dataSource={tableProps.dataSource}>
          <div className={classBase} style={layoutStyle}>
            <FilterBar
              {...filterBarProps}
              // Hidden, not unmounted, so the filters keep their values.
              style={settings.showFilterBar ? undefined : { display: "none" }}
            />
            {settings.showFilterBar && alsoApplied.length > 0 ? (
              <AlsoApplied
                columns={filterColumns}
                onClear={clearAlsoApplied}
                values={alsoApplied}
              />
            ) : null}
            <Table {...tableProps} height="auto" width="auto" />
            {settings.showFooter ? (
              <TableFooter className={`${classBase}-footer`}>
                <ColumnSetTabs
                  className={`${classBase}-columnSets`}
                  columnSetModel={columnSetModel}
                />
                <TableFooterTray>
                  <RemoveLinkButton dataSource={tableProps.dataSource} />
                  <DataSourceStats dataSource={tableProps.dataSource} />
                  <ColumnsAction
                    columnSetModel={columnSetModel}
                    title={tableName}
                  />
                  {footerActions}
                </TableFooterTray>
              </TableFooter>
            ) : null}
          </div>
        </DataSourceProvider>
      </ContextPanelProvider>
    </ContextMenuProvider>
  );
};

export default VuuFilterTableFeature;
