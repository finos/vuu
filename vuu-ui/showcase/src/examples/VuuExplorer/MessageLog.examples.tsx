import type { InspectedMessage } from "@vuu-ui/vuu-data-remote";
import { MessageLogClient, MessageLogPanel } from "@vuu-ui/explorer";
import { useState } from "react";

const columns = ["ric", "bid", "ask"];

/**
 * A client with messages about one viewport, as the Vuu worker would report
 * them: opening it, rows (the first without values), a range change and a
 * failed RPC.
 */
const createClient = () => {
  const client = new MessageLogClient();
  const { store } = client;
  store.handleMessage(1, {
    type: "hello",
    capture: { level: "metrics" },
    version: 1,
    viewports: [],
  });
  let id = 0;
  let time = Date.now() - 5_000;
  const message = (
    direction: "in" | "out",
    body: { type: string } & Record<string, unknown>,
    requestId = "NA",
    extra: Partial<InspectedMessage> = {},
  ): InspectedMessage => {
    const text = JSON.stringify({ requestId, body });
    time += 120;
    const viewPortId = body.viewPortId as string | undefined;
    return {
      direction,
      id: ++id,
      requestId,
      size: text.length,
      text,
      time,
      type: body.type,
      viewports: viewPortId ? [{ id: viewPortId }] : undefined,
      ...extra,
    };
  };
  const config = {
    columns,
    filterSpec: { filter: "" },
    groupBy: [],
    range: { from: 0, to: 30 },
    sort: { sortDefs: [] },
  };
  const rows = (values: [string, number, number][]) =>
    message(
      "in",
      {
        type: "TABLE_ROW",
        rows: values.map(([rowKey, bid, ask], rowIndex) => ({
          data: [rowKey, bid, ask],
          rowIndex,
          rowKey,
          updateType: "U",
          viewPortId: "vp-1",
        })),
      },
      "NA",
      { viewports: [{ id: "vp-1", rowCount: 2, rows: values.length }] },
    );
  store.handleMessage(1, {
    type: "messages",
    batch: 1,
    cost: 0,
    messages: [
      message(
        "out",
        {
          ...config,
          table: { module: "SIMUL", table: "instrumentPrices" },
          type: "CREATE_VP",
        },
        "client-vp",
      ),
      message(
        "in",
        {
          ...config,
          table: "instrumentPrices",
          type: "CREATE_VP_SUCCESS",
          viewPortId: "vp-1",
        },
        "client-vp",
      ),
      message("in", { type: "TABLE_ROW", rows: [] }, "NA", {
        text: undefined,
        viewports: [{ id: "vp-1", rowCount: 2, rows: 2 }],
      }),
      rows([
        ["AAPL.L", 101.5, 102],
        ["MSFT.L", 220.1, 220.4],
      ]),
      message(
        "out",
        { from: 0, to: 60, type: "CHANGE_VP_RANGE", viewPortId: "vp-1" },
        "range-1",
      ),
      message(
        "in",
        {
          from: 0,
          to: 60,
          type: "CHANGE_VP_RANGE_SUCCESS",
          viewPortId: "vp-1",
        },
        "range-1",
      ),
      rows([["AAPL.L", 101.75, 102]]),
      message(
        "out",
        {
          context: { type: "VIEWPORT_CONTEXT", viewPortId: "vp-1" },
          rpcName: "freezeTable",
          type: "RPC_REQUEST",
          viewPortId: "vp-1",
        },
        "rpc-1",
      ),
      message(
        "in",
        {
          result: { errorMessage: "No such RPC", type: "ERROR_RESULT" },
          type: "RPC_RESPONSE",
          viewPortId: "vp-1",
        },
        "rpc-1",
      ),
    ],
  });
  return client;
};

/**
 * The Explorer's message log for one table, on messages made up for it.
 *
 * tags=data-consumer
 */
export const MessageLog = () => {
  const [client] = useState(createClient);
  return (
    <div style={{ height: 800, position: "relative", width: 540 }}>
      <MessageLogPanel client={client} clientViewportId="client-vp" />
    </div>
  );
};

/**
 * The message log of a table the server has not opened yet.
 *
 * tags=data-consumer
 */
export const MessageLogEmpty = () => {
  const [client] = useState(() => new MessageLogClient());
  return (
    <div style={{ height: 400, position: "relative", width: 540 }}>
      <MessageLogPanel client={client} clientViewportId="client-vp" />
    </div>
  );
};
