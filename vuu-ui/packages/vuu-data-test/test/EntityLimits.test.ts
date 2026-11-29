import type { DataSourceConfig } from "@vuu-ui/vuu-data-types";
import type { VuuRowDataItemType } from "@vuu-ui/vuu-protocol-types";
import { describe, expect, it } from "vitest";
import {
  LimitsModule,
  limitsSchemas,
  validateEntityLimitValue,
} from "../src/limits";
import type { Table } from "../src/Table";
import type { TickingArrayDataSource } from "../src/TickingArrayDataSource";

const columns = limitsSchemas.entityLimits.columns.map(({ name }) => name);

let viewportCount = 0;

/** Waits for the source table's effective values to be resolved. */
const resolved = () => new Promise<void>((resolve) => queueMicrotask(resolve));

const setup = () => {
  const module = new LimitsModule();
  const dataSource = module.createDataSource(
    "entityLimits",
    `entity-limits-vp-${++viewportCount}`,
    { columns } as DataSourceConfig,
  ) as TickingArrayDataSource;
  const { entityLimits } = module.tables;

  const valuesOf = (table: Table, key: string) => {
    const values = table.findByKey(key);
    if (values === undefined) throw Error(`no row ${key}`);
    return Object.fromEntries(
      table.schema.columns.map(({ name }) => [name, values[table.map[name]]]),
    ) as Record<string, VuuRowDataItemType>;
  };
  const row = (key: string) => valuesOf(entityLimits, key);

  const editSession = async () => {
    const session = (await dataSource.createSessionDataSource(
      "All",
      "edit",
    )) as TickingArrayDataSource;
    const sessionTable = (
      module as unknown as { getSessionTable(name: string): Table }
    ).getSessionTable(session.table?.table as string);
    return {
      session,
      sessionRow: (key: string) => valuesOf(sessionTable, key),
    };
  };

  return { dataSource, editSession, module, row };
};

describe("validateEntityLimitValue", () => {
  it("accepts blank, or a number greater than zero, for a metric", () => {
    expect(validateEntityLimitValue("var", null as never)).toBeUndefined();
    expect(validateEntityLimitValue("var", "")).toBeUndefined();
    expect(validateEntityLimitValue("var", 10)).toBeUndefined();
    expect(validateEntityLimitValue("var", 0)).toBe(
      "var must be a number greater than zero",
    );
    expect(validateEntityLimitValue("name", "anything")).toBeUndefined();
  });
});

describe("LimitsModule entityLimits", () => {
  it("has a row per entity, with its parent", () => {
    const { module, row } = setup();
    expect(module.tables.entityLimits.data).toHaveLength(12);
    expect(row("DESK-EQD")).toMatchObject({
      name: "Equity derivatives",
      parent_id: "LE-UK",
      entity_type: "Desk",
    });
  });

  it("resolves effective values down the tree", () => {
    const { row } = setup();
    // override: the nearest own value applies, higher or lower
    expect(row("LE-UK")).toMatchObject({
      max_order_qty: null,
      max_order_qty_eff: 1_000_000,
    });
    expect(row("BOOK-EQD-01").max_order_qty_eff).toBe(250_000);
    expect(row("BOOK-EQD-02").max_order_qty_eff).toBe(50_000);
    expect(row("BOOK-RATES-01").max_order_notional_eff).toBe(100_000_000);
    // cap: an entity can only go lower
    expect(row("BOOK-RATES-01").var_eff).toBe(4_000_000);
    expect(row("BOOK-CASH-01").drawdown_eff).toBe(500_000);
    expect(row("TRD-JSMITH").drawdown_eff).toBe(250_000);
  });

  it("a cap above the parent's applies the parent's", async () => {
    const { module, row } = setup();
    module.tables.entityLimits.update("DESK-RATES", "var", 6_000_000);
    expect(row("DESK-RATES").var_eff).toBe(4_000_000);
  });

  it("an edit cascades to every entity below that doesn't set its own", async () => {
    const { module, row } = setup();
    const { entityLimits } = module.tables;
    entityLimits.update("FIRM", "max_order_qty", 2_000_000);
    await resolved();
    expect(row("LE-US").max_order_qty_eff).toBe(2_000_000);
    expect(row("BOOK-RATES-01").max_order_qty_eff).toBe(2_000_000);
    expect(row("BOOK-EQD-01").max_order_qty_eff).toBe(250_000);

    entityLimits.update("DESK-EQD", "max_order_qty", null);
    await resolved();
    expect(row("BOOK-EQD-01").max_order_qty_eff).toBe(2_000_000);
    expect(row("BOOK-EQD-02").max_order_qty_eff).toBe(50_000);
  });

  it("a listener is sent the changed row before the effective values that follow", async () => {
    const { module } = setup();
    const { entityLimits } = module.tables;
    const { map } = entityLimits;
    const deskUpdates: number[] = [];
    entityLimits.on("update", (row) => {
      if (row[map.entity_id] === "DESK-EQD") {
        deskUpdates.push(row[map.max_order_qty_eff] as number);
      }
    });
    entityLimits.update("DESK-EQD", "max_order_qty", null);
    await resolved();
    expect(deskUpdates.at(-1)).toBe(1_000_000);
  });

  it("an edit session resolves its own effective values, then saves them", async () => {
    const { editSession, row } = setup();
    const { session, sessionRow } = await editSession();
    await session.editCell("LE-UK", "orders_per_sec", 300);
    expect(sessionRow("BOOK-CASH-01").orders_per_sec_eff).toBe(300);
    expect(sessionRow("BOOK-EQD-01").orders_per_sec_eff).toBe(200);
    expect(row("BOOK-CASH-01").orders_per_sec_eff).toBe(500);

    await session.endEditSession(true);
    expect(row("LE-UK").orders_per_sec).toBe(300);
    expect(row("BOOK-CASH-01").orders_per_sec_eff).toBe(300);
  });

  it("names a broken cap in vuuMsg, and saves nothing until it is fixed", async () => {
    const { editSession, row } = setup();
    const { session, sessionRow } = await editSession();
    await session.editCell("DESK-RATES", "var", 6_000_000);
    await session.editCell("LE-UK", "max_order_qty", 750_000);
    expect(sessionRow("DESK-RATES").vuuMsg).toBe(
      "VaR 6000000 is above 4000000, the limit of LE-US",
    );
    await expect(session.endEditSession(true)).rejects.toThrow(
      "nothing saved: VaR 6000000 is above 4000000, the limit of LE-US",
    );
    expect(row("LE-UK").max_order_qty).toBe(null);

    // raising the parent's cap fixes it
    await session.editCell("LE-US", "var", 8_000_000);
    expect(sessionRow("DESK-RATES").vuuMsg).toBe("");
    await session.endEditSession(true);
    expect(row("DESK-RATES").var_eff).toBe(6_000_000);
    expect(row("LE-UK").max_order_qty).toBe(750_000);
  });

  it("a cascade that breaks a cap below is named on the row below", async () => {
    const { editSession } = setup();
    const { session, sessionRow } = await editSession();
    await session.editCell("DESK-EQD", "drawdown", 200_000);
    expect(sessionRow("TRD-JSMITH").vuuMsg).toBe(
      "Drawdown 250000 is above 200000, the limit of DESK-EQD",
    );
  });
});

describe("getOwnValuesBelow", () => {
  const ownValuesBelow = (
    dataSource: TickingArrayDataSource,
    key: string,
    column: string,
  ) =>
    dataSource.rpcRequest?.({
      params: { column, key },
      rpcName: "getOwnValuesBelow",
      type: "RPC_REQUEST",
    });

  it("lists the rows below, at any depth, that set their own value", async () => {
    const { dataSource } = setup();
    expect(await ownValuesBelow(dataSource, "LE-UK", "max_order_qty")).toEqual({
      data: [
        { key: "DESK-EQD", value: 250_000 },
        { key: "BOOK-EQD-02", value: 50_000 },
      ],
      type: "SUCCESS_RESULT",
    });
    expect(
      await ownValuesBelow(dataSource, "DESK-CASH", "max_order_qty"),
    ).toEqual({ data: [], type: "SUCCESS_RESULT" });
  });

  it("an edit session lists its own values", async () => {
    const { editSession } = setup();
    const { session } = await editSession();
    await session.editCell("BOOK-CASH-01", "var", 1_000_000);
    await session.editCell("DESK-EQD", "max_order_qty", null);
    expect(await ownValuesBelow(session, "LE-UK", "var")).toEqual({
      data: [{ key: "BOOK-CASH-01", value: 1_000_000 }],
      type: "SUCCESS_RESULT",
    });
    expect(await ownValuesBelow(session, "LE-UK", "max_order_qty")).toEqual({
      data: [{ key: "BOOK-EQD-02", value: 50_000 }],
      type: "SUCCESS_RESULT",
    });
  });
});
