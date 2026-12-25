import type { VuuSort } from "@vuu-ui/vuu-protocol-types";
import { formatNumber, plural } from "./format";

export const categories = [
  "Rows",
  "Config",
  "Range",
  "Selection",
  "RPC",
  "Other",
  "Heartbeat",
  "Errors",
] as const;
export type Category = (typeof categories)[number];

/** A message body, of whichever type. */
export type MessageBody = { type: string } & Record<string, unknown>;

export const getCategory = (type: string): Category => {
  if (type === "TABLE_ROW") return "Rows";
  if (type === "HB" || type === "HB_RESP") return "Heartbeat";
  if (/^CHANGE_VP_RANGE/.test(type)) return "Range";
  if (/^(DE)?SELECT_/.test(type)) return "Selection";
  if (/RPC/.test(type) || /^VIEW_PORT_MENU_/.test(type)) return "RPC";
  if (/_VP(_SUCCESS|_REJECT)?$|_TREE_/.test(type)) return "Config";
  return "Other";
};

/** What went wrong, for a message that reports a failure. */
export const getError = (body: MessageBody): string | undefined => {
  const { error, errorMsg, msg, result, type } = body;
  if (type === "RPC_RESPONSE") {
    const { errorMessage, type: resultType } = (result ?? {}) as {
      errorMessage?: string;
      type?: string;
    };
    if (resultType === "ERROR_RESULT") return errorMessage ?? "Failed";
    return error ? String(error) : undefined;
  }
  if (type === "ERROR" || /_(REJECT|REJECTED|REJ)$/.test(type)) {
    return String(errorMsg ?? msg ?? error ?? "Refused");
  }
};

export const describeSort = (sort?: VuuSort) =>
  sort?.sortDefs?.length
    ? sort.sortDefs
        .map(
          ({ column, sortType }) =>
            `${column} ${sortType === "D" ? "descending" : "ascending"}`,
        )
        .join(", ")
    : "none";

const tableName = (table: unknown) =>
  typeof table === "string"
    ? table
    : ((table as { table?: string } | undefined)?.table ?? "");

/**
 * One line that says what a message is about. A CHANGE_VP has no summary
 * here: what it changed depends on the viewport, see ViewportHistory.
 */
export const summarise = (body: MessageBody): string => {
  const error = getError(body);
  if (error) return error;
  const { type } = body;
  switch (type) {
    case "LOGIN":
      return "Log in";
    case "LOGIN_SUCCESS":
      return "Logged in";
    case "GET_TABLE_LIST":
      return "List the tables";
    case "TABLE_LIST_RESP":
      return plural((body.tables as unknown[]).length, "table");
    case "GET_TABLE_META":
      return `Columns of ${tableName(body.table)}`;
    case "TABLE_META_RESP":
      return `${plural((body.columns as unknown[]).length, "column")} in ${tableName(body.table)}`;
    case "CREATE_VP":
      return `Open ${tableName(body.table)}, ${plural((body.columns as unknown[]).length, "column")}`;
    case "CREATE_VP_SUCCESS":
      return "Viewport opened";
    case "CHANGE_VP_SUCCESS":
      return "Config accepted";
    case "CHANGE_VP_RANGE":
    case "CHANGE_VP_RANGE_SUCCESS":
      return `Rows ${formatNumber(body.from as number)} to ${formatNumber(body.to as number)}`;
    case "REMOVE_VP":
      return "Close viewport";
    case "REMOVE_VP_SUCCESS":
      return "Viewport closed";
    case "ENABLE_VP":
      return "Enable viewport";
    case "ENABLE_VP_SUCCESS":
      return "Viewport enabled";
    case "DISABLE_VP":
      return "Disable viewport";
    case "DISABLE_VP_SUCCESS":
      return "Viewport disabled";
    case "FREEZE_VP":
      return "Freeze viewport";
    case "FREEZE_VP_SUCCESS":
      return "Viewport frozen";
    case "UNFREEZE_VP":
      return "Unfreeze viewport";
    case "UNFREEZE_VP_SUCCESS":
      return "Viewport unfrozen";
    case "SELECT_ROW":
    case "DESELECT_ROW":
      return `Row ${body.rowKey}`;
    case "SELECT_ROW_RANGE":
      return `Rows ${body.fromRowKey} to ${body.toRowKey}`;
    case "SELECT_ALL":
      return "Select all rows";
    case "DESELECT_ALL":
      return "Clear the selection";
    case "OPEN_TREE_NODE":
      return `Expand ${body.treeKey}`;
    case "CLOSE_TREE_NODE":
      return `Collapse ${body.treeKey}`;
    case "VP_VISUAL_LINKS_RESP":
      return `${plural((body.links as unknown[]).length, "link")} offered`;
    case "CREATE_VISUAL_LINK":
    case "CREATE_VISUAL_LINK_SUCCESS":
      return `${body.childColumnName} = ${body.parentColumnName}`;
    case "HB":
    case "HB_RESP":
      return "Heartbeat";
  }
  if (typeof body.selectedRowCount === "number") {
    return `${plural(body.selectedRowCount, "row")} selected`;
  }
  return typeof body.rpcName === "string" ? body.rpcName : "";
};
