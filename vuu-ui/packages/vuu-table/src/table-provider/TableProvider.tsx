import type { MenuActionHandler } from "@vuu-ui/vuu-context-menu";
import type { DataSource } from "@vuu-ui/vuu-data-types";
import type { TableProps } from "../Table";
import type { ColumnDescriptor } from "@vuu-ui/vuu-table-types";
import { createContext, ReactNode, useContext, useMemo } from "react";
import type { ColumnMenuActionType } from "../column-menu/column-menu-utils";

export interface TableContextProps
  extends Pick<
    TableProps,
    "allowColumnAutoSize" | "dataSource" | "rowActionHandlers"
  > {
  menuActionHandler: MenuActionHandler<ColumnMenuActionType, ColumnDescriptor>;
}

const NullMenuActionHandler = (menuItemId: string) => {
  console.log(
    `[TableContext] no menu action handler installed (menuItemHandler invoked with ${menuItemId})`,
  );
  return false;
};
const NullDataSource = {} as DataSource;

export const TableContext = createContext<TableContextProps>({
  dataSource: NullDataSource,
  menuActionHandler: NullMenuActionHandler,
});

export const TableProvider = ({
  allowColumnAutoSize,
  children,
  dataSource,
  menuActionHandler,
  rowActionHandlers,
}: TableContextProps & {
  children: ReactNode;
}) => {
  // Every header cell reads this context, a new value re-renders all of them
  const value = useMemo(
    () => ({
      allowColumnAutoSize,
      dataSource,
      menuActionHandler,
      rowActionHandlers,
    }),
    [allowColumnAutoSize, dataSource, menuActionHandler, rowActionHandlers],
  );
  return (
    <TableContext.Provider value={value}>{children}</TableContext.Provider>
  );
};

export function useTableContext(throwIfNoDataSource = false) {
  const { allowColumnAutoSize, dataSource, menuActionHandler } =
    useContext(TableContext);
  if (
    dataSource === NullDataSource &&
    menuActionHandler == NullMenuActionHandler &&
    throwIfNoDataSource
  ) {
    throw Error(`[TableProvider] no DataSourceProvider has been declared`);
  } else {
    return {
      allowColumnAutoSize,
      dataSource,
      menuActionHandler,
    };
  }
}

export const useRowAction = (actionId: string) => {
  const { rowActionHandlers } = useContext(TableContext);
  if (rowActionHandlers?.[actionId]) {
    return rowActionHandlers[actionId];
  } else {
    throw Error(
      `[TableProvider] useRowAction, no action configured #${actionId}`,
    );
  }
};
