// biome-ignore-all lint/complexity/noCommaOperator: menu handlers apply the change, then return true to mark it handled
import { MenuActionHandler } from "@vuu-ui/vuu-context-menu";
import { Filter } from "@vuu-ui/vuu-filter-types";
import { VuuFilter } from "@vuu-ui/vuu-protocol-types";
import {
  ColumnDescriptor,
  ColumnDisplayAction,
  RuntimeColumnDescriptor,
} from "@vuu-ui/vuu-table-types";
import {
  addGroupColumn,
  addSortColumn,
  AggregationType,
  logUnhandledMessage,
  removeGroupColumn,
  setAggregations,
  setSortColumn,
} from "@vuu-ui/vuu-utils";
import { ColumnMenuActionType } from "./column-menu-utils";
import { DataSource } from "@vuu-ui/vuu-data-types";
import { useCallback } from "react";

export interface ContextMenuOptions {
  column?: RuntimeColumnDescriptor;
  filter?: Filter;
  sort?: VuuFilter;
}
export interface ContextMenuHookProps {
  dataSource: DataSource;
  onColumnDisplayAction?: (action: ColumnDisplayAction) => void;
}

const { Average, Count, Distinct, High, Low, Sum } = AggregationType;

export const useColumnActions = ({
  dataSource,
  onColumnDisplayAction,
}: ContextMenuHookProps) => {
  /** return {boolean} used by caller to determine whether to forward to additional installed context menu handlers */
  const handleContextMenuAction = useCallback<
    MenuActionHandler<ColumnMenuActionType, ColumnDescriptor>
  >((columnMenuActionType, column): boolean => {
    if (column && dataSource) {
      // prettier-ignore
      switch(columnMenuActionType){
        // 1) DataSource operations ...
        case "sort-asc":
          return (
            (dataSource.sort = setSortColumn(dataSource.sort, column, "A")),
            true
          );
        case "sort-dsc":
          return (
            (dataSource.sort = setSortColumn(dataSource.sort, column, "D")),
            true
          );
        case "remove-sort":
          return (dataSource.sort = { sortDefs: [] }), true;
        case "sort-add-asc":
          return (
            (dataSource.sort = addSortColumn(dataSource.sort, column, "A")),
            true
          );
        case "sort-add-dsc":
          return (
            (dataSource.sort = addSortColumn(dataSource.sort, column, "D")),
            true
          );
        case "group-column":
          return (dataSource.groupBy = [column.name]), true;
        case "add-to-group":
          return (
            (dataSource.groupBy = addGroupColumn(
              dataSource.groupBy ?? [],
              column,
            )),
            true
          );
        case "remove-group":
          return (dataSource.groupBy = []), true;
        case "remove-from-group":
          return (
            (dataSource.groupBy = removeGroupColumn(
              dataSource.groupBy ?? [],
              column,
            )),
            true
          );
        case "remove-column": {
          dataSource.columns = dataSource.columns.filter(
            (name) => name !== column.name,
          );
          onColumnDisplayAction?.({ type: "removeColumn", column });
          return true;
        }
        case "agg-avg":
          return (
            (dataSource.aggregations = setAggregations(
              dataSource.aggregations,
              column,
              Average,
            )),
            true
          );
        case "agg-high":
          return (
            (dataSource.aggregations = setAggregations(
              dataSource.aggregations,
              column,
              High,
            )),
            true
          );
        case "agg-low":
          return (
            (dataSource.aggregations = setAggregations(
              dataSource.aggregations,
              column,
              Low,
            )),
            true
          );
        case "agg-count":
          return (
            (dataSource.aggregations = setAggregations(
              dataSource.aggregations,
              column,
              Count,
            )),
            true
          );
        case "agg-distinct":
          return (
            (dataSource.aggregations = setAggregations(
              dataSource.aggregations,
              column,
              Distinct,
            )),
            true
          );
        case "agg-sum":
          return (
            (dataSource.aggregations = setAggregations(
              dataSource.aggregations,
              column,
              Sum,
            )),
            true
          );
        // 2) Column display options ...
        case "hide-column":
          return onColumnDisplayAction?.({ type: "hideColumn", column }), true;
        case "pin-column-left":
          return (
            onColumnDisplayAction?.({ type: "pinColumn", column, pin: "left" }),
            true
          );
        case "pin-column-right":
          return (
            onColumnDisplayAction?.({
              type: "pinColumn",
              column,
              pin: "right",
            }),
            true
          );
        case "autosize-column":
          return (
            onColumnDisplayAction?.({ type: "autoSizeColumn", column }), true
          );
        case "autosize-all-columns":
          return onColumnDisplayAction?.({ type: "autoSizeAllColumns" }), true;
        case "unpin-column":
          return (
            onColumnDisplayAction?.({ type: "pinColumn", column, pin: false }),
            true
          );
        default:
          logUnhandledMessage(
            columnMenuActionType,
            `[vuu-table] useColumnActions handleContextMenuAction, unhandled columnMenuActionType`,
          );
      }
    }
    return false;
  }, [dataSource, onColumnDisplayAction]);

  return handleContextMenuAction;
};
