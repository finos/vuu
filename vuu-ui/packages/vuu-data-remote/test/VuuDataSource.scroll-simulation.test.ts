// Important: This import must come before VuuDataSource import
import "./global-mocks";
import type {
  DataSourceCallbackMessage,
  ServerProxySubscribeMessage,
  VuuUIMessageOutViewRange,
} from "@vuu-ui/vuu-data-types";
import type { VuuRange, VuuRow } from "@vuu-ui/vuu-protocol-types";
import { Range } from "@vuu-ui/vuu-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Viewport } from "../src/server-proxy/viewport";
import { VuuDataSource } from "../src/VuuDataSource";
import { rows as createRows } from "./server-proxy-dsl";
import { createSubscription, testSchema } from "./test-utils";

const ROW_COUNT = 100_000;
const VISIBLE_ROWS = 112;
const SESSIONS = 60;
const SCROLLS_PER_SESSION = 100;
const FRAME = 16;
const WORKER_LATENCY = 1;
const SERVER_LATENCY = 15;
/** Rows moved by dragging the scrollbar one pixel, on a table this size */
const ROWS_PER_PIXEL = 130;

const worker = vi.hoisted(() => ({
  send: (_message: unknown): void => undefined,
}));

vi.mock("../src/ConnectionManager", () => ({
  DEFAULT_CONNECTION_ID: "default",
  default: {
    serverAPIFor: async () => ({
      destroy: () => undefined,
      send: (message: unknown) => worker.send(message),
      subscribe: () => undefined,
      unsubscribe: () => undefined,
    }),
  },
}));

/** Seeded (mulberry32), so a failing session can be repeated */
const randomNumbers = (seed: number) => {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const serverRows = new Map<number, VuuRow>();
const serverRow = (index: number) => {
  let row = serverRows.get(index);
  if (row === undefined) {
    [row] = createRows(index, index + 1, { vpSize: ROW_COUNT });
    serverRows.set(index, row);
  }
  return row;
};

const within = (i: number, { from, to }: VuuRange) => i >= from && i < to;

/**
 * Table, VuuDataSource and Viewport (which runs in the worker), with a server
 * which acks a range immediately but must run a query before it sends rows.
 */
class ScrollSession {
  readonly log: string[] = [];
  #closed = false;
  #dataSource = new VuuDataSource({
    bufferSize: 100,
    columns: ["col-1"],
    table: { module: "TEST", table: "test-table" },
    viewport: "client-vp-1",
  });
  #nextRequestId = 1;
  #queryTime: number;
  #range: VuuRange = { from: 0, to: VISIBLE_ROWS };
  /** As Table, keeps only the rows within its current range */
  #tableRows = new Set<number>();
  #serverRange: VuuRange;
  #rowsSentByServer = new Set<number>();
  #viewport: Viewport;

  constructor(queryTime: number) {
    this.#queryTime = queryTime;
    this.#viewport = new Viewport(
      {
        aggregations: [],
        bufferSize: 100,
        columns: ["col-1"],
        filterSpec: { filter: "" },
        groupBy: [],
        range: this.#range,
        sort: { sortDefs: [] },
        table: { module: "TEST", table: "test-table" },
        viewport: "client-vp-1",
      } as ServerProxySubscribeMessage,
      () => undefined,
    );
    const { range } = this.#viewport.subscribe();
    const [, ack] = createSubscription();
    this.#viewport.handleSubscribed({ ...ack.body, range }, testSchema);
    this.#serverRange = range;
    worker.send = (message) =>
      this.#workerReceives(message as VuuUIMessageOutViewRange);
  }

  async open() {
    await this.#dataSource.subscribe(
      { range: Range(0, VISIBLE_ROWS) },
      (message) => {
        if (message.type === "viewport-update") {
          for (const [index] of message.rows ?? []) {
            if (within(index, this.#range)) {
              this.#tableRows.add(index);
            }
          }
        }
      },
    );
    this.#dataSource.handleMessageFromServer({
      clientViewportId: "client-vp-1",
      columns: ["col-1"],
      tableSchema: testSchema,
      type: "subscribed",
    } as unknown as DataSourceCallbackMessage);
    this.#runQuery();
    await this.settle();
  }

  async settle() {
    await vi.advanceTimersByTimeAsync(1000 + 6 * this.#queryTime);
  }

  async close() {
    this.#closed = true;
    await this.settle();
  }

  scrollTo(from: number) {
    const range = { from, to: from + VISIBLE_ROWS };
    this.#range = range;
    for (const i of this.#tableRows) {
      if (!within(i, range)) {
        this.#tableRows.delete(i);
      }
    }
    this.#dataSource.range = Range(range.from, range.to);
    this.log.push(`table ${from} (${this.#dataSource.optimize})`);
  }

  get missingRowCount() {
    return VISIBLE_ROWS - this.#tableRows.size;
  }

  #workerReceives({ range, resendRows }: VuuUIMessageOutViewRange) {
    this.log.push(`worker ${range.from}${resendRows ? " resend" : ""}`);
    setTimeout(() => {
      const requestId = `${this.#nextRequestId++}`;
      const [request, rows, debounceRequest] = this.#viewport.rangeRequest(
        requestId,
        range,
        resendRows,
      );
      if (request) {
        setTimeout(
          () => this.#serverReceives(requestId, request),
          SERVER_LATENCY,
        );
      }
      if (rows) {
        this.#sendRowsToTable(rows);
      } else if (debounceRequest) {
        this.#sendToTable(debounceRequest);
      }
    }, WORKER_LATENCY);
  }

  #serverReceives(requestId: string, { from, to }: VuuRange) {
    this.#serverRange = { from, to };
    for (const i of this.#rowsSentByServer) {
      if (!within(i, this.#serverRange)) {
        this.#rowsSentByServer.delete(i);
      }
    }
    setTimeout(
      () => this.#viewport.completeOperation(requestId, from, to),
      SERVER_LATENCY,
    );
  }

  #runQuery = () => {
    const { from, to } = this.#serverRange;
    setTimeout(() => {
      const rows: VuuRow[] = [];
      for (let i = from; i < Math.min(to, ROW_COUNT); i++) {
        if (within(i, this.#serverRange) && !this.#rowsSentByServer.has(i)) {
          this.#rowsSentByServer.add(i);
          rows.push(serverRow(i));
        }
      }
      if (rows.length > 0) {
        setTimeout(() => {
          this.#viewport.updateRows(rows);
          this.#sendRowsToTable(this.#viewport.getClientRows()[0]);
        }, SERVER_LATENCY);
      }
      if (!this.#closed) {
        setTimeout(this.#runQuery, 5);
      }
    }, this.#queryTime);
  };

  #sendRowsToTable(rows: ReturnType<Viewport["getClientRows"]>[0]) {
    if (rows) {
      this.#sendToTable({
        clientViewportId: "client-vp-1",
        mode: "update",
        rows,
        type: "viewport-update",
      });
    }
  }

  #sendToTable(message: DataSourceCallbackMessage) {
    setTimeout(
      () => this.#dataSource.handleMessageFromServer(message),
      WORKER_LATENCY,
    );
  }
}

const findBlankPages = async (queryTime: number) => {
  const failures: string[] = [];
  let debounced = 0;
  for (let seed = 1; seed <= SESSIONS; seed++) {
    const random = randomNumbers(seed);
    const session = new ScrollSession(queryTime);
    await session.open();

    let position = 50_000;
    let direction = 1;
    for (let i = 1; i <= SCROLLS_PER_SESSION; i++) {
      if (random() < 0.2) {
        direction = -direction;
      }
      const draggingScrollbar = Math.floor(i / 25) % 2 === 0;
      const distance = draggingScrollbar
        ? ROWS_PER_PIXEL * Math.floor(random() * 4)
        : Math.floor(random() * 12);
      position += direction * distance;
      session.scrollTo(position);
      await vi.advanceTimersByTimeAsync(FRAME);

      if (i % 25 === 0) {
        await session.settle();
        if (session.missingRowCount > 0) {
          failures.push(
            `seed ${seed}: ${session.missingRowCount} of ${VISIBLE_ROWS} rows missing\n  ${session.log.slice(-12).join("\n  ")}`,
          );
          break;
        }
      }
    }
    if (session.log.some((entry) => entry.includes("debounce"))) {
      debounced += 1;
    }
    await session.close();
  }
  return { count: failures.length, debounced, firstFailure: failures[0] };
};

describe("VuuDataSource, random scrolling", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("window", globalThis);
    vi.stubGlobal("requestAnimationFrame", (callback: () => void) =>
      setTimeout(callback, FRAME),
    );
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it.each([5, 100, 500, 900])(
    "table always has every visible row once scrolling stops, server query time %ims",
    async (queryTime) => {
      const { count, debounced, firstFailure } =
        await findBlankPages(queryTime);
      expect({ count, firstFailure }).toEqual({ count: 0 });
      // else this has not tested a change of strategy
      expect(debounced).toBeGreaterThan(0);
    },
    30_000,
  );
});
