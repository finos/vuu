import "./global-mocks";
import { describe, expect, it } from "vitest";
import {
  changeRange,
  clientRows,
  rows,
  serverProxyHarness,
  size,
  viewportUpdate,
} from "./server-proxy-dsl";

const vpSize = 1000;

/**
 * The server only sends rows within its current range, the last one requested.
 * Once a newer range request is sent, rows for an earlier one may never arrive.
 */
describe("scrolling, range requests superseded before they are filled", () => {
  const scrolledToTop = async () => {
    const t = await serverProxyHarness({ bufferSize: 10 });
    t.server.sends(size(vpSize), rows(0, 20, { vpSize }));
    t.discard();
    return t;
  };

  it("requests a range again when scrolling back to it, if the earlier request was never filled", async () => {
    const t = await scrolledToTop();

    t.client.setRange(200, 210);
    t.expectServer(changeRange(190, 220));
    t.client.setRange(500, 510);
    t.expectServer(changeRange(490, 520));

    t.server.acksRange(190, 220);
    t.server.acksRange(490, 520);
    // no rows are sent for 190..220
    t.server.sends(rows(490, 520, { vpSize }));
    t.discard();

    t.client.setRange(200, 210);
    t.expectServer(changeRange(190, 220));
    t.server.acksRange(190, 220);
    t.server.sends(rows(190, 220, { vpSize }));
    t.expectClient(viewportUpdate({ rows: clientRows(200, 210, { key: 0 }) }));
  });

  it("requests a range again when scrolling back to it before either request is acked", async () => {
    const t = await scrolledToTop();

    t.client.setRange(200, 210);
    t.expectServer(changeRange(190, 220));
    t.client.setRange(500, 510);
    t.expectServer(changeRange(490, 520));

    t.client.setRange(200, 210);
    t.expectServer(changeRange(190, 220));
  });

  it("requests a range held in cache, if the server has since been asked for a different range", async () => {
    const t = await scrolledToTop();

    t.client.setRange(500, 510);
    t.expectServer(changeRange(490, 520));

    // Not acked yet, so the cache still holds 0..20. The server is moving to
    // 490..520 and would send no updates for these rows.
    t.client.setRange(2, 12);
    t.expectServer(changeRange(0, 22));
  });

  it("does not repeat a request while scrolling within the range last requested", async () => {
    const t = await scrolledToTop();

    t.client.setRange(200, 210);
    t.expectServer(changeRange(190, 220));

    t.client.setRange(203, 213);
    t.expectServer();
    t.server.acksRange(190, 220);
    t.client.setRange(205, 215);
    t.expectServer();
  });

  it("keeps buffered rows which arrive before the range request is acked", async () => {
    const t = await scrolledToTop();

    t.client.setRange(200, 210);
    t.server.sends(rows(190, 220, { vpSize }));
    t.server.acksRange(190, 220);
    t.discard();

    t.client.setRange(205, 215);
    t.expectClient(
      viewportUpdate({
        range: [205, 215],
        rows: clientRows(210, 215, { key: 0 }),
      }),
    );
  });

  it("resubscribes with the current range after a reconnect, not the original one", async () => {
    const t = await scrolledToTop();
    t.client.setRange(200, 210);
    t.server.acksRange(190, 220);
    t.server.sends(rows(190, 220, { vpSize }));
    t.discard();

    t.connection.status("reconnected");
    t.expectServer(
      expect.objectContaining({
        body: expect.objectContaining({
          type: "CREATE_VP",
          range: { from: 190, to: 220 },
        }),
      }),
    );
  });

  it("sends every visible row again when client asks for rows to be resent", async () => {
    const t = await scrolledToTop();

    t.client.setRange(0, 10);
    t.expectClient();
    t.client.send({
      viewport: "client-vp-1",
      type: "setViewRange",
      range: { from: 0, to: 10 },
      resendRows: true,
    });
    t.expectClient(
      viewportUpdate({
        range: [0, 10],
        rows: clientRows(0, 10, { key: 0 }),
      }),
    );
  });
});
