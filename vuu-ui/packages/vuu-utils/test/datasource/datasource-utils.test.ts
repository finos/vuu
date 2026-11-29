import { describe, expect, it } from "vitest";
import {
  createSessionTableParams,
  isConfigChanged,
  NO_CONFIG_CHANGES,
  sessionDataSourceConfig,
  vanillaConfig,
} from "../../src/datasource/datasource-utils";

describe("datasource-utils", () => {
  describe("WHEN configs are empty", () => {
    it("reports no change", () => {
      const result = isConfigChanged({}, {});
      expect(result.noChanges).toEqual(true);
    });
  });

  describe("WHEN the tree changes", () => {
    const tree = { parentColumn: "parentId" };
    it("reports a tree added or removed", () => {
      expect(isConfigChanged({}, { tree }).treeChanged).toBe(true);
      expect(isConfigChanged({ tree }, {}).treeChanged).toBe(true);
    });
    it("reports a different parent column or openDepth", () => {
      expect(
        isConfigChanged({ tree }, { tree: { parentColumn: "owner" } })
          .treeChanged,
      ).toBe(true);
      expect(
        isConfigChanged({ tree }, { tree: { ...tree, openDepth: 2 } })
          .treeChanged,
      ).toBe(true);
    });
    it("treats a missing openDepth as 0", () => {
      expect(
        isConfigChanged({ tree }, { tree: { ...tree, openDepth: 0 } }).noChanges,
      ).toBe(true);
    });
  });

  describe("WHEN configs match", () => {
    it("reports no change", () => {
      expect(
        isConfigChanged(
          { filterSpec: { filter: 'ccy = "EUR"' } },
          { filterSpec: { filter: 'ccy = "EUR"' } },
        ).noChanges,
      ).toEqual(true);
      expect(
        isConfigChanged(
          {
            filterSpec: { filter: 'ccy = "EUR"' },
            sort: { sortDefs: [{ column: "ric", sortType: "A" }] },
          },
          {
            sort: { sortDefs: [{ column: "ric", sortType: "A" }] },
            filterSpec: { filter: 'ccy = "EUR"' },
          },
        ).noChanges,
      ).toEqual(true);
    });
  });

  describe("WHEN filters only differ", () => {
    it("THEN it reports filter changed", () => {
      expect(
        isConfigChanged(
          { filterSpec: { filter: 'ccy = "EUR"' } },
          { filterSpec: { filter: 'ccy = "EUR"' } },
        ).noChanges,
      ).toEqual(true);
      expect(
        isConfigChanged(
          { filterSpec: { filter: 'ccy = "EUR"' } },
          { filterSpec: { filter: 'ccy = "CAD"' } },
        ),
      ).toEqual({
        ...NO_CONFIG_CHANGES,
        filterChanged: true,
        noChanges: false,
      });
    });
  });
});

describe("createSessionTableParams", () => {
  it("includes only copyOption and sessionType when no overrides are supplied", () => {
    expect(createSessionTableParams("All", "edit")).toEqual({
      copyOption: "All",
      sessionType: "edit",
    });
  });

  it("ignores overrides that carry no blueprint params", () => {
    expect(
      createSessionTableParams("Empty", "import", { columns: ["ric"] }),
    ).toEqual({ copyOption: "Empty", sessionType: "import" });
  });

  it("includes sessionTableName and joins columnsToCopy", () => {
    expect(
      createSessionTableParams("Selected", "export", {
        sessionTableName: "export-orders",
        columnsToCopy: ["orderId", "ric"],
      }),
    ).toEqual({
      copyOption: "Selected",
      sessionType: "export",
      sessionTableName: "export-orders",
      columnsToCopy: "orderId,ric",
    });
  });

  it('passes columnsToCopy "*" through unchanged', () => {
    expect(
      createSessionTableParams("All", "edit", { columnsToCopy: "*" }),
    ).toEqual({ copyOption: "All", sessionType: "edit", columnsToCopy: "*" });
  });

  describe("sessionDataSourceConfig", () => {
    const sourceConfig = {
      ...vanillaConfig,
      columns: ["id", "parentId", "name", "label"],
      sort: { sortDefs: [{ column: "label", sortType: "A" as const }] },
      tree: { parentColumn: "parentId", openDepth: 1 },
    };
    it("is the source config when the session has no columns of its own", () => {
      expect(sessionDataSourceConfig(sourceConfig)).toBe(sourceConfig);
    });
    it("keeps the tree when the session columns include its parent column", () => {
      expect(
        sessionDataSourceConfig(sourceConfig, ["id", "parentId", "name"]),
      ).toEqual({
        ...vanillaConfig,
        columns: ["id", "parentId", "name"],
        tree: { parentColumn: "parentId", openDepth: 1 },
      });
    });
    it("drops the tree when the session has no parent column", () => {
      expect(sessionDataSourceConfig(sourceConfig, ["id", "name"])).toEqual({
        ...vanillaConfig,
        columns: ["id", "name"],
      });
    });
  });
});
