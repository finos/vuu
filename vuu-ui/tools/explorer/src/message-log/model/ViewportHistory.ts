import type { InspectedViewport } from "@vuu-ui/vuu-data-remote";
import type { MessageBody } from "./describeMessage";
import { describeSort } from "./describeMessage";
import { formatNumber, plural } from "./format";
import { TrafficSeries } from "./TrafficSeries";

export type ViewportStatus =
  "opening" | "subscribed" | "frozen" | "disabled" | "closed";

/** Everything the messages so far say about a viewport. */
export type ViewportState = {
  columns: string[];
  filter: string;
  groupBy: string[];
  link?: { childColumn: string; parentColumn: string; parentId: string };
  range: { from: number; to: number };
  rowCount?: number;
  selected: string;
  sort: string;
  status: ViewportStatus;
};

export type Lane = "state" | "config" | "range" | "selection" | "rows";

export type ViewportEvent = {
  after: ViewportState;
  before?: ViewportState;
  change: string;
  error?: string;
  lane: Lane;
  /** The message that made the change, undefined when it came before capture. */
  messageKey?: number;
  time: number;
  title: string;
  type: string;
};

type Cause = { key: number; time: number; type: string };

const sameList = (a: string[], b: string[]) =>
  a.length === b.length && a.every((value, i) => value === b[i]);

const describeRange = ({ from, to }: ViewportState["range"]) =>
  `${formatNumber(from)} to ${formatNumber(to)}`;

/** The config part of a CREATE_VP, CHANGE_VP or either's reply. */
const configState = (body: MessageBody | InspectedViewport) => {
  const { columns, filterSpec, groupBy, sort } = body as InspectedViewport;
  return {
    columns,
    filter: filterSpec?.filter ?? "",
    groupBy: groupBy ?? [],
    sort: describeSort(sort),
  };
};

const statusByType: Record<string, [ViewportStatus, string, string]> = {
  DISABLE_VP: ["disabled", "Disabled", "Updates stopped"],
  ENABLE_VP: ["subscribed", "Enabled", "Updates resumed"],
  FREEZE_VP: ["frozen", "Frozen", "Updates stopped"],
  REMOVE_VP: ["closed", "Closed", ""],
  UNFREEZE_VP: ["subscribed", "Unfrozen", "Updates resumed"],
};

/**
 * One viewport, and how its state changed over time. Built from requests as
 * they are sent; a request the server refuses has its change undone.
 */
export class ViewportHistory {
  readonly events: ViewportEvent[] = [];
  readonly series = new TrafficSeries();
  closedAt?: number;
  messageCount = 0;
  rowMessageCount = 0;
  /** The app's id for the viewport, the request id of its CREATE_VP. */
  clientViewportId?: string;
  /** Index into the chart colours, undefined when they are all in use. */
  colour?: number;
  state: ViewportState;

  constructor(
    /** The server's id for the viewport. */
    readonly id: string,
    readonly table: string,
    readonly openedAt: number,
    config: MessageBody | InspectedViewport,
    /** The CREATE_VP message, undefined when it came before capture. */
    cause?: Cause,
  ) {
    const { enabled = true, range } = config as Partial<InspectedViewport>;
    this.state = {
      ...configState(config),
      range: range ?? { from: 0, to: 0 },
      selected: "none",
      status: enabled ? "subscribed" : "disabled",
    };
    this.events.push({
      after: this.state,
      change: `${plural(this.state.columns.length, "column")}, rows ${describeRange(this.state.range)}`,
      lane: "config",
      messageKey: cause?.key,
      time: openedAt,
      title: cause ? "Viewport created" : "Already open",
      type: cause?.type ?? "",
    });
  }

  get closed() {
    return this.state.status === "closed";
  }

  /** The state after the last change made by messages up to this one. */
  stateAt(messageKey: number) {
    const event = this.events.findLast(
      (e) => e.messageKey === undefined || e.messageKey <= messageKey,
    );
    return (event ?? this.events[0]).after;
  }

  /**
   * Records what a message changes. Returns what it did, for messages that
   * need the state before them to say.
   */
  apply(body: MessageBody, cause: Cause): string | undefined {
    const { type } = body;
    const status = statusByType[type.replace(/_SUCCESS$/, "")];
    if (status) {
      const [after, title, change] = status;
      if (this.state.status !== after) {
        this.#change(cause, "state", title, change, { status: after });
        if (after === "closed") {
          this.closedAt = cause.time;
        }
      }
    } else if (type === "CHANGE_VP" || type === "CHANGE_VP_SUCCESS") {
      return this.#applyConfig(body, cause);
    } else if (
      type === "CHANGE_VP_RANGE" ||
      type === "CHANGE_VP_RANGE_SUCCESS"
    ) {
      const range = { from: body.from as number, to: body.to as number };
      const { range: current } = this.state;
      if (range.from !== current.from || range.to !== current.to) {
        this.#change(
          cause,
          "range",
          "Scrolled",
          `Rows ${describeRange(current)} became ${describeRange(range)}`,
          { range },
        );
      }
    } else if (/^(DE)?SELECT_.*_SUCCESS$/.test(type)) {
      const count = (body.selectedRowCount as number | undefined) ?? 0;
      this.state = {
        ...this.state,
        selected: count === 0 ? "none" : plural(count, "row"),
      };
      const event = this.events.findLast(({ lane }) => lane === "selection");
      if (event) event.after = this.state;
    } else if (/^(DE)?SELECT_(ROW|ROW_RANGE|ALL)$/.test(type)) {
      const deselect = type.startsWith("DESELECT");
      const change =
        (body.rowKey as string | undefined) ??
        (type === "SELECT_ROW_RANGE"
          ? `${body.fromRowKey} to ${body.toRowKey}`
          : "All rows");
      this.#change(
        cause,
        "selection",
        deselect ? "Deselected" : "Selected",
        change,
        {},
      );
    } else if (type === "CREATE_VISUAL_LINK") {
      const link = {
        childColumn: body.childColumnName as string,
        parentColumn: body.parentColumnName as string,
        parentId: body.parentVpId as string,
      };
      this.#change(
        cause,
        "config",
        "Linked",
        `${link.childColumn} = ${link.parentColumn}`,
        { link },
      );
    } else if (type === "REMOVE_VISUAL_LINK") {
      this.#change(cause, "config", "Link removed", "", { link: undefined });
    }
  }

  setRowCount(rowCount: number, cause: Cause) {
    const { rowCount: current } = this.state;
    if (rowCount === current) return;
    const after = { ...this.state, rowCount };
    const last = this.events.at(-1);
    if (current === undefined) {
      // the first count completes the event that opened the viewport
      this.state = after;
      if (last) last.after = after;
    } else if (last?.lane === "rows" && last.before) {
      // counts that change one after the other are one event
      this.state = last.after = after;
      last.change = `${formatNumber(last.before.rowCount ?? 0)} became ${formatNumber(rowCount)}`;
    } else {
      this.#change(
        cause,
        "rows",
        "Row count changed",
        `${formatNumber(current)} became ${formatNumber(rowCount)}`,
        { rowCount },
      );
    }
  }

  /** Undoes the changes made by a request that the server refused. */
  refuse(messageKey: number, error: string) {
    for (const event of this.events) {
      if (event.messageKey === messageKey && event.before && !event.error) {
        event.error = error;
        const { rowCount, selected } = this.state;
        event.after = this.state = { ...event.before, rowCount, selected };
        this.closedAt = undefined;
        return;
      }
    }
  }

  /** The connection was lost, which ends the server's viewport. */
  disconnect(time: number) {
    if (!this.closed) {
      this.#change(
        { key: undefined, time, type: "" },
        "state",
        "Connection lost",
        "",
        { status: "closed" },
      );
      this.closedAt = time;
    }
  }

  #applyConfig(body: MessageBody, cause: Cause) {
    const { state } = this;
    const config = configState(body);
    const titles: string[] = [];
    const changes: string[] = [];
    if (config.sort !== state.sort) {
      titles.push(config.sort === "none" ? "Sort removed" : "Sort changed");
      changes.push(config.sort === "none" ? `was ${state.sort}` : config.sort);
    }
    if (config.filter !== state.filter) {
      titles.push(
        config.filter === ""
          ? "Filter removed"
          : state.filter === ""
            ? "Filter added"
            : "Filter changed",
      );
      changes.push(config.filter || `was ${state.filter}`);
    }
    if (config.columns && !sameList(config.columns, state.columns)) {
      const before = state.columns.length;
      const after = config.columns.length;
      titles.push(
        after > before
          ? "Columns added"
          : after < before
            ? "Columns removed"
            : "Columns changed",
      );
      changes.push(
        after === before
          ? plural(after, "column")
          : `${before} became ${after}`,
      );
    }
    if (!sameList(config.groupBy, state.groupBy)) {
      titles.push(config.groupBy.length ? "Grouped" : "Grouping removed");
      changes.push(
        config.groupBy.length
          ? `by ${config.groupBy.join(", ")}`
          : `was by ${state.groupBy.join(", ")}`,
      );
    }
    if (titles.length === 0) {
      return body.type === "CHANGE_VP" ? "No change" : undefined;
    }
    const title = titles.join(", ");
    const change = changes.join("; ");
    this.#change(cause, "config", title, change, {
      ...config,
      columns: config.columns ?? state.columns,
    });
    return `${title}: ${change}`;
  }

  #change(
    { key, time, type }: Omit<Cause, "key"> & { key: number | undefined },
    lane: Lane,
    title: string,
    change: string,
    changes: Partial<ViewportState>,
  ) {
    const before = this.state;
    this.state = { ...before, ...changes };
    this.events.push({
      after: this.state,
      before,
      change,
      lane,
      messageKey: key,
      time,
      title,
      type,
    });
  }
}
