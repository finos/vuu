import { ContextMenuProvider } from "@vuu-ui/vuu-context-menu";
import { FilterTable } from "@vuu-ui/vuu-datatable";
import { FlexboxLayout } from "@vuu-ui/vuu-layout";
import {
  DataSourceStats,
  TabbedTableSettingsAction,
  TableFooter,
  TableFooterTray,
} from "@vuu-ui/vuu-table-extras";
import type { FilterTableFeatureProps } from "@vuu-ui/vuu-utils";
import { useFilterTableFeature } from "./useFilterTableFeature";
import { ContextPanelProvider } from "@vuu-ui/vuu-ui-controls";

import "./VuuFilterTableFeature.css";
import { DataEditingProvider } from "@vuu-ui/vuu-data-editing";

const classBase = "vuuFilterTableFeature";

const VuuFilterTableFeature = ({ tableSchema }: FilterTableFeatureProps) => {
  const {
    columnModel,
    editSession,
    menuBuilder,
    filterBarProps,
    menuActionHandler,
    onTableDisplayAttributeChange,
    tableProps,
  } = useFilterTableFeature({ tableSchema });
  return tableProps.dataSource ? (
    <ContextMenuProvider
      menuActionHandler={menuActionHandler}
      menuBuilder={menuBuilder}
    >
      <ContextPanelProvider>
        <FlexboxLayout
          className={classBase}
          style={{ flexDirection: "column", height: "100%" }}
        >
          <DataEditingProvider editSession={editSession}>
            <FilterTable
              FilterBarProps={filterBarProps}
              TableProps={tableProps}
              style={{ flex: "1 1 auto" }}
            />
          </DataEditingProvider>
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
        </FlexboxLayout>
      </ContextPanelProvider>
    </ContextMenuProvider>
  ) : null;
};

export default VuuFilterTableFeature;
