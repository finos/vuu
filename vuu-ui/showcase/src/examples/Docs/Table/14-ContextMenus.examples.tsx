import {
  ContextMenuProvider,
  type MenuActionHandler,
  type MenuBuilder,
} from "@vuu-ui/vuu-context-menu";
import type { DataSource } from "@vuu-ui/vuu-data-types";
import { Table } from "@vuu-ui/vuu-table";
import type {
  TableConfig,
  TableContextMenuDef,
  TableContextMenuOptions,
  TableMenuLocation,
} from "@vuu-ui/vuu-table-types";
import { useMemo, useState } from "react";
import { stockColumns, useStockDataSource } from "./sample-data";

const config: TableConfig = {
  columns: stockColumns.slice(0, 6),
  rowSeparators: true,
};

const buildMenu: MenuBuilder<TableMenuLocation, TableContextMenuOptions> = (
  _location,
  options,
) => {
  const { column, dataRow } = options;
  const { name, label = name } = column;
  return [
    { id: "copy-value", label: `Copy ${label}`, options },
    {
      label: "Sort",
      children: [
        { id: "sort-asc", label: "Ascending", options },
        { id: "sort-desc", label: "Descending", options },
      ],
    },
    {
      dividerBefore: true,
      disabled: dataRow.sector !== "Technology",
      id: "open-research",
      label: "Open tech research",
      options,
    },
  ];
};

const useStockMenu = (
  dataSource: DataSource,
  onAction: (message: string) => void,
): TableContextMenuDef =>
  useMemo(() => {
    const menuActionHandler: MenuActionHandler = (menuItemId, options) => {
      const { column, dataRow } = options as TableContextMenuOptions;
      switch (menuItemId) {
        case "copy-value":
          navigator.clipboard.writeText(`${dataRow[column.name]}`);
          onAction(`Copied ${dataRow[column.name]}`);
          return true;
        case "sort-asc":
        case "sort-desc":
          dataSource.sort = {
            sortDefs: [
              {
                column: column.name,
                sortType: menuItemId === "sort-asc" ? "A" : "D",
              },
            ],
          };
          onAction(`Sorted by ${column.label}`);
          return true;
        case "open-research":
          onAction(`Research for ${dataRow.name}`);
          return true;
        default:
          return false;
      }
    };
    return { menuActionHandler, menuBuilder: buildMenu };
  }, [dataSource, onAction]);

export const TableContextMenu = () => {
  const dataSource = useStockDataSource();
  const [message, setMessage] = useState("Right-click a cell");
  const menuProps = useStockMenu(dataSource, setMessage);

  return (
    <ContextMenuProvider {...menuProps}>
      <Table config={config} dataSource={dataSource} height={300} width={620} />
      <div aria-live="polite">{message}</div>
    </ContextMenuProvider>
  );
};
