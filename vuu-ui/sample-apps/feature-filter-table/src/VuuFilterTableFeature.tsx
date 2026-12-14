import { Button } from "@salt-ds/core";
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
import { ContextPanelProvider, useContextPanel } from "@vuu-ui/vuu-ui-controls";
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
}: {
  columnSetModel: ColumnSetModel;
}) => {
  const showContextPanel = useContextPanel();
  return (
    <Button
      appearance="transparent"
      data-action="table-columns"
      data-embedded
      onClick={() =>
        showContextPanel(
          <ColumnSetPanel columnSetModel={columnSetModel} quickFilters />,
          "Columns",
        )
      }
      sentiment="neutral"
    >
      Columns
    </Button>
  );
};

const VuuFilterTableFeature = ({
  componentId,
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
    tableProps,
  } = useFilterTableFeature({ componentId, tableSchema, title });
  return (
    <ContextMenuProvider
      menuActionHandler={menuActionHandler}
      menuBuilder={menuBuilder}
    >
      <ContextPanelProvider>
        <PanelSettingsMenu
          filterCount={filterCount}
          onChange={setSetting}
          settings={settings}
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
                  <ColumnsAction columnSetModel={columnSetModel} />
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
