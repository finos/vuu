import {
  SidePanel,
  SidePanelCloseButton,
  SidePanelContent,
  SidePanelHeader,
  SidePanelProvider,
  SidePanelTitle,
} from "@salt-ds/core";
import { useData } from "@vuu-ui/core";
import { getSchema, LocalDataSourceProvider } from "@vuu-ui/vuu-data-test";
import type { TableSchema } from "@vuu-ui/vuu-data-types";
import { Table } from "@vuu-ui/vuu-table";
import type {
  ColumnLayout,
  TableConfig,
  TableRowSelectHandler,
} from "@vuu-ui/vuu-table-types";
import { SplitPane, type SplitterMovedHandler } from "@vuu-ui/vuu-ui-controls";
import { toColumnName } from "@vuu-ui/vuu-utils";
import { useCallback, useMemo, useState } from "react";

const parentSchema = getSchema("parentOrders");
const childSchema = getSchema("childOrders");

const useOrderDataSources = () => {
  const { VuuDataSource } = useData();

  return useMemo(
    () => ({
      childOrders: new VuuDataSource({
        columns: childSchema.columns.map(toColumnName),
        table: childSchema.table,
      }),
      parentOrders: new VuuDataSource({
        // selecting any parent order leaves something in the side panel
        baseFilterSpec: { filter: "childCount > 0" },
        columns: parentSchema.columns.map(toColumnName),
        table: parentSchema.table,
      }),
    }),
    [VuuDataSource],
  );
};

const pickColumns = ({ columns }: TableSchema, columnNames: string[]) =>
  columns.filter(({ name }) => columnNames.includes(name));

const parentColumns = ["id", "ric", "side", "quantity", "algo", "status"];

// These fit the side panel at its initial width, without scrolling
const childColumns = ["id", "quantity", "filledQty", "status"];

interface TableInSidePanelTemplateProps {
  columnLayout: ColumnLayout;
}

const TableInSidePanelTemplate = ({
  columnLayout,
}: TableInSidePanelTemplateProps) => {
  const [open, setOpen] = useState(false);
  // The panel reopens at the width the user left it
  const [panelWidth, setPanelWidth] = useState(460);

  const handleSplitterMoved = useCallback<SplitterMovedHandler>(
    ([, width]) => setPanelWidth(width),
    [],
  );

  const { childOrders, parentOrders } = useOrderDataSources();

  const handleSelect = useCallback<TableRowSelectHandler>(
    (row) => {
      // When deselected, the filter stays, so that the child orders are still
      // shown while the panel closes.
      if (row) {
        childOrders.filter = { filter: `parentOrderId = "${row.id}"` };
      }
      setOpen(row !== null);
    },
    [childOrders],
  );

  // Called when the panel's own close button is used. Clearing the selection
  // means the panel is open only while a row is selected.
  const handleOpenChange = useCallback(
    (isOpen: boolean) => {
      setOpen(isOpen);
      if (!isOpen) {
        parentOrders.select?.({ type: "DESELECT_ALL" });
      }
    },
    [parentOrders],
  );

  const [parentConfig, childConfig] = useMemo<
    [TableConfig, TableConfig]
  >(() => {
    const options = { columnLayout, rowSeparators: true, zebraStripes: true };
    return [
      { ...options, columns: pickColumns(parentSchema, parentColumns) },
      { ...options, columns: pickColumns(childSchema, childColumns) },
    ];
  }, [columnLayout]);

  return (
    <SidePanelProvider onOpenChange={handleOpenChange} open={open}>
      <style>{`
        .TableInSidePanel {
          height: 100vh;
          .TableInSidePanel-main {
            flex: 1;
            min-width: 200px;
          }
          .TableInSidePanel-side {
            min-width: 200px;
            width: ${panelWidth}px;
          }
        }
      `}</style>
      <SplitPane
        className="TableInSidePanel"
        onSplitterMoved={handleSplitterMoved}
      >
        <div className="TableInSidePanel-main">
          <Table
            config={parentConfig}
            data-testid="main-table"
            dataSource={parentOrders}
            height="100%"
            onSelect={handleSelect}
            selectionModel="single"
            width="100%"
          />
        </div>
        <SidePanel className="TableInSidePanel-side" data-testid="side-panel">
          <SidePanelHeader>
            <SidePanelTitle>Child orders</SidePanelTitle>
            <SidePanelCloseButton />
          </SidePanelHeader>
          <SidePanelContent>
            <Table
              config={childConfig}
              data-testid="side-table"
              dataSource={childOrders}
              height="100%"
              width="100%"
            />
          </SidePanelContent>
        </SidePanel>
      </SplitPane>
    </SidePanelProvider>
  );
};

/** Columns keep their width, a table scrolls only when it's too narrow for them */
export const TableInSidePanel = () => (
  <LocalDataSourceProvider>
    <TableInSidePanelTemplate columnLayout="static" />
  </LocalDataSourceProvider>
);

/** Columns are resized to fill the table */
export const TableInSidePanelFitColumns = () => (
  <LocalDataSourceProvider>
    <TableInSidePanelTemplate columnLayout="fit" />
  </LocalDataSourceProvider>
);
