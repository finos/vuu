import "./global-mocks";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BLANK_RANGE_WARNING_DELAY } from "../src/server-proxy/viewport";
import { rows, serverProxyHarness, size } from "./server-proxy-dsl";

const vpSize = 1000;

describe("blank range warning", () => {
  let consoleWarn: ReturnType<typeof vi.spyOn>;

  /** Subscribed and scrolled to 200..210, rows not yet received */
  const scrolled = async () => {
    const t = await serverProxyHarness({ bufferSize: 10 });
    vi.useFakeTimers();
    t.server.sends(size(vpSize), rows(0, 20, { vpSize }));
    t.client.setRange(200, 210);
    t.server.acksRange(190, 220);
    return t;
  };
  const wait = (ms = BLANK_RANGE_WARNING_DELAY) => vi.advanceTimersByTime(ms);
  const warnings = () =>
    consoleWarn.mock.calls
      .map(([message]: unknown[]) => `${message}`)
      .filter((message: string) => message.includes("blank range"));

  beforeEach(() => {
    consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("warns once, describing the state of the viewport, when visible rows do not arrive", async () => {
    await scrolled();

    wait(BLANK_RANGE_WARNING_DELAY - 1);
    expect(warnings()).toEqual([]);
    wait(1);
    expect(warnings()).toHaveLength(1);
    const [warning] = warnings();
    expect(warning).toContain("10 rows missing from client range 200:210");
    expect(warning).toContain("last requested 190:220");
    expect(warning).toContain("last acked 190:220");
    expect(warning).toContain("last rows received 0..19");

    wait(10 * BLANK_RANGE_WARNING_DELAY);
    expect(warnings()).toHaveLength(1);
  });

  it("warns when only some of the visible rows arrive", async () => {
    const t = await scrolled();
    t.server.sends(rows(190, 206, { vpSize }));
    wait();
    expect(warnings()).toEqual([
      expect.stringContaining("4 rows missing from client range 200:210"),
    ]);
  });

  it("does not warn when the rows arrive in time", async () => {
    const t = await scrolled();
    t.server.sends(rows(190, 220, { vpSize }));
    wait();
    expect(warnings()).toEqual([]);
  });

  it("does not warn when rows arrive before the ack", async () => {
    const t = await scrolled();
    t.client.setRange(500, 510);
    t.server.sends(rows(490, 520, { vpSize }));
    t.server.acksRange(490, 520);
    wait();
    expect(warnings()).toEqual([]);
  });

  it("restarts the delay on each scroll", async () => {
    const t = await scrolled();
    wait(BLANK_RANGE_WARNING_DELAY - 1);
    t.client.setRange(500, 510);
    wait(BLANK_RANGE_WARNING_DELAY - 1);
    expect(warnings()).toEqual([]);
    wait(1);
    expect(warnings()).toHaveLength(1);
  });

  it("does not count rows beyond the end of the table", async () => {
    const t = await scrolled();
    t.client.setRange(995, 1005);
    t.server.sends(rows(985, 1000, { vpSize }));
    wait();
    expect(warnings()).toEqual([]);
  });

  it("does not warn when the viewport is suspended", async () => {
    const t = await scrolled();
    t.client.suspend();
    wait();
    expect(warnings()).toEqual([]);
  });

  it("does not warn once the viewport is removed", async () => {
    const t = await scrolled();
    t.client.unsubscribe();
    t.server.receives({
      type: "REMOVE_VP_SUCCESS",
      viewPortId: "server-vp-1",
    });
    wait();
    expect(warnings()).toEqual([]);
  });

  it("warns when the server rejects a range request", async () => {
    const t = await scrolled();
    t.client.setRange(500, 510);
    t.server.receives(
      {
        type: "CHANGE_VP_RANGE_REJECT",
        viewPortId: "server-vp-1",
        msg: "range too wide",
      },
      t.requestIdOf("CHANGE_VP_RANGE"),
    );
    expect(consoleWarn).toHaveBeenCalledWith(
      expect.stringMatching(/CHANGE_VP_RANGE rejected.*range too wide/),
    );
  });
});
