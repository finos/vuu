import type {
  VuuClientMessage,
  VuuRow,
  VuuServerMessage,
} from "@vuu-ui/vuu-protocol-types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Inspector } from "../src/inspector/Inspector";
import type {
  InspectedMessage,
  MessageFromInspector,
  MessageToInspector,
} from "../src/inspector/inspector-messages";

/** Stands in for the worker's end of the port, and records what it is sent. */
class TestPort {
  closed = false;
  onclose?: () => void;
  onmessage?: (evt: { data: MessageFromInspector }) => void;
  sent: MessageToInspector[] = [];
  addEventListener(_: "close", handler: () => void) {
    this.onclose = handler;
  }
  close() {
    this.closed = true;
  }
  postMessage(message: MessageToInspector) {
    this.sent.push(message);
  }
  /** A message from the inspector */
  receive(data: MessageFromInspector) {
    this.onmessage?.({ data });
  }
  get batches() {
    return this.sent.filter((m) => m.type === "messages");
  }
  get messages(): InspectedMessage[] {
    return this.batches.flatMap(({ messages }) => messages);
  }
}

const connect = (inspector: Inspector) => {
  const port = new TestPort();
  inspector.connect(port as unknown as MessagePort);
  return port;
};

const flush = () => vi.advanceTimersByTime(100);

const serverMessage = (body: object, requestId = "1") =>
  ({ module: "CORE", requestId, body }) as VuuServerMessage;
const clientMessage = (body: object, requestId = "1") =>
  ({ module: "CORE", requestId, sessionId: "s", body }) as VuuClientMessage;

const receive = (inspector: Inspector, message: VuuServerMessage) =>
  inspector.received(JSON.stringify(message), message);
const send = (inspector: Inspector, message: VuuClientMessage) =>
  inspector.sent(JSON.stringify(message), message);

const tableRows = (...viewPortIds: string[]) =>
  serverMessage({
    type: "TABLE_ROW",
    rows: viewPortIds.map(
      (viewPortId) => ({ updateType: "U", viewPortId, vpSize: 50 }) as VuuRow,
    ),
  });

const createSuccess = (viewPortId: string, table = "prices") =>
  serverMessage(
    {
      type: "CREATE_VP_SUCCESS",
      columns: ["bid", "ask"],
      filterSpec: { filter: "" },
      groupBy: [],
      range: { from: 0, to: 10 },
      sort: { sortDefs: [] },
      table,
      viewPortId,
    },
    `client-${viewPortId}`,
  );

describe("Inspector", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("describes TABLE_ROW messages without their text by default", () => {
    const inspector = new Inspector();
    const port = connect(inspector);
    const message = tableRows("vp-1", "vp-2", "vp-1");
    receive(inspector, message);
    expect(port.batches).toEqual([]);
    flush();
    expect(port.messages).toEqual([
      expect.objectContaining({
        direction: "in",
        size: JSON.stringify(message).length,
        type: "TABLE_ROW",
        viewports: [
          { id: "vp-1", rows: 2, rowCount: 50 },
          { id: "vp-2", rows: 1, rowCount: 50 },
        ],
      }),
    ]);
    expect(port.messages[0].text).toBeUndefined();
  });

  it("includes the text of other messages, and the viewport they name", () => {
    const inspector = new Inspector();
    const port = connect(inspector);
    const byViewPortId = clientMessage({ type: "REMOVE_VP", viewPortId: "a" });
    send(inspector, byViewPortId);
    send(inspector, clientMessage({ type: "GET_VP_VISUAL_LINKS", vpId: "b" }));
    send(
      inspector,
      clientMessage({ type: "RPC_REQUEST", context: { viewPortId: "c" } }),
    );
    send(
      inspector,
      clientMessage({
        type: "CREATE_VISUAL_LINK",
        childVpId: "d",
        parentVpId: "e",
      }),
    );
    flush();
    expect(port.messages[0].text).toEqual(JSON.stringify(byViewPortId));
    expect(port.messages.map(({ viewports }) => viewports)).toEqual([
      [{ id: "a" }],
      [{ id: "b" }],
      [{ id: "c" }],
      [{ id: "d" }, { id: "e" }],
    ]);
  });

  it("redacts the token from LOGIN", () => {
    const inspector = new Inspector();
    const port = connect(inspector);
    send(inspector, clientMessage({ type: "LOGIN", token: "my-secret" }));
    flush();
    expect(port.messages[0].type).toEqual("LOGIN");
    expect(JSON.stringify(port.sent)).not.toContain("my-secret");
  });

  it("includes TABLE_ROW text for the selected viewports in full capture", () => {
    const inspector = new Inspector();
    const port = connect(inspector);
    port.receive({ type: "capture", level: "full", viewports: ["vp-1"] });
    receive(inspector, tableRows("vp-1"));
    receive(inspector, tableRows("vp-2"));
    flush();
    expect(port.messages.map(({ text }) => text !== undefined)).toEqual([
      true,
      false,
    ]);
  });

  it("includes TABLE_ROW text for the viewports of the selected tables", () => {
    const inspector = new Inspector();
    const port = connect(inspector);
    port.receive({ type: "capture", level: "full", tables: ["prices"] });
    receive(inspector, createSuccess("vp-1", "prices"));
    receive(inspector, createSuccess("vp-2", "orders"));
    receive(inspector, tableRows("vp-1"));
    receive(inspector, tableRows("vp-2"));
    flush();
    expect(
      port.messages
        .filter(({ type }) => type === "TABLE_ROW")
        .map(({ text }) => text !== undefined),
    ).toEqual([true, false]);
  });

  it("goes back to metrics when the time for full capture is up", () => {
    const inspector = new Inspector();
    const port = connect(inspector);
    port.receive({ type: "capture", level: "full" });
    vi.advanceTimersByTime(10 * 60 * 1000 + 100);
    expect(port.sent.at(-1)).toEqual({
      type: "capture",
      capture: { level: "metrics" },
    });
    receive(inspector, tableRows("vp-1"));
    flush();
    expect(port.messages[0].text).toBeUndefined();
  });

  it("captures nothing when off", () => {
    const inspector = new Inspector();
    const port = connect(inspector);
    port.receive({ type: "capture", level: "off" });
    receive(inspector, tableRows("vp-1"));
    flush();
    expect(port.batches).toEqual([]);
  });

  it("drops text, then messages, for an inspector that falls behind", () => {
    const inspector = new Inspector();
    const port = connect(inspector);
    const message = clientMessage({ type: "REMOVE_VP", viewPortId: "a" });
    const bigText = " ".repeat(5_000_000);
    const sendBigMessage = () => {
      inspector.sent(bigText, message);
      flush();
    };
    sendBigMessage();
    sendBigMessage();
    sendBigMessage();
    expect(port.messages.map(({ textDropped }) => textDropped)).toEqual([
      undefined,
      undefined,
      true,
    ]);

    // messages without text still count, so these reach the second limit
    for (let i = 0; i < 40_000; i++) {
      inspector.sent("", message);
    }
    flush();
    const { length } = port.messages;
    expect(length).toBeLessThan(40_000);

    // catches up
    for (const { batch } of port.batches) {
      port.receive({ type: "received", batch });
    }
    sendBigMessage();
    expect(port.messages).toHaveLength(length + 1);
    const [previous, latest] = port.messages.slice(-2);
    expect(latest.text).toEqual(bigText);
    expect(latest.id).toBeGreaterThan(previous.id + 1);
  });

  it("tells an inspector that connects late about the open viewports", () => {
    const inspector = new Inspector();
    inspector.connectionStatus("wss://test", "connected");
    receive(inspector, createSuccess("vp-1"));
    receive(inspector, createSuccess("vp-2"));
    receive(
      inspector,
      serverMessage({
        type: "CHANGE_VP_RANGE_SUCCESS",
        viewPortId: "vp-1",
        from: 10,
        to: 20,
      }),
    );
    receive(
      inspector,
      serverMessage({ type: "REMOVE_VP_SUCCESS", viewPortId: "vp-2" }),
    );
    const [hello] = connect(inspector).sent;
    expect(hello).toEqual(
      expect.objectContaining({
        type: "hello",
        capture: { level: "metrics" },
        connection: expect.objectContaining({
          status: "connected",
          url: "wss://test",
        }),
        viewports: [
          expect.objectContaining({
            clientViewportId: "client-vp-1",
            columns: ["bid", "ask"],
            id: "vp-1",
            range: { from: 10, to: 20 },
            table: "prices",
          }),
        ],
      }),
    );
  });

  it("forgets viewports when the connection is lost", () => {
    const inspector = new Inspector();
    receive(inspector, createSuccess("vp-1"));
    inspector.connectionStatus("wss://test", "disconnected");
    const [hello] = connect(inspector).sent;
    expect(hello).toEqual(expect.objectContaining({ viewports: [] }));
  });

  it("stops when the inspector closes its port", () => {
    const inspector = new Inspector();
    const port = connect(inspector);
    port.onclose?.();
    receive(inspector, tableRows("vp-1"));
    flush();
    expect(port.batches).toEqual([]);
    expect(vi.getTimerCount()).toEqual(0);
  });

  it("serves the latest inspector to connect", () => {
    const inspector = new Inspector();
    const first = connect(inspector);
    const second = connect(inspector);
    // the first port's close event arrives after the second has connected
    first.onclose?.();
    receive(inspector, tableRows("vp-1"));
    flush();
    expect(first.closed).toEqual(true);
    expect(first.messages).toHaveLength(0);
    expect(second.messages).toHaveLength(1);
  });

  it("disconnects the inspector, and does not throw, on an error", () => {
    const warn = vi.spyOn(console, "warn").mockReturnValue();
    const inspector = new Inspector();
    const port = connect(inspector);
    receive(inspector, serverMessage({ type: "TABLE_ROW" }));
    expect(port.closed).toEqual(true);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
});
