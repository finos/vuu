import { ContextMenuProvider } from "@vuu-ui/vuu-context-menu";
import { FilterTable } from "@vuu-ui/vuu-datatable";
import {
  DataSourceStats,
  TabbedTableSettingsAction,
  TableFooter,
  TableFooterTray,
} from "@vuu-ui/vuu-table-extras";
import {
  useFilterTableFeature,
  type VuuFilterTableFeatureProps,
} from "./useFilterTableFeature";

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
        <div
          className={classBase}
          style={{ display: "flex", flexDirection: "column", height: "100%" }}
        >
          <FilterTable
            FilterBarProps={filterBarProps}
            TableProps={tableProps}
            style={{ flex: "1 1 auto" }}
          />
          <TableFooter>
            <DataSourceStats dataSource={tableProps.dataSource} />
            <TableFooterTray>
              <TabbedTableSettingsAction
                allowCreateCalculatedColumn
                columnModel={columnModel}
                config={tableProps.config}
                data-embedded
                onDisplayAttributeChange={onTableDisplayAttributeChange}
                vuuTable={tableSchema.table}
              />
            </TableFooterTray>
          </TableFooter>
        </div>
      </ContextPanelProvider>
    </ContextMenuProvider>
  );
};

export default VuuFilterTableFeature;
