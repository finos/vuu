import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RangeRequestSender } from "../src/RangeRequestSender";

const range = (from: number, to = from + 10) => ({ from, to });

describe("RangeRequestSender", () => {
  const send = vi.fn();
  let sender: RangeRequestSender;

  beforeEach(() => {
    vi.useFakeTimers();
    send.mockClear();
    sender = new RangeRequestSender(send);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  describe("strategies", () => {
    it("none, sends every range immediately", () => {
      sender.request(range(0));
      sender.request(range(100));
      expect(send.mock.calls).toEqual([
        [range(0), false],
        [range(100), false],
      ]);
    });

    it("throttle, sends first range immediately, then the latest every 80ms", () => {
      sender.strategy = "throttle";
      sender.request(range(0));
      sender.request(range(100));
      sender.request(range(200));
      expect(send.mock.calls).toEqual([[range(0), false]]);
      vi.advanceTimersByTime(80);
      expect(send).toHaveBeenCalledTimes(2);
      expect(send).toHaveBeenLastCalledWith(range(200), false);
      sender.request(range(300));
      expect(send).toHaveBeenCalledTimes(2);
      vi.advanceTimersByTime(80);
      expect(send).toHaveBeenLastCalledWith(range(300), false);
    });

    it("debounce, sends only the latest range, 50ms after the last request", () => {
      sender.strategy = "debounce";
      sender.request(range(0));
      vi.advanceTimersByTime(40);
      sender.request(range(100));
      vi.advanceTimersByTime(40);
      expect(send).not.toHaveBeenCalled();
      vi.advanceTimersByTime(10);
      expect(send.mock.calls).toEqual([[range(100), false]]);
    });
  });

  describe("when strategy changes", () => {
    it("never sends an earlier range after a later one, debounce to throttle", () => {
      sender.strategy = "debounce";
      sender.request(range(100));
      sender.strategy = "throttle";
      sender.request(range(200));
      vi.advanceTimersByTime(500);
      expect(send.mock.calls.map(([r]) => r)).toEqual([range(200)]);
    });

    it("never sends an earlier range after a later one, throttle to debounce", () => {
      sender.strategy = "throttle";
      sender.request(range(0));
      sender.request(range(100));
      sender.strategy = "debounce";
      sender.request(range(200));
      vi.advanceTimersByTime(500);
      expect(send.mock.calls.map(([r]) => r)).toEqual([range(0), range(200)]);
    });

    it("never sends an earlier range after a later one, throttle to none", () => {
      sender.strategy = "throttle";
      sender.request(range(0));
      sender.request(range(100));
      sender.strategy = "none";
      sender.request(range(200));
      vi.advanceTimersByTime(500);
      expect(send.mock.calls.map(([r]) => r)).toEqual([range(0), range(200)]);
    });
  });

  describe("resendRows", () => {
    beforeEach(() => {
      sender.strategy = "throttle";
      sender.request(range(100));
      send.mockClear();
    });

    it("is set when client has returned to a range the worker never saw it leave", () => {
      sender.request(range(500));
      sender.request(range(100));
      vi.advanceTimersByTime(80);
      expect(send.mock.calls).toEqual([[range(100), true]]);
    });

    it("is set when client has kept only some of the rows", () => {
      sender.request(range(106));
      sender.request(range(102));
      vi.advanceTimersByTime(80);
      expect(send.mock.calls).toEqual([[range(102), true]]);
    });

    it("is not set when scrolling in one direction, no rows needed have been lost", () => {
      sender.request(range(102));
      sender.request(range(104));
      vi.advanceTimersByTime(80);
      expect(send.mock.calls).toEqual([[range(104), false]]);
    });

    it("is not set again once rows have been resent", () => {
      sender.request(range(500));
      sender.request(range(100));
      vi.advanceTimersByTime(80);
      sender.request(range(102));
      vi.advanceTimersByTime(80);
      expect(send).toHaveBeenLastCalledWith(range(102), false);
    });
  });

  describe("reset", () => {
    it("discards a range not yet sent", () => {
      sender.strategy = "debounce";
      sender.request(range(100));
      sender.reset();
      vi.advanceTimersByTime(500);
      expect(send).not.toHaveBeenCalled();
    });

    it("takes account of the range sent with subscribe", () => {
      sender.strategy = "debounce";
      sender.reset(range(0));
      sender.request(range(100));
      sender.request(range(0));
      vi.advanceTimersByTime(50);
      expect(send.mock.calls).toEqual([[range(0), true]]);
    });
  });
});
