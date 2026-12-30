import type { VuuRange } from "@vuu-ui/vuu-protocol-types";
import { describe, expect, it, vi } from "vitest";
import { BaseDataSource } from "../../src/datasource/BaseDataSource";
import { BusyOperations } from "../../src/datasource/BusyOperations";

class TestDataSource extends BaseDataSource {
  confirmPendingChanges() {
    this.confirmConfigChange();
  }
  rangeRequest(_range: VuuRange) {}
}

const deferred = () => {
  let resolve: () => void = () => undefined;
  let reject: (reason: unknown) => void = () => undefined;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, reject, resolve };
};

describe("BusyOperations", () => {
  it("is busy from the start of the first operation to the end of the last", () => {
    const onChange = vi.fn();
    const operations = new BusyOperations(onChange);
    expect(operations.busy).toBe(false);

    const endFirst = operations.begin();
    const endSecond = operations.begin();
    expect(operations.busy).toBe(true);
    expect(onChange.mock.calls).toEqual([[true]]);

    endFirst();
    expect(operations.busy).toBe(true);
    endSecond();
    expect(operations.busy).toBe(false);
    expect(onChange.mock.calls).toEqual([[true], [false]]);
  });

  it("ends an operation once, however often its end is called", () => {
    const operations = new BusyOperations(() => undefined);
    const endFirst = operations.begin();
    const endSecond = operations.begin();
    endFirst();
    endFirst();
    expect(operations.busy).toBe(true);
    endSecond();
    expect(operations.busy).toBe(false);
  });

  it("is busy until a tracked promise resolves, and returns its value", async () => {
    const operations = new BusyOperations(() => undefined);
    const result = operations.track(Promise.resolve(42));
    expect(operations.busy).toBe(true);
    await expect(result).resolves.toBe(42);
    expect(operations.busy).toBe(false);
  });

  it("is busy until a tracked promise rejects, and passes on the rejection", async () => {
    const operations = new BusyOperations(() => undefined);
    const { promise, reject } = deferred();
    const result = operations.track(promise);
    reject(Error("failed"));
    await expect(result).rejects.toThrow("failed");
    expect(operations.busy).toBe(false);
  });
});

describe("BaseDataSource busy", () => {
  it("emits busy while an operation passed to whileBusy is running", async () => {
    const dataSource = new TestDataSource({});
    const onBusy = vi.fn();
    dataSource.on("busy", onBusy);
    const { promise, resolve } = deferred();

    const result = dataSource.whileBusy(promise);
    expect(dataSource.busy).toBe(true);
    resolve();
    await result;

    expect(dataSource.busy).toBe(false);
    expect(onBusy.mock.calls).toEqual([[true], [false]]);
  });

  it("is busy while a config change awaits confirmation", () => {
    const dataSource = new TestDataSource({});
    const onBusy = vi.fn();
    dataSource.on("busy", onBusy);

    dataSource.impendingConfig = {
      ...dataSource.config,
      groupBy: ["ccy"],
    };
    expect(dataSource.busy).toBe(true);

    dataSource.confirmPendingChanges();
    expect(dataSource.busy).toBe(false);
    expect(onBusy.mock.calls).toEqual([[true], [false]]);
  });

  it("is no longer busy when config is set over a change that awaits confirmation", () => {
    const dataSource = new TestDataSource({});
    dataSource.impendingConfig = {
      ...dataSource.config,
      groupBy: ["ccy"],
    };
    dataSource.config = { ...dataSource.config, groupBy: [] };
    expect(dataSource.busy).toBe(false);
  });

  it("stays busy until both a whileBusy operation and a config change end", async () => {
    const dataSource = new TestDataSource({});
    const { promise, resolve } = deferred();
    const result = dataSource.whileBusy(promise);
    dataSource.impendingConfig = {
      ...dataSource.config,
      groupBy: ["ccy"],
    };

    dataSource.confirmPendingChanges();
    expect(dataSource.busy).toBe(true);
    resolve();
    await result;
    expect(dataSource.busy).toBe(false);
  });
});
