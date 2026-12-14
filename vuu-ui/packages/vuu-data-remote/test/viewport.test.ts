import "./global-mocks";
import { describe, expect, it } from "vitest";
import {
  changeRangeBody,
  createVpBody,
  rows,
  size,
  subscribedMessage,
  viewportHarness,
} from "./server-proxy-dsl";

describe("Viewport", () => {
  describe("constructor", () => {
    it("initial status is empty", () => {
      expect(viewportHarness().status).toEqual("");
    });
  });

  describe("subscribe", () => {
    it("uses constructor params to construct subscribe message", () => {
      // default bufferSize is 50
      const v = viewportHarness({ range: [0, 0] });
      expect(v.subscribe()).toEqual(createVpBody({ range: [0, 0] }));
    });

    it("sets status to subscribing", () => {
      const v = viewportHarness();
      v.subscribe();
      expect(v.status).toEqual("subscribing");
    });

    it("uses bufferSize when constructing range", () => {
      const v = viewportHarness({ bufferSize: 100, range: [0, 0] });
      expect(v.subscribe()).toEqual(createVpBody({ range: [0, 0] }));
    });

    it("applies bufferSize to existing range", () => {
      const v = viewportHarness({ bufferSize: 100, range: [0, 100] });
      expect(v.subscribe()).toEqual(createVpBody({ range: [0, 200] }));
    });

    it("splits bufferSize around existing range", () => {
      const v = viewportHarness({ bufferSize: 100, range: [100, 200] });
      expect(v.subscribe()).toEqual(createVpBody({ range: [0, 300] }));
    });
  });

  describe("subscribed", () => {
    it("sets status to subscribed", () => {
      const v = viewportHarness();
      v.subscribed({ ackRange: [0, 50] });
      expect(v.status).toEqual("subscribed");
    });

    it("echos back subscription details, enriching values sent by server", () => {
      const v = viewportHarness();
      expect(v.subscribed({ ackRange: [0, 50] })).toEqual(
        subscribedMessage({ range: [0, 50] }),
      );
    });
  });

  describe("pending range requests", () => {
    it("holds requests in pending queue, marking them when acked, until first rows received", () => {
      const v = viewportHarness({ bufferSize: 10 });
      v.subscribed();
      v.receives(size(), rows(0, 20));

      v.setRange(50, 60);
      expect(v.state().pendingRanges).toEqual([
        { from: 40, to: 70, acked: undefined },
      ]);

      v.acksRange(50, 60);
      expect(v.state().pendingRanges).toEqual([
        { from: 40, to: 70, acked: true },
      ]);

      v.receives(rows(50, 60));
      expect(v.state().pendingRanges).toEqual([]);
    });
  });

  describe("maxRangeEnd", () => {
    it("caps CHANGE_VP_RANGE to maxRangeEnd from tableSchema", () => {
      const v = viewportHarness({ bufferSize: 10 });
      v.subscribed({ ackRange: [0, 20], maxRangeEnd: 60 });

      expect(v.setRange(55, 65).serverRequest).toEqual(changeRangeBody(45, 60));
    });

    it("applies maxRangeEnd even when rowCount is not yet known", () => {
      const v = viewportHarness({ bufferSize: 10 });
      v.subscribed({ ackRange: [0, 20], maxRangeEnd: 80 });

      expect(v.setRange(75, 85).serverRequest).toEqual(changeRangeBody(65, 80));
    });
  });

  describe("range requests while an earlier request is pending", () => {
    // bufferSize 20 expands 50..60 to 30..80
    const pending30to80 = () => {
      const v = viewportHarness({ bufferSize: 20 });
      v.subscribed({ ackRange: [0, 30] });
      v.receives(size(), rows(0, 30));
      expect(v.setRange(50, 60).serverRequest).toEqual(changeRangeBody(30, 80));
      return v;
    };

    it("makes no request if the pending request extends at least bufferSize / 4 beyond the range", () => {
      // margin is 5
      expect(pending30to80().setRange(65, 75).serverRequest).toBeNull();
      expect(pending30to80().setRange(35, 45).serverRequest).toBeNull();
    });

    it("makes a request if the range is closer than that to either end", () => {
      expect(pending30to80().setRange(66, 76).serverRequest).toEqual(
        changeRangeBody(46, 96),
      );
      expect(pending30to80().setRange(34, 44).serverRequest).toEqual(
        changeRangeBody(14, 64),
      );
    });

    it("considers only the latest request, not a combination of those pending", () => {
      const v = pending30to80();
      expect(v.setRange(80, 90).serverRequest).toEqual(
        changeRangeBody(60, 110),
      );
      expect(v.setRange(50, 60).serverRequest).toEqual(changeRangeBody(30, 80));
    });

    it("does not repeat an identical request when capped by maxRangeEnd", () => {
      const v = viewportHarness({ bufferSize: 10 });
      v.subscribed({ ackRange: [0, 20], maxRangeEnd: 60 });
      expect(v.setRange(50, 60).serverRequest).toEqual(changeRangeBody(40, 60));
      v.setRange(49, 59);
      expect(v.setRange(49, 59).serverRequest).toBeNull();
    });
  });

  describe("groupBy", () => {
    it("clears dataWindow when a config request with groupBy is received on a non grouped viewport", () => {
      const v = viewportHarness({ bufferSize: 10 });
      v.subscribed();
      v.receives(size(), rows(0, 20));

      v.config({ groupBy: ["col-4"] });

      expect(v.state()).toMatchObject({ rowCount: 0, cachedRowCount: 0 });
    });
  });
});
