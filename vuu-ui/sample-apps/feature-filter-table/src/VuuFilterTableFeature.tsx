import { ContextMenuProvider } from "@vuu-ui/vuu-context-menu";
import { FilterTable } from "@vuu-ui/vuu-datatable";
import {
  ColumnSetTabs,
  DataSourceStats,
  TableColumnsAction,
  TableFooter,
  TableFooterTray,
} from "@vuu-ui/vuu-table-extras";
import {
  useFilterTableFeature,
  type VuuFilterTableFeatureProps,
} from "./useFilterTableFeature";

import { PanelSettingsMenu } from "./PanelSettingsMenu";

import "./VuuFilterTableFeature.css";
import { ContextPanelProvider } from "@vuu-ui/vuu-ui-controls";

const classBase = "vuuFilterTableFeature";

const VuuFilterTableFeature = ({
  componentId,
  tableSchema,
  title,
}: VuuFilterTableFeatureProps) => {
  const {
    columnModel,
    columnSetModel,
    displaySettings: { setSetting, settings },
    filterCount,
    menuBuilder,
    filterBarProps,
    menuActionHandler,
    onTableDisplayAttributeChange,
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
        <div
          className={classBase}
          style={{ display: "flex", flexDirection: "column", height: "100%" }}
        >
          <FilterTable
            FilterBarProps={
              settings.showFilterBar
                ? filterBarProps
                : // Hidden, not unmounted, so the filters keep their values.
                  { ...filterBarProps, style: { display: "none" } }
            }
            TableProps={tableProps}
            style={{ flex: "1 1 auto" }}
          />
          {settings.showFooter ? (
            <TableFooter>
              <ColumnSetTabs
                className={`${classBase}-columnSets`}
                columnSetModel={columnSetModel}
              />
              <TableFooterTray>
                <DataSourceStats dataSource={tableProps.dataSource} />
                <TableColumnsAction
                  allowCreateCalculatedColumn
                  columnModel={columnModel}
                  columnSetModel={columnSetModel}
                  config={tableProps.config}
                  data-embedded
                  onDisplayAttributeChange={onTableDisplayAttributeChange}
                  vuuTable={tableSchema.table}
                />
              </TableFooterTray>
            </TableFooter>
          ) : null}
        </div>
      </ContextPanelProvider>
    </ContextMenuProvider>
  );
};

export default VuuFilterTableFeature;
