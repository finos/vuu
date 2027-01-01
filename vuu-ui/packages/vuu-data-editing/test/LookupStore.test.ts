import type {
  DataSource,
  DataSourceConstructorProps,
  DataSourceRow,
  DataSourceSubscribeCallback,
  DataSourceSubscribeProps,
} from "@vuu-ui/vuu-data-types";
import type { VuuRange } from "@vuu-ui/vuu-protocol-types";
import type { DataSourceConstructor } from "@vuu-ui/vuu-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getLookupSnapshot,
  type LookupSpec,
  RELEASE_DELAY,
  retainLookup,
} from "../src/lookup-values/LookupStore";

class FakeDataSource {
  callback?: DataSourceSubscribeCallback;
  range: VuuRange = { from: 0, to: 0 };
  unsubscribed = false;
  constructor(public props: DataSourceConstructorProps) {}
  subscribe(
    { range }: DataSourceSubscribeProps,
    callback: DataSourceSubscribeCallback,
  ) {
    if (range) this.range = range;
    this.callback = callback;
    return Promise.resolve();
  }
  unsubscribe() {
    this.unsubscribed = true;
  }
  send(message: Record<string, unknown>) {
    this.callback?.({ clientViewportId: "vp-1", ...message } as never);
  }
}

/** A data source constructor whose instances the test can reach. */
const createFakeDataSource = () => {
  const instances: FakeDataSource[] = [];
  const VuuDataSource = class extends FakeDataSource {
    constructor(props: DataSourceConstructorProps) {
      super(props);
      instances.push(this);
    }
  } as unknown as DataSourceConstructor & { new (): DataSource };
  return { instances, VuuDataSource };
};

const row = (index: number, ...values: Array<string | number>) =>
  [
    index,
    index,
    true,
    false,
    0,
    0,
    `key-${index}`,
    0,
    0,
    false,
    ...values,
  ] as unknown as DataSourceRow;

const exchanges: LookupSpec = {
  columns: ["code", "description"],
  table: { module: "SIMUL", table: "exchanges" },
};

const noop = () => undefined;

describe("LookupStore", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shares one subscription between users of the same lookup", () => {
    const { instances, VuuDataSource } = createFakeDataSource();
    const releaseA = retainLookup(VuuDataSource, exchanges, noop);
    const releaseB = retainLookup(VuuDataSource, { ...exchanges }, noop);
    expect(instances).toHaveLength(1);
    releaseA();
    releaseB();
  });

  it("keeps lookups with different columns or filters apart", () => {
    const { instances, VuuDataSource } = createFakeDataSource();
    const releases = [
      retainLookup(VuuDataSource, exchanges, noop),
      retainLookup(
        VuuDataSource,
        { ...exchanges, columns: ["code", "name"] },
        noop,
      ),
      retainLookup(VuuDataSource, { ...exchanges, filter: 'code = "X"' }, noop),
    ];
    expect(instances).toHaveLength(3);
    expect(instances[2].props.filterSpec).toEqual({ filter: 'code = "X"' });
    for (const release of releases) release();
  });

  it("keeps the lookups of different data source constructors apart", () => {
    const local = createFakeDataSource();
    const remote = createFakeDataSource();
    const releaseLocal = retainLookup(local.VuuDataSource, exchanges, noop);
    const releaseRemote = retainLookup(remote.VuuDataSource, exchanges, noop);
    expect(local.instances).toHaveLength(1);
    expect(remote.instances).toHaveLength(1);
    releaseLocal();
    releaseRemote();
  });

  it("is loading until the first rows arrive, then notifies its listeners", () => {
    const { instances, VuuDataSource } = createFakeDataSource();
    const listener = vi.fn();
    const release = retainLookup(VuuDataSource, exchanges, listener);
    expect(getLookupSnapshot(VuuDataSource, exchanges).loading).toBe(true);

    instances[0].send({ type: "subscribed", columns: ["code", "description"] });
    instances[0].send({
      type: "viewport-update",
      mode: "batch",
      rows: [row(0, "XLON", "London"), row(1, "XNYS", "New York")],
      size: 2,
    });

    const snapshot = getLookupSnapshot(VuuDataSource, exchanges);
    expect(snapshot.loading).toBe(false);
    expect(snapshot.columns).toEqual(["code", "description"]);
    expect(snapshot.rows.map((r) => r[10])).toEqual(["XLON", "XNYS"]);
    expect(listener).toHaveBeenCalledTimes(1);
    release();
  });

  it("finishes loading when the lookup table is empty", () => {
    const { instances, VuuDataSource } = createFakeDataSource();
    const release = retainLookup(VuuDataSource, exchanges, noop);
    instances[0].send({ type: "viewport-update", mode: "size-only", size: 0 });
    const snapshot = getLookupSnapshot(VuuDataSource, exchanges);
    expect(snapshot.loading).toBe(false);
    expect(snapshot.rows).toEqual([]);
    release();
  });

  it("merges an update of some rows into the rows it already has", () => {
    const { instances, VuuDataSource } = createFakeDataSource();
    const release = retainLookup(VuuDataSource, exchanges, noop);
    instances[0].send({
      type: "viewport-update",
      mode: "batch",
      rows: [row(0, "XLON", "London"), row(1, "XNYS", "New York")],
      size: 2,
    });
    instances[0].send({
      type: "viewport-update",
      mode: "update",
      rows: [row(1, "XNYS", "NYSE")],
    });

    const { rows } = getLookupSnapshot(VuuDataSource, exchanges);
    expect(rows.map((r) => r[11])).toEqual(["London", "NYSE"]);
    release();
  });

  it("drops rows beyond a reduced size", () => {
    const { instances, VuuDataSource } = createFakeDataSource();
    const release = retainLookup(VuuDataSource, exchanges, noop);
    instances[0].send({
      type: "viewport-update",
      mode: "batch",
      rows: [row(0, "XLON", "London"), row(1, "XNYS", "New York")],
      size: 2,
    });
    instances[0].send({ type: "viewport-update", mode: "size-only", size: 1 });
    instances[0].send({
      type: "viewport-update",
      mode: "update",
      rows: [row(0, "XLON", "LSE")],
    });

    const { rows } = getLookupSnapshot(VuuDataSource, exchanges);
    expect(rows.map((r) => r[11])).toEqual(["LSE"]);
    release();
  });

  it("widens its range to load the whole table", () => {
    const { instances, VuuDataSource } = createFakeDataSource();
    const release = retainLookup(VuuDataSource, exchanges, noop);
    expect(instances[0].range).toEqual({ from: 0, to: 100 });
    instances[0].send({
      type: "viewport-update",
      mode: "size-only",
      size: 250,
    });
    expect(instances[0].range).toEqual({ from: 0, to: 250 });
    release();
  });

  it("unsubscribes a short time after its last user releases it", () => {
    const { instances, VuuDataSource } = createFakeDataSource();
    const releaseA = retainLookup(VuuDataSource, exchanges, noop);
    const releaseB = retainLookup(VuuDataSource, exchanges, noop);
    releaseA();
    vi.advanceTimersByTime(RELEASE_DELAY);
    expect(instances[0].unsubscribed).toBe(false);

    releaseB();
    vi.advanceTimersByTime(RELEASE_DELAY - 1);
    expect(instances[0].unsubscribed).toBe(false);
    vi.advanceTimersByTime(1);
    expect(instances[0].unsubscribed).toBe(true);
    expect(getLookupSnapshot(VuuDataSource, exchanges).loading).toBe(true);
  });

  it("keeps its subscription when used again within the release delay", () => {
    const { instances, VuuDataSource } = createFakeDataSource();
    retainLookup(VuuDataSource, exchanges, noop)();
    vi.advanceTimersByTime(RELEASE_DELAY / 2);
    const release = retainLookup(VuuDataSource, exchanges, noop);
    vi.advanceTimersByTime(RELEASE_DELAY);
    expect(instances).toHaveLength(1);
    expect(instances[0].unsubscribed).toBe(false);
    release();
  });

  it("reports a failed subscription", () => {
    const { instances, VuuDataSource } = createFakeDataSource();
    const release = retainLookup(VuuDataSource, exchanges, noop);
    instances[0].send({ type: "subscribe-failed", msg: "no such table" });
    const { error, loading } = getLookupSnapshot(VuuDataSource, exchanges);
    expect(loading).toBe(false);
    expect(error?.message).toBe(
      "[LookupStore] subscription to exchanges failed: no such table",
    );
    release();
  });
});
