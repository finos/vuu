import "./global-mocks";
import type { ServerProxySubscribeMessage } from "@vuu-ui/vuu-data-types";
import type { VuuRange, VuuRow } from "@vuu-ui/vuu-protocol-types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Viewport } from "../src/server-proxy/viewport";
import { createSubscription, testSchema } from "./test-utils";
import { rows as createRows } from "./server-proxy-dsl";

const ROW_COUNT = 100_000;
const VISIBLE_ROWS = 40;
const BUFFER_SIZE = 100;
const RUNS = 300;
const SCROLLS_PER_RUN = 40;

/** Seeded (mulberry32), so a failing run can be repeated */
const randomNumbers = (seed: number) => {
  let a = seed;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    chance: (probability: number) => next() < probability,
    upTo: (n: number) => Math.floor(next() * n),
  };
};

type RangeRequest = VuuRange & { requestId: string };
type ServerMessage =
  { type: "ack"; request: RangeRequest } | { type: "rows"; indices: number[] };

/**
 * Sends rows the way the Vuu server does:
 * - a range change queues only rows not in the previous range
 *   (ViewPort.setRange, ViewPortRange.subtract)
 * - queued rows no longer in range when sent are dropped
 *   (ClientConnectionCreator.formatOneRowUpdate)
 * - rows are sent from another thread, so can overtake the ack
 */
class ModelServer {
  #range: VuuRange = { from: 0, to: 0 };
  #queue: number[] = [];

  setRange({ from, to }: VuuRange) {
    const previous = this.#range;
    let sendFrom = from;
    let sendTo = to;
    if (from > previous.from && from < previous.to) {
      sendFrom = previous.to;
    }
    if (from < previous.from && to < previous.to && to > previous.from) {
      sendTo = previous.from;
    }
    this.#range = { from, to };
    for (let i = sendFrom; i < Math.min(sendTo, ROW_COUNT); i++) {
      this.#queue.push(i);
    }
  }

  takeRows() {
    const { from, to } = this.#range;
    const indices = this.#queue.filter((i) => i >= from && i < to);
    this.#queue = [];
    return indices;
  }
}

/** A table scrolling over a Viewport, with messages in transit both ways */
class ScrollSimulation {
  readonly log: string[] = [];
  #clientRange: VuuRange = { from: 0, to: VISIBLE_ROWS };
  #displayedRows = new Set<number>();
  #nextRequestId = 1;
  #server = new ModelServer();
  #toClient: ServerMessage[] = [];
  #toServer: RangeRequest[] = [];
  #viewport: Viewport;

  constructor() {
    this.#viewport = new Viewport(
      {
        aggregations: [],
        bufferSize: BUFFER_SIZE,
        columns: ["col-1"],
        filterSpec: { filter: "" },
        groupBy: [],
        range: this.#clientRange,
        sort: { sortDefs: [] },
        table: { module: "TEST", table: "test-table" },
        viewport: "client-vp-1",
      } as ServerProxySubscribeMessage,
      () => undefined,
    );
    const { range } = this.#viewport.subscribe();
    const [, ack] = createSubscription();
    this.#viewport.handleSubscribed({ ...ack.body, range }, testSchema);
    this.#server.setRange(range);
    this.settle();
  }

  scrollTo(from: number) {
    const to = from + VISIBLE_ROWS;
    this.#clientRange = { from, to };
    for (const i of this.#displayedRows) {
      if (i < from || i >= to) {
        this.#displayedRows.delete(i);
      }
    }
    const requestId = `${this.#nextRequestId++}`;
    const [request, rows] = this.#viewport.rangeRequest(
      requestId,
      this.#clientRange,
    );
    this.#display(rows);
    if (request) {
      this.#toServer.push({ from: request.from, to: request.to, requestId });
    }
    this.log.push(
      `scroll ${from}:${to} ${request ? `=> request ${request.from}:${request.to}` : "no request"}`,
    );
  }

  serverReceives({ rowsOvertakeAck = false } = {}) {
    const request = this.#toServer.shift();
    if (request) {
      this.#server.setRange(request);
      if (rowsOvertakeAck) {
        this.serverSendsRows();
      }
      this.#toClient.push({ type: "ack", request });
    }
  }

  serverSendsRows() {
    const indices = this.#server.takeRows();
    if (indices.length > 0) {
      this.#toClient.push({ type: "rows", indices });
    }
  }

  clientReceives() {
    const message = this.#toClient.shift();
    if (message?.type === "ack") {
      const { requestId, from, to } = message.request;
      this.log.push(`<= ack ${from}:${to}`);
      this.#viewport.completeOperation(requestId, from, to);
    } else if (message?.type === "rows") {
      const { indices } = message;
      this.log.push(`<= rows ${indices[0]}..${indices.at(-1)}`);
      this.#viewport.updateRows(indices.map(serverRow));
      this.#display(this.#viewport.getClientRows()[0]);
    }
  }

  /** Every message in transit is delivered */
  settle(options?: { rowsOvertakeAck: boolean }) {
    while (this.#toServer.length > 0) {
      this.serverReceives(options);
    }
    this.serverSendsRows();
    while (this.#toClient.length > 0) {
      this.clientReceives();
    }
  }

  get missingRowCount() {
    return VISIBLE_ROWS - this.#displayedRows.size;
  }

  #display(rows: ReturnType<Viewport["getClientRows"]>[0]) {
    const { from, to } = this.#clientRange;
    for (const [index] of rows ?? []) {
      if (index >= from && index < to) {
        this.#displayedRows.add(index);
      }
    }
  }
}

const serverRows = new Map<number, VuuRow>();
const serverRow = (index: number) => {
  let serverRow = serverRows.get(index);
  if (serverRow === undefined) {
    [serverRow] = createRows(index, index + 1, { vpSize: ROW_COUNT });
    serverRows.set(index, serverRow);
  }
  return serverRow;
};

const findBlankPages = (rowsCanOvertakeAck: boolean) => {
  const failures: string[] = [];
  for (let seed = 1; seed <= RUNS; seed++) {
    const random = randomNumbers(seed);
    const rowsOvertakeAck = () => rowsCanOvertakeAck && random.chance(0.3);
    const simulation = new ScrollSimulation();
    let position = 1000 + random.upTo(3000);
    let direction = 1;

    for (let i = 0; i < SCROLLS_PER_RUN; i++) {
      if (random.chance(0.25)) {
        direction = -direction;
      }
      const distance = random.upTo(random.chance(0.5) ? 60 : 400);
      position = Math.min(
        ROW_COUNT - VISIBLE_ROWS,
        Math.max(0, position + direction * distance),
      );
      simulation.scrollTo(position);

      if (random.chance(0.2)) {
        // pause, long enough for all data to arrive
        simulation.settle({ rowsOvertakeAck: rowsOvertakeAck() });
        if (simulation.missingRowCount > 0) {
          break;
        }
      } else {
        for (let step = random.upTo(5); step > 0; step--) {
          [
            () =>
              simulation.serverReceives({ rowsOvertakeAck: rowsOvertakeAck() }),
            () => simulation.serverSendsRows(),
            () => simulation.clientReceives(),
          ][random.upTo(3)]();
        }
      }
    }
    simulation.settle();

    if (simulation.missingRowCount > 0) {
      failures.push(
        `seed ${seed}: ${simulation.missingRowCount} of ${VISIBLE_ROWS} rows missing\n  ${simulation.log.slice(-12).join("\n  ")}`,
      );
    }
  }
  return { count: failures.length, firstFailure: failures[0] };
};

describe("Viewport, random scrolling", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("always fills the visible range once scrolling stops", () => {
    expect(findBlankPages(false)).toEqual({ count: 0 });
  });

  it("always fills the visible range, when rows can arrive before the range request is acked", () => {
    expect(findBlankPages(true)).toEqual({ count: 0 });
  });
});
