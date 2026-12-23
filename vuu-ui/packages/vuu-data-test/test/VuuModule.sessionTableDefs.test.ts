// Session table blueprints (sessionTableDefs), as in Scala Vuu's
// ModuleFactory.addSessionTable + createSessionTable.
import type { DataSourceConfig, TableSchema } from "@vuu-ui/vuu-data-types";
import type { RpcResult, VuuTable } from "@vuu-ui/vuu-protocol-types";
import { Range } from "@vuu-ui/vuu-utils";
import { describe, expect, it } from "vitest";
import {
  type RpcService,
  type SessionTableDef,
  sessionTableDefsFor,
  VuuModule,
} from "../src/core/module/VuuModule";
import {
  VUU_ACTION_COLUMN,
  getRowAction,
} from "../src/core/module/session-row-actions";
import { buildDataColumnMapFromSchema, Table } from "../src/Table";
import type { TickingArrayDataSource } from "../src/TickingArrayDataSource";

const schema: TableSchema = {
  columns: [
    { name: "id", serverDataType: "string" },
    { name: "name", serverDataType: "string" },
    { name: "price", serverDataType: "double" },
  ],
  key: "id",
  table: { module: "BP_TEST", table: "items" },
};

const itemsDef: SessionTableDef = { columns: schema.columns, key: "id" };

class BlueprintModule extends VuuModule<"items"> {
  protected menus = { items: undefined };
  protected schemas = { items: schema };
  protected tables: Record<"items", Table>;
  protected visualLinks = undefined;
  protected menuServices = undefined;
  protected services = { items: undefined };
  protected editableTables: readonly "items"[];
  protected sessionTableDefs: Record<string, SessionTableDef>;

  constructor({
    editable = true,
    sessionTableDefs = { "edit-items": itemsDef },
  }: {
    editable?: boolean;
    sessionTableDefs?: Record<string, SessionTableDef>;
  } = {}) {
    super("BP_TEST");
    this.tables = {
      items: new Table(
        schema,
        [
          ["A", "Alpha", 1.5],
          ["B", "Beta", 2.5],
        ],
        buildDataColumnMapFromSchema(schema),
      ),
    };
    this.editableTables = editable ? ["items"] : [];
    this.sessionTableDefs = sessionTableDefs;
  }

  get items() {
    return this.tables.items;
  }

  session(name: string) {
    return this.getSessionTable(name);
  }
}

const sourceDataSource = (module: VuuModule<"items">) =>
  module.createDataSource("items", "source-vp", {
    columns: ["id", "name"],
  } as DataSourceConfig) as TickingArrayDataSource;

const createSessionTable = (
  ds: TickingArrayDataSource,
  params: Record<string, unknown>,
) =>
  ds.rpcRequest({
    type: "RPC_REQUEST",
    rpcName: "createSessionTable",
    params,
  } as never) as Promise<RpcResult>;

const sessionTableName = (result: RpcResult) => {
  if (result.type === "ERROR_RESULT") throw Error(result.errorMessage);
  return (result.data as { table: VuuTable }).table.table;
};

const error = (errorMessage: string): RpcResult => ({
  type: "ERROR_RESULT",
  errorMessage,
});

describe("VuuModule session table blueprints", () => {
  it("requires a sessionType", async () => {
    const ds = sourceDataSource(new BlueprintModule());
    expect(await createSessionTable(ds, { copyOption: "All" })).toEqual(
      error("Session type undefined"),
    );
  });

  it("fails when no blueprint is defined, there is no fallback", async () => {
    const ds = sourceDataSource(new BlueprintModule());
    expect(
      await createSessionTable(ds, {
        copyOption: "All",
        sessionType: "export",
      }),
    ).toEqual(error("session table export-items is not defined"));
    expect(
      await createSessionTable(ds, {
        copyOption: "All",
        sessionType: "edit",
        sessionTableName: "missing",
      }),
    ).toEqual(error("session table missing is not defined"));
    await expect(ds.createSessionDataSource("All", "export")).rejects.toThrow(
      "session table export-items is not defined",
    );
  });

  it("edit and import need an editable table, export does not", async () => {
    const module = new BlueprintModule({
      editable: false,
      sessionTableDefs: { "export-items": itemsDef, "edit-items": itemsDef },
    });
    const ds = sourceDataSource(module);
    for (const sessionType of ["edit", "import"]) {
      expect(
        await createSessionTable(ds, { copyOption: "All", sessionType }),
      ).toEqual(error("Table not editable"));
    }
    const name = sessionTableName(
      await createSessionTable(ds, {
        copyOption: "All",
        sessionType: "export",
      }),
    );
    expect(module.session(name).data).toHaveLength(2);
  });

  it("edit needs a copyOption, import is always empty", async () => {
    const module = new BlueprintModule({
      sessionTableDefs: { "edit-items": itemsDef, "import-items": itemsDef },
    });
    const ds = sourceDataSource(module);
    expect(await createSessionTable(ds, { sessionType: "edit" })).toEqual(
      error("Missing or invalid copy option."),
    );
    const name = sessionTableName(
      await createSessionTable(ds, {
        copyOption: "All",
        sessionType: "import",
      }),
    );
    expect(module.session(name).data).toEqual([]);
  });

  it("sessionTableName selects a blueprint with its own columns and key", async () => {
    const module = new BlueprintModule({
      sessionTableDefs: {
        "rename-items": {
          columns: [
            { name: "itemId", serverDataType: "string" },
            { name: "name", serverDataType: "string" },
            { name: "note", serverDataType: "string" },
          ],
          key: "itemId",
        },
      },
    });
    const ds = sourceDataSource(module);
    const name = sessionTableName(
      await createSessionTable(ds, {
        columnsToCopy: "id,name",
        copyOption: "All",
        sessionTableName: "rename-items",
        sessionType: "edit",
      }),
    );
    const sessionTable = module.session(name);
    expect(sessionTable.schema.columns.map(({ name }) => name)).toEqual([
      "itemId",
      "name",
      "note",
      // vuuMsg is added, vuuAction only if the blueprint declares it
      "vuuMsg",
    ]);
    expect(sessionTable.findByKey("A")).toEqual(["A", "Alpha", "", ""]);

    const session = module.createDataSource(name as "items", name, {
      columns: ["itemId", "name", "note"],
    } as DataSourceConfig) as TickingArrayDataSource;
    expect(await session.editCell("A", "name", "Alpha edited")).toMatchObject({
      type: "SUCCESS_RESULT",
    });
    expect(await session.editCell("B", "note", "session only")).toMatchObject({
      type: "SUCCESS_RESULT",
    });
    await session.addRow({ itemId: "C", name: "Gamma", note: "added" });
    await session.endEditSession(true);

    const { items } = module;
    expect(items.findByKey("A")?.slice(0, 3)).toEqual([
      "A",
      "Alpha edited",
      // a column the session table does not have keeps its source value
      1.5,
    ]);
    expect(items.findByKey("B")?.slice(0, 3)).toEqual(["B", "Beta", 2.5]);
    expect(items.findByKey("C")?.slice(0, 3)).toEqual(["C", "Gamma", ""]);
  });

  it("undo restores the copied columns from the source row", async () => {
    const module = new BlueprintModule();
    const ds = sourceDataSource(module);
    const session = (await ds.createSessionDataSource("All", "edit", {
      columnsToCopy: ["id", "name"],
    })) as TickingArrayDataSource;
    const sessionTable = module.session(session.table?.table as string);
    await session.editCell("A", "name", "edited");
    await session.editCell("A", "price", 9.5);
    await session.undoRowChange("A");
    // price was not copied, so undo leaves it as the session has it
    expect(sessionTable.findByKey("A")?.slice(0, 3)).toEqual([
      "A",
      "Alpha",
      9.5,
    ]);
  });

  it("columnsToCopy must name source columns", async () => {
    const ds = sourceDataSource(new BlueprintModule());
    expect(
      await createSessionTable(ds, {
        columnsToCopy: "id,nope",
        copyOption: "All",
        sessionType: "edit",
      }),
    ).toEqual(error("Column(s) not found in source table."));
  });

  it("copies Selected rows, up to maxSessionTableSize", async () => {
    class One extends BlueprintModule {
      protected maxSessionTableSize = 1;
    }
    const module = new One();
    const ds = sourceDataSource(module);
    const all = sessionTableName(
      await createSessionTable(ds, { copyOption: "All", sessionType: "edit" }),
    );
    expect(module.session(all).data).toHaveLength(1);

    const module2 = new BlueprintModule();
    const ds2 = sourceDataSource(module2);
    ds2.select({
      preserveExistingSelection: false,
      rowKey: "B",
      type: "SELECT_ROW",
    } as Parameters<typeof ds2.select>[0]);
    const selected = sessionTableName(
      await createSessionTable(ds2, {
        copyOption: "Selected",
        sessionType: "edit",
      }),
    );
    expect(module2.session(selected).data.map((row) => row[0])).toEqual(["B"]);
  });

  it("session viewports use the blueprint's services, which replace built-ins", async () => {
    const calls: string[] = [];
    const services: RpcService[] = [
      {
        rpcName: "endEditSession",
        service: async () => {
          calls.push("endEditSession");
          return { type: "SUCCESS_RESULT", data: undefined };
        },
      },
    ];
    const module = new BlueprintModule({
      sessionTableDefs: { "edit-items": { ...itemsDef, services } },
    });
    const ds = sourceDataSource(module);
    const session = (await ds.createSessionDataSource(
      "All",
      "edit",
    )) as TickingArrayDataSource;
    await session.editCell("A", "name", "edited");
    await session.endEditSession(true);
    expect(calls).toEqual(["endEditSession"]);
    // the blueprint's endEditSession did not save to the source table
    expect(module.items.findByKey("A")?.[1]).toBe("Alpha");
  });

  describe("All copies the rows of the viewport, as in Scala Vuu", () => {
    const viewport = (module: VuuModule<"items">, config: object) =>
      module.createDataSource("items", "source-vp", {
        columns: ["id", "name"],
        ...config,
      } as DataSourceConfig) as TickingArrayDataSource;

    const filtered = { filterSpec: { filter: 'name = "Beta"' } };
    const sorted = {
      sort: { sortDefs: [{ column: "name", sortType: "D" }] },
    };

    it("with createSessionTable, only the rows that pass the filter", async () => {
      const module = new BlueprintModule();
      const name = sessionTableName(
        await createSessionTable(viewport(module, filtered), {
          copyOption: "All",
          sessionType: "edit",
        }),
      );
      expect(module.session(name).data.map((row) => row[0])).toEqual(["B"]);
    });

    it("with createSessionTable, in sort order", async () => {
      const module = new BlueprintModule();
      const name = sessionTableName(
        await createSessionTable(viewport(module, sorted), {
          copyOption: "All",
          sessionType: "edit",
        }),
      );
      expect(module.session(name).data.map((row) => row[0])).toEqual([
        "B",
        "A",
      ]);
    });

    it("with beginEditSession, only the rows that pass the filter", async () => {
      const module = new BlueprintModule();
      const name = sessionTableName(
        (await viewport(module, filtered).rpcRequest({
          type: "RPC_REQUEST",
          rpcName: "beginEditSession",
          params: { editSessionMode: "all-rows" },
        } as never)) as RpcResult,
      );
      expect(module.session(name).data.map((row) => row[0])).toEqual(["B"]);
    });

    it("with copyFrom, the rows of that viewport, the config of this one", async () => {
      const module = new BlueprintModule();
      const unfiltered = module.createDataSource("items", "unfiltered-vp", {
        columns: ["id", "name"],
      } as DataSourceConfig) as TickingArrayDataSource;
      const session = (await viewport(
        module,
        filtered,
      ).createSessionDataSource(
        "All",
        "edit",
        undefined,
        unfiltered,
      )) as TickingArrayDataSource;
      const sessionTable = module.session(session.table?.table as string);
      expect(sessionTable.data.map((row) => row[0])).toEqual(["A", "B"]);
      expect(session.filter).toMatchObject(filtered.filterSpec);
    });

    it("with beginEditSession and copyFrom, the rows of that viewport", async () => {
      const module = new BlueprintModule();
      const unfiltered = module.createDataSource("items", "unfiltered-vp", {
        columns: ["id", "name"],
      } as DataSourceConfig) as TickingArrayDataSource;
      const session = (await viewport(module, filtered).beginEditSession(
        "all-rows",
        undefined,
        unfiltered,
      )) as TickingArrayDataSource;
      const sessionTable = module.session(session.viewport as string);
      expect(sessionTable.data.map((row) => row[0])).toEqual(["A", "B"]);
      expect(session.filter).toMatchObject(filtered.filterSpec);
    });
  });

  it("beginEditSession works without a blueprint or editableTables", async () => {
    const module = new BlueprintModule({
      editable: false,
      sessionTableDefs: {},
    });
    const ds = sourceDataSource(module);
    const session = (await ds.beginEditSession(
      "all-rows",
    )) as TickingArrayDataSource;
    await session.editCell("A", "name", "edited");
    await session.endEditSession(true);
    expect(module.items.findByKey("A")?.[1]).toBe("edited");
  });

  describe("vuuAction, as in Scala Vuu, exists only if the blueprint declares it", () => {
    const editSession = async (module: BlueprintModule) => {
      const session = (await sourceDataSource(module).createSessionDataSource(
        "All",
        "edit",
      )) as TickingArrayDataSource;
      const sessionTable = module.session(session.table?.table as string);
      return { session, sessionTable };
    };

    it("is not added when undeclared, each row's change is still tracked and saved", async () => {
      const module = new BlueprintModule();
      const { session, sessionTable } = await editSession(module);
      expect(sessionTable.map.vuuAction).toBeUndefined();
      expect(session.columns).not.toContain("vuuAction");

      expect(await session.deleteRow("A", "soft")).toBe(true);
      expect(getRowAction(sessionTable, "A")).toBe("deleteRow");
      expect(await session.editCell("A", "name", "x")).toEqual(
        error("editCell: cannot edit a deleted row"),
      );

      await session.editCell("B", "name", "Beta edited");
      expect(getRowAction(sessionTable, "B")).toBe("editCell");
      await session.undoRowChange("B");
      expect(getRowAction(sessionTable, "B")).toBeUndefined();
      expect(sessionTable.findByKey("B")?.[1]).toBe("Beta");

      await session.addRow({ id: "C", name: "Gamma" });
      expect(getRowAction(sessionTable, "C")).toBe("addRow");

      await session.endEditSession(true);
      expect(module.items.findByKey("A")).toBeUndefined();
      expect(module.items.findByKey("B")?.slice(0, 2)).toEqual(["B", "Beta"]);
      expect(module.items.findByKey("C")?.slice(0, 2)).toEqual(["C", "Gamma"]);
    });

    it("shows each row's change when declared", async () => {
      const module = new BlueprintModule({
        sessionTableDefs: {
          "edit-items": {
            columns: [...schema.columns, VUU_ACTION_COLUMN],
            key: "id",
          },
        },
      });
      const { session, sessionTable } = await editSession(module);
      expect(session.columns).toContain("vuuAction");
      const action = (key: string) =>
        sessionTable.findByKey(key)?.[sessionTable.map.vuuAction];

      await session.deleteRow("A", "soft");
      await session.editCell("B", "name", "Beta edited");
      await session.addRow({ id: "C", name: "Gamma" });
      expect([action("A"), action("B"), action("C")]).toEqual([
        "deleteRow",
        "editCell",
        "addRow",
      ]);

      await session.undoRowChange("A");
      expect(action("A")).toBe("");
    });

    it("an added row keeps its action when its key is edited", async () => {
      const module = new BlueprintModule();
      const { session, sessionTable } = await editSession(module);
      await session.addRow({ id: "C", name: "Gamma" });
      await session.editCell("C", "id", "D");
      expect(getRowAction(sessionTable, "C")).toBeUndefined();
      expect(getRowAction(sessionTable, "D")).toBe("addRow");

      await session.endEditSession(true);
      expect(module.items.findByKey("D")?.slice(0, 2)).toEqual(["D", "Gamma"]);
    });

    it("sessionTableDefsFor declares it on the edit and import blueprints", () => {
      const columnNames = (def: SessionTableDef) =>
        def.columns.map(({ name }) => name);
      const defs = sessionTableDefsFor(schema);
      expect(columnNames(defs["edit-items"])).toEqual([
        "id",
        "name",
        "price",
        "vuuAction",
      ]);
      expect(columnNames(defs["import-items"])).toEqual([
        "id",
        "name",
        "price",
        "vuuAction",
        "vuuRowNum",
      ]);
      expect(columnNames(defs["export-items"])).toEqual([
        "id",
        "name",
        "price",
      ]);
    });
  });

  it("gives imported rows without a key a unique one, in every import", async () => {
    const module = new BlueprintModule({
      sessionTableDefs: sessionTableDefsFor(schema),
    });
    const dataSource = module.createDataSource("items", "vp-import", {
      columns: ["id", "name", "price"],
    }) as TickingArrayDataSource;
    await dataSource.subscribe({ range: Range(0, 10) }, () => undefined);

    const importRow = async (name: string) => {
      const session = (await dataSource.createSessionDataSource(
        "Empty",
        "import",
      )) as TickingArrayDataSource;
      await session.addRow({ name, vuuMsg: "", vuuRowNum: 1 });
      await session.endEditSession(true);
    };
    await importRow("First file");
    await importRow("Second file");

    const imported = module.items.data.slice(2);
    expect(imported.map(([, name]) => name)).toEqual([
      "First file",
      "Second file",
    ]);
    expect(new Set(imported.map(([id]) => id)).size).toBe(2);
  });
});
