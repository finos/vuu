import type { DataSourceConfig } from "@vuu-ui/vuu-data-types";
import { describe, expect, it } from "vitest";
import { LimitsModule, limitsSchemas, resolveMinimum } from "../src/limits";
import type { TickingArrayDataSource } from "../src/TickingArrayDataSource";

const columns = limitsSchemas.limitDefinitions.columns.map(({ name }) => name);

// FIRM sets a minimum of 100, DESK-EQD its own of 500
const maxOrderQty = {
  entity_id: "DESK-EQD",
  hard: 1000,
  metric: "Max order quantity",
  period: "Per order",
};

let viewportCount = 0;

const setup = async () => {
  const module = new LimitsModule();
  const dataSource = module.createDataSource(
    "limitDefinitions",
    `minimums-vp-${++viewportCount}`,
    { columns } as DataSourceConfig,
  ) as TickingArrayDataSource;
  const session = (await dataSource.createSessionDataSource(
    "All",
    "edit",
  )) as TickingArrayDataSource;
  return { dataSource, module, session };
};

describe("limit minimums", () => {
  it("resolve to an entity's own minimum, else the nearest above it", () => {
    const { limitMinimums } = new LimitsModule().tables;
    expect(
      resolveMinimum(limitMinimums, "DESK-EQD", "Max order quantity"),
    ).toEqual({ entityId: "DESK-EQD", minimum: 500 });
    expect(
      resolveMinimum(limitMinimums, "BOOK-EQD-01", "Max order quantity"),
    ).toEqual({ entityId: "DESK-EQD", minimum: 500 });
    expect(
      resolveMinimum(limitMinimums, "DESK-CASH", "Max order quantity"),
    ).toEqual({ entityId: "FIRM", minimum: 100 });
    expect(resolveMinimum(limitMinimums, "DESK-EQD", "Vega")).toBeUndefined();
  });

  it("refuse a new limit whose hard value is below the minimum", async () => {
    const { session } = await setup();
    await expect(
      session.addRow({ ...maxOrderQty, entity_id: "BOOK-EQD-01", hard: 400 }),
    ).resolves.toMatchObject({
      type: "ERROR_RESULT",
      errorMessage:
        "Hard must be at least 500 for Max order quantity, set on DESK-EQD",
    });
  });

  it("accept a hard value equal to the minimum", async () => {
    const { module, session } = await setup();
    await session.addRow({ ...maxOrderQty, hard: 500 });
    await session.endEditSession(true);
    expect(module.tables.limitDefinitions.data).toHaveLength(1);
  });

  it("refuse an edit that lowers the hard value below the minimum", async () => {
    const { dataSource, session } = await setup();
    await session.addRow(maxOrderQty);
    await session.endEditSession(true);

    const nextSession = (await dataSource.createSessionDataSource(
      "All",
      "edit",
    )) as TickingArrayDataSource;
    await expect(
      nextSession.editCell("LIM-0001", "hard", 499),
    ).resolves.toMatchObject({
      type: "ERROR_RESULT",
      errorMessage: "Hard must be at least 500 for Max order quantity",
    });
    await nextSession.editCell("LIM-0001", "hard", 600);
  });

  it("refuse a bulk edit that takes any limit below its minimum", async () => {
    const { dataSource, session } = await setup();
    await session.addRow(maxOrderQty);
    await session.addRow({ ...maxOrderQty, entity_id: "DESK-CASH" });
    await session.endEditSession(true);

    const nextSession = (await dataSource.createSessionDataSource(
      "All",
      "edit",
    )) as TickingArrayDataSource;
    // 200 keeps FIRM's minimum of 100, but not DESK-EQD's of 500
    const result = await nextSession.rpcRequest({
      params: { column: "hard", value: 200 },
      rpcName: "VP_BULK_EDIT_COLUMN_CELLS_RPC",
      type: "RPC_REQUEST",
    });
    expect(result).toMatchObject({
      type: "ERROR_RESULT",
      errorMessage: "Hard must be at least 500 for Max order quantity",
    });
  });

  it("refuse to save an imported limit below the minimum", async () => {
    const { dataSource, module } = await setup();
    const importSession = (await dataSource.createSessionDataSource(
      "Empty",
      "import",
    )) as TickingArrayDataSource;
    await expect(
      importSession.addRow({ ...maxOrderQty, hard: 50, vuuRowNum: 1 }),
    ).resolves.toMatchObject({
      type: "ERROR_RESULT",
      errorMessage: "Hard must be at least 500 for Max order quantity",
    });
    expect(module.tables.limitDefinitions.data).toHaveLength(0);
  });
});
