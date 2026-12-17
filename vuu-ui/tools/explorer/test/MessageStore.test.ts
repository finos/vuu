import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { InspectedMessage } from "@vuu-ui/vuu-data-remote";
import { decodeRows } from "../src/message-log/model/decodeRows";
import { MessageStore } from "../src/message-log/model/MessageStore";
import {
  compileFilter,
  defaultFilter,
  FilteredMessages,
  parseTextFilter,
} from "../src/message-log/model/messageFilter";

const config = {
  columns: ["ric", "price"],
  filterSpec: { filter: "" },
  groupBy: [],
  sort: { sortDefs: [] },
};

/** Plays the worker's side: builds messages and hands them to a store. */
class Traffic {
  store: MessageStore;
  #batch = 0;
  #id = 0;
  #time = 1_700_000_000_000;

  constructor(store = new MessageStore()) {
    this.store = store;
    store.handleMessage(1, {
      type: "hello",
      capture: { level: "metrics" },
      version: 1,
      viewports: [],
    });
  }

  message(
    direction: "in" | "out",
    body: object,
    requestId = "NA",
    extra: Partial<InspectedMessage> = {},
  ) {
    const text = JSON.stringify({ requestId, body });
    const { type, viewPortId } = body as { type: string; viewPortId?: string };
    this.#time += 10;
    this.store.handleMessage(1, {
      type: "messages",
      batch: ++this.#batch,
      cost: 0,
      messages: [
        {
          direction,
          id: ++this.#id,
          requestId,
          size: text.length,
          text,
          time: this.#time,
          type,
          viewports: viewPortId ? [{ id: viewPortId }] : undefined,
          ...extra,
        },
      ],
    });
    return this.store.messages[this.store.messages.length - 1];
  }

  skip(count: number) {
    this.#id += count;
  }

  openViewport(id: string, table = "prices") {
    const request = { ...config, range: { from: 0, to: 10 } };
    this.message(
      "out",
      { ...request, type: "CREATE_VP", table: { table } },
      `client-${id}`,
    );
    this.message(
      "in",
      { ...request, type: "CREATE_VP_SUCCESS", table, viewPortId: id },
      `client-${id}`,
    );
    return this.store.viewports[this.store.viewports.length - 1];
  }

  rows(id: string, rows: [key: string, ...values: unknown[]][], count = 100) {
    return this.message(
      "in",
      {
        type: "TABLE_ROW",
        rows: rows.map(([rowKey, ...data]) => ({
          data,
          rowKey,
          updateType: "U",
          viewPortId: id,
        })),
      },
      "NA",
      { viewports: [{ id, rows: rows.length, rowCount: count }] },
    );
  }
}

const titles = (viewport: { events: { title: string; change: string }[] }) =>
  viewport.events.map(({ change, title }) => `${title}: ${change}`);

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("MessageStore", () => {
  it("links a reply to its request and times it", () => {
    const traffic = new Traffic();
    traffic.openViewport("vp-1");
    const [request, reply] = traffic.store.messages;
    expect(request.replyMs).toEqual(10);
    expect(request.replyKey).toEqual(reply.key);
    expect(reply.requestKey).toEqual(request.key);
  });

  it("names the viewport on the request that opened it", () => {
    const traffic = new Traffic();
    const viewport = traffic.openViewport("vp-1");
    expect(traffic.store.messages[0].viewportHistories).toEqual([viewport]);
  });

  it("keeps the app's id for a viewport, to find a table's messages", () => {
    const traffic = new Traffic();
    expect(traffic.openViewport("vp-1").clientViewportId).toEqual(
      "client-vp-1",
    );
  });

  it("records what each config change did", () => {
    const traffic = new Traffic();
    const viewport = traffic.openViewport("vp-1");
    const change = {
      ...config,
      type: "CHANGE_VP",
      sort: { sortDefs: [{ column: "price", sortType: "D" }] },
      viewPortId: "vp-1",
    };
    const request = traffic.message("out", change, "2");
    traffic.message("in", { ...change, type: "CHANGE_VP_SUCCESS" }, "2");
    traffic.message(
      "out",
      { ...change, filterSpec: { filter: 'ric = "VOD.L"' }, columns: ["ric"] },
      "3",
    );
    traffic.message(
      "out",
      { type: "CHANGE_VP_RANGE", from: 10, to: 20, viewPortId: "vp-1" },
      "4",
    );
    expect(request.summary).toEqual("Sort changed: price descending");
    expect(titles(viewport)).toEqual([
      "Viewport created: 2 columns, rows 0 to 10",
      "Sort changed: price descending",
      'Filter added, Columns removed: ric = "VOD.L"; 2 became 1',
      "Scrolled: Rows 0 to 10 became 10 to 20",
    ]);
    expect(viewport.stateAt(request.key)).toEqual(
      expect.objectContaining({ filter: "", sort: "price descending" }),
    );
  });

  it("undoes a change the server refuses", () => {
    const traffic = new Traffic();
    const viewport = traffic.openViewport("vp-1");
    const request = traffic.message(
      "out",
      { type: "CHANGE_VP_RANGE", from: 10, to: 99_999, viewPortId: "vp-1" },
      "2",
    );
    const reply = traffic.message(
      "in",
      { type: "CHANGE_VP_RANGE_REJECT", msg: "too far", viewPortId: "vp-1" },
      "2",
    );
    expect(reply.category).toEqual("Errors");
    expect(request.error).toEqual("too far");
    expect(viewport.state.range).toEqual({ from: 0, to: 10 });
    expect(viewport.events.at(-1)?.error).toEqual("too far");
  });

  it("reports an RPC that failed, against the viewport it was for", () => {
    const traffic = new Traffic();
    const viewport = traffic.openViewport("vp-1");
    traffic.message("out", { type: "RPC_REQUEST", rpcName: "editCell" }, "2", {
      viewports: [{ id: "vp-1" }],
    });
    const reply = traffic.message(
      "in",
      {
        type: "RPC_RESPONSE",
        result: { type: "ERROR_RESULT", errorMessage: "not editable" },
      },
      "2",
    );
    expect(reply.error).toEqual("not editable");
    expect(reply.viewportHistories).toEqual([viewport]);
  });

  it("closes viewports when the connection is lost", () => {
    const traffic = new Traffic();
    const { store } = traffic;
    const viewport = traffic.openViewport("vp-1");
    store.handleMessage(1, {
      type: "connection",
      connection: { status: "disconnected", time: 1, url: "wss://test" },
    });
    expect(viewport.closed).toEqual(true);
    expect(store.connection?.status).toEqual("disconnected");
  });

  it("knows the viewports that were open before it connected", () => {
    const store = new MessageStore();
    store.handleMessage(1, {
      type: "hello",
      capture: { level: "metrics" },
      version: 1,
      viewports: [
        {
          ...config,
          clientViewportId: "c",
          enabled: true,
          id: "vp-1",
          range: { from: 5, to: 15 },
          table: "prices",
        },
      ],
    });
    expect(titles(store.viewports[0])).toEqual([
      "Already open: 2 columns, rows 5 to 15",
    ]);
    expect(store.viewports[0].clientViewportId).toEqual("c");
  });

  it("gives a closed viewport's colour to the next one", () => {
    const traffic = new Traffic();
    const first = traffic.openViewport("vp-1");
    const second = traffic.openViewport("vp-2");
    traffic.message("out", { type: "REMOVE_VP", viewPortId: "vp-1" }, "2");
    const third = traffic.openViewport("vp-3");
    expect([first.colour, second.colour, third.colour]).toEqual([0, 1, 0]);
  });

  it("counts messages that were missed", () => {
    const traffic = new Traffic();
    traffic.message("in", { type: "HB" });
    traffic.skip(5);
    traffic.message("in", { type: "HB" });
    expect(traffic.store.missed).toEqual(5);
  });

  it("drops the oldest text to stay within its memory limit", () => {
    const traffic = new Traffic(new MessageStore(200));
    for (let i = 0; i < 10; i++) {
      traffic.message("in", { type: "HB", ts: i });
    }
    const { messages, textSize } = traffic.store;
    expect(messages).toHaveLength(10);
    expect(messages[0].text).toBeUndefined();
    expect(messages[9].text).toBeDefined();
    expect(textSize).toBeLessThanOrEqual(200);
  });

  it("tells listeners once for many messages", () => {
    const traffic = new Traffic();
    vi.runAllTimers();
    const listener = vi.fn();
    traffic.store.subscribe(listener);
    traffic.message("in", { type: "HB" });
    traffic.message("in", { type: "HB" });
    vi.runAllTimers();
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe("decodeRows", () => {
  it("names the columns and marks the values that changed", () => {
    const traffic = new Traffic();
    const viewport = traffic.openViewport("vp-1");
    traffic.rows("vp-1", [
      ["a", "VOD.L", 1],
      ["b", "BP.L", 2],
    ]);
    const message = traffic.rows("vp-1", [
      ["a", "VOD.L", 9],
      ["c", "RIO.L", 3],
    ]);
    const { columns, rows } = decodeRows(traffic.store, message, viewport);
    expect(columns).toEqual(["ric", "price"]);
    expect(
      rows.map(({ changed, isNew, row }) => [row.rowKey, [...changed], isNew]),
    ).toEqual([
      ["a", [1], false],
      ["c", [], true],
    ]);
  });
});

describe("message filter", () => {
  const traffic = () => {
    const t = new Traffic();
    t.openViewport("vp-1", "prices");
    t.openViewport("vp-2", "orders");
    t.message("out", {
      type: "CHANGE_VP_RANGE",
      from: 0,
      to: 5,
      viewPortId: "vp-2",
    });
    t.rows("vp-1", [["a", "VOD.L", 1]]);
    t.message("in", { type: "HB" });
    return t.store;
  };
  const find = (store: MessageStore, text: string) => {
    const { matches } = parseTextFilter(text, new Set(store.counts.keys()));
    return store.messages.filter(matches).map(({ type }) => type);
  };

  it.each([
    ["type:CREATE_VP", ["CREATE_VP", "CREATE_VP"]],
    ["type:range", ["CHANGE_VP_RANGE"]],
    ["table:orders type:create", ["CREATE_VP", "CREATE_VP_SUCCESS"]],
    ["vp:vp-1 dir:in", ["CREATE_VP_SUCCESS", "TABLE_ROW"]],
    ["ms>5", ["CREATE_VP", "CREATE_VP"]],
    ["ms>50", []],
    ["vod.l", ["TABLE_ROW"]],
    ['"rows 0 to 5"', ["CHANGE_VP_RANGE"]],
    ["-type:VP -table:prices", ["HB"]],
    ["type:", 7],
  ])("finds %s", (text, expected) => {
    const found = find(traffic(), text);
    expect(typeof expected === "number" ? found.length : found).toEqual(
      expected,
    );
  });

  it("hides heartbeats by default", () => {
    const store = traffic();
    const { matches } = compileFilter(defaultFilter, new Set());
    expect(store.messages.filter(matches)).toHaveLength(6);
  });

  it("tests only new messages, and gives the same array without any", () => {
    const t = new Traffic();
    const matches = vi.fn(() => true);
    const filtered = new FilteredMessages({ changesLater: false, matches });
    t.message("in", { type: "HB" });
    const first = filtered.update(t.store.messages);
    expect(filtered.update(t.store.messages)).toBe(first);
    t.message("in", { type: "HB" });
    expect(filtered.update(t.store.messages)).toHaveLength(2);
    expect(matches).toHaveBeenCalledTimes(2);
    t.store.clearMessages();
    expect(filtered.update(t.store.messages)).toHaveLength(0);
  });
});
