import {
  emptyWorkspaceSnapshot,
  type WorkspaceSnapshotV1,
} from "@vuu-ui/core/workspace";
import { describe, expect, it } from "vitest";
import {
  WORKSPACE_LINK_VERSION,
  type WorkspaceLink,
  decodeWorkspaceLink,
  encodeWorkspaceLink,
  workspaceFilters,
  workspaceLinkUrl,
  workspaceTables,
} from "../src/workspaceLink";
import { availableName } from "../src/workspaceNames";

const { layout } = emptyWorkspaceSnapshot;

/** A workspace with a panel for each table. */
const workspaceOf = (...tables: string[]): WorkspaceSnapshotV1 => ({
  ...emptyWorkspaceSnapshot,
  componentState: Object.fromEntries(
    tables.map((table) => [
      `panel-${table}`,
      {
        componentType: "vuu-table",
        schemaVersion: 1,
        value: { "filterbar-config": { filterState: { filters: [] } } },
      },
    ]),
  ),
  layout: {
    ...layout,
    components: tables.map((table) => {
      const [module, name] = table.split(":");
      return {
        id: `panel-${table}`,
        settings: { module, table: name },
        type: "vuu-table",
        version: 1,
      };
    }),
    layout: {
      ...layout.layout,
      columns: tables.map(() => "1fr"),
      items: tables.map((table, index) => ({
        column: { span: 1, start: index + 1 },
        id: `panel-${table}`,
        row: { span: 1, start: 1 },
      })),
      placeholderIds: [],
    },
  },
});

const eur = { name: "EUR", op: "=", column: "currency", value: "EUR" };
const big = { name: "Big", op: ">", column: "price", value: 1000 };

describe("workspaceTables", () => {
  it("lists the tables of the workspace's table panels", () => {
    expect([
      ...workspaceTables(workspaceOf("SIMUL:instruments", "SIMUL:prices")),
    ]).toEqual(["SIMUL:instruments", "SIMUL:prices"]);
    expect(workspaceTables(emptyWorkspaceSnapshot).size).toBe(0);
  });
});

describe("workspaceFilters", () => {
  it("keeps the saved filters of the workspace's tables only", () => {
    expect(
      workspaceFilters(workspaceOf("SIMUL:instruments"), {
        "SIMUL:instruments": [eur],
        "SIMUL:prices": [big],
      }),
    ).toEqual({ "SIMUL:instruments": [eur] });
    expect(
      workspaceFilters(workspaceOf("SIMUL:orders"), {
        "SIMUL:instruments": [eur],
      }),
    ).toBeUndefined();
  });
});

describe("workspace links", () => {
  const link: WorkspaceLink = {
    app: "trading",
    filters: { "SIMUL:instruments": [eur] },
    name: "Prices",
    snapshot: workspaceOf("SIMUL:instruments", "SIMUL:prices"),
    version: WORKSPACE_LINK_VERSION,
  };

  it("decodes the workspace and filters it encodes", async () => {
    const data = await encodeWorkspaceLink(link);
    expect(data).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(await decodeWorkspaceLink(data)).toEqual(link);
  });

  it("is a url of this page, with the link in its fragment", async () => {
    const url = await workspaceLinkUrl(link, {
      origin: "https://explorer:5190",
      pathname: "/app/",
      search: "",
    });
    expect(url).toBe(
      `https://explorer:5190/app/#workspace=${await encodeWorkspaceLink(link)}`,
    );
  });

  it("refuses a damaged link", async () => {
    const data = await encodeWorkspaceLink(link);
    await expect(decodeWorkspaceLink(data.slice(0, 20))).rejects.toThrow(
      "The link is incomplete or damaged.",
    );
  });

  it("refuses a link from another version, or with no valid workspace", async () => {
    await expect(
      decodeWorkspaceLink(
        await encodeWorkspaceLink({ ...link, version: 2 } as never),
      ),
    ).rejects.toThrow("The link is from another version of Explorer.");
    await expect(
      decodeWorkspaceLink(
        await encodeWorkspaceLink({ ...link, snapshot: {} } as never),
      ),
    ).rejects.toThrow("The link's workspace is not valid.");
    await expect(
      decodeWorkspaceLink(await encodeWorkspaceLink({ ...link, name: " " })),
    ).rejects.toThrow("The link's workspace has no name.");
  });
});

describe("availableName", () => {
  it("numbers a name that is taken", () => {
    expect(availableName("Prices", ["Orders"])).toBe("Prices");
    expect(availableName("Prices", ["Prices", "Prices 2"])).toBe("Prices 3");
  });
});
