// Important: This import must come before VuuDataSource import
import "./global-mocks";
import { beforeEach, describe, expect, it, vi } from "vitest";
//----------------------------------------------------
import type {
  ServerAPI,
  WithBaseFilter,
  WithFullConfig,
} from "@vuu-ui/vuu-data-types";
import type {
  LinkDescriptorWithLabel,
  RpcResultSuccess,
  VuuSortCol,
} from "@vuu-ui/vuu-protocol-types";
import { VuuDataSource } from "../src/VuuDataSource";
import ConnectionManager from "../src/ConnectionManager";
import { Range } from "@vuu-ui/vuu-utils";

type ConfigType = WithBaseFilter<WithFullConfig>;

vi.mock("../src/ConnectionManager", () => {
  const serverAPI = new Promise<ServerAPI>((resolve) => {
    // @ts-expect-error
    resolve({
      destroy: vi.fn(),
      rpcCall: vi.fn(),
      send: vi.fn(),
      subscribe: vi.fn(),
      unsubscribe: vi.fn(),
    });
  });
  return {
    DEFAULT_CONNECTION_ID: "default",
    default: {
      serverAPI,
      serverAPIFor: vi.fn(() => serverAPI),
    },
  };
});

const defaultSubscribeOptions = {
  aggregations: [],
  bufferSize: 100,
  columns: [],
  filterSpec: { filter: "" },
  groupBy: [],
  range: { from: 0, to: 0 },
  sort: { sortDefs: [] },
  visualLink: undefined,
};

describe("VuuDataSource", () => {
  const table = { module: "SIMUL", table: "instruments" };

  beforeEach(async () => {
    vi.clearAllMocks();
  });

  describe("constructor", () => {
    it("cannot be created without table", () => {
      try {
        // @ts-expect-error
        new VuuDataSource();
        throw Error("RemoteDataSource was created without table");
      } catch (err) {
        expect(err).toBeDefined();
        expect(err.message).to.not.eq(
          "RemoteDataSource was created without table",
        );
      }
      try {
        // @ts-expect-error
        new VuuDataSource({});
        throw Error("RemoteDataSource was created without table");
      } catch (err) {
        expect(err).toBeDefined();
        expect(err.message).to.not.eq(
          "RemoteDataSource was created without table",
        );
      }
      try {
        // @ts-expect-error
        new VuuDataSource({
          bufferSize: 100,
          aggregations: [],
          columns: ["test1", "test2"],
        });
        throw Error("RemoteDataSource was created without table");
      } catch (err) {
        expect(err.message).toEqual(
          "RemoteDataSource constructor called without table",
        );
      }
    });

    it("requires only Table for successful construction", () => {
      const dataSource = new VuuDataSource({
        table: { module: "SIMUL", table: "instruments" },
      });
      expect(dataSource).toBeDefined();
    });

    it("stores constructor props as properties", () => {
      const columns = ["col1", "col2"];
      const filterSpec = { filter: `ccy="EUR"` };
      const sort = {
        sortDefs: [{ column: "col1", sortType: "A" } as VuuSortCol],
      };
      const dataSource = new VuuDataSource({
        columns,
        filterSpec,
        sort,
        table: { module: "SIMUL", table: "instruments" },
      });

      expect(dataSource.columns).toEqual(["col1", "col2", "ccy"]);
      expect(dataSource.filter).toEqual(filterSpec);
      expect(dataSource.sort).toEqual(sort);
    });
  });

  describe("addRow", () => {
    it("returns the successful RPC result", async () => {
      const dataSource = new VuuDataSource({ table });
      const response = { data: undefined, type: "SUCCESS_RESULT" } as const;
      vi.spyOn(dataSource, "rpcRequest").mockResolvedValue(response);

      await expect(dataSource.addRow({ id: 7 })).resolves.toEqual(response);
    });

    it("returns the failed RPC result", async () => {
      const dataSource = new VuuDataSource({ table });
      const response = {
        errorMessage: "Insert rejected",
        type: "ERROR_RESULT",
      } as const;
      vi.spyOn(dataSource, "rpcRequest").mockResolvedValue(response);

      await expect(dataSource.addRow({ id: 7 })).resolves.toEqual(response);
    });
  });

  describe("subscribe", () => {
    const callback = () => undefined;

    it("subscribes through the default connection unless given a connectionId", async () => {
      await new VuuDataSource({ table }).subscribe({}, callback);
      expect(ConnectionManager.serverAPIFor).toHaveBeenLastCalledWith(
        "default",
      );

      await new VuuDataSource({ connectionId: "server-b", table }).subscribe(
        {},
        callback,
      );
      expect(ConnectionManager.serverAPIFor).toHaveBeenLastCalledWith(
        "server-b",
      );
    });

    it("assigns viewport id if not passed, defaults all other options, server resolved immediately", async () => {
      const dataSource = new VuuDataSource({ table });
      await dataSource.subscribe({}, callback);

      const serverAPI = await ConnectionManager.serverAPI;
      expect(serverAPI.subscribe).toHaveBeenCalledWith(
        {
          ...defaultSubscribeOptions,
          table: {
            module: "SIMUL",
            table: "instruments",
          },
          viewport: expect.stringMatching(/^\S{21}$/),
        },
        expect.any(Function),
      );
    });

    describe("session editing", () => {
      it("keeps the source cache live without a range refresh during standalone session editing", async () => {
        const source = new VuuDataSource({ table, viewport: "source-vp" });
        await source.subscribe({}, vi.fn());
        source.handleMessageFromServer({
          type: "subscribed",
          tableSchema: {},
        } as any);

        vi.spyOn(source, "rpcRequest").mockResolvedValue({
          type: "SUCCESS_RESULT",
          data: {
            table: { module: "SIMUL", table: "session-vp" },
          },
        } as RpcResultSuccess);
        const session = await source.createSessionDataSource("Empty");
        expect(session?.isSessionDataSourceOf(source)).toBe(true);
        await session!.subscribe({}, vi.fn());
        vi.spyOn(session!, "rpcRequest").mockResolvedValue({
          type: "SUCCESS_RESULT",
        } as RpcResultSuccess);

        const serverAPI = await ConnectionManager.serverAPI;
        vi.mocked(serverAPI.send).mockClear();
        source.suspend(false);

        expect(serverAPI.send).toHaveBeenLastCalledWith({
          escalateDelay: undefined,
          escalateToDisable: false,
          type: "suspend",
          viewport: "source-vp",
        });

        vi.mocked(serverAPI.send).mockClear();
        await session!.endEditSession(true);
        expect(serverAPI.send).not.toHaveBeenCalledWith(
          expect.objectContaining({ type: "setViewRange" }),
        );

        source.resume();
        expect(serverAPI.send).toHaveBeenCalledWith({
          type: "resume",
          viewport: "source-vp",
        });
        expect(serverAPI.send).not.toHaveBeenCalledWith(
          expect.objectContaining({ type: "setViewRange" }),
        );
      });

    });

    it("uses options supplied at creation, if not passed with subscription", async () => {
      const aggregations = [{ column: "test", aggType: 1 } as const];
      const columns = ["test"];
      const filterSpec = { filter: 'ccy="EUR"' };
      const groupBy = ["test"];
      const sort = {
        sortDefs: [{ column: "test", sortType: "A" } as const],
      };
      const visualLink: LinkDescriptorWithLabel = {
        link: {
          fromColumn: "ccy",
          toTable: "test",
          toColumn: "test",
        },
        parentClientVpId: "test",
        parentVpId: "test",
      };

      const dataSource = new VuuDataSource({
        aggregations,
        bufferSize: 200,
        columns,
        filterSpec,
        groupBy,
        sort,
        table,
        visualLink,
      });

      const serverAPI = await ConnectionManager.serverAPI;

      await dataSource.subscribe({}, callback);

      expect(serverAPI.subscribe).toHaveBeenCalledWith(
        {
          aggregations,
          bufferSize: 200,
          columns: ["test", "ccy"],
          filterSpec: {
            ...filterSpec,
            filterStruct: {
              column: "ccy",
              op: "=",
              value: "EUR",
            },
          },
          groupBy,
          range: { from: 0, to: 0 },
          sort,
          table: {
            module: "SIMUL",
            table: "instruments",
          },
          viewport: expect.stringMatching(/^\S{21}$/),
        },
        expect.any(Function),
      );
    });
    it("uses options passed with subscription, in preference to objects passed at creation", async () => {
      const aggregations = [{ column: "test", aggType: 1 } as const];
      const columns = ["test"];
      const filterSpec = { filter: 'ccy="EUR"' };
      const groupBy = ["test"];
      const sort = { sortDefs: [{ column: "test", sortType: "A" } as const] };

      const aggregations2 = [{ column: "test", aggType: 1 } as const];
      const columns2 = ["test"];
      const filter2 = { filter: 'ccy="EUR"' };
      const groupBy2 = ["test"];
      const sort2 = { sortDefs: [{ column: "test", sortType: "A" } as const] };

      const dataSource = new VuuDataSource({
        aggregations,
        columns,
        filterSpec,
        groupBy,
        sort,
        table,
        viewport: "test-1",
      });

      const serverAPI = await ConnectionManager.serverAPI;

      await dataSource.subscribe(
        {
          aggregations: aggregations2,
          columns: columns2,
          filterSpec: filter2,
          groupBy: groupBy2,
          sort: sort2,
          viewport: "test-2",
        },
        callback,
      );

      expect(serverAPI.subscribe).toHaveBeenCalledWith(
        {
          aggregations,
          bufferSize: 100,
          columns: ["test", "ccy"],
          filterSpec: {
            ...filter2,
            filterStruct: {
              column: "ccy",
              op: "=",
              value: "EUR",
            },
          },
          groupBy: groupBy2,
          range: { from: 0, to: 0 },
          sort: sort2,
          table: {
            module: "SIMUL",
            table: "instruments",
          },
          viewport: "test-2",
          visualLink: undefined,
        },
        expect.any(Function),
      );
    });

    it("subscribes with latest version of attributes, including when there are set whilst awaiting server", async () => {
      const serverAPI = await ConnectionManager.serverAPI;

      const dataSource = new VuuDataSource({ table });

      const pendingSubscribe = dataSource.subscribe(
        { range: Range(0, 20), groupBy: ["test1"] },
        callback,
      );

      // dataSource is blocked inside subscribe function, awaiting server ...
      dataSource.groupBy = ["test2"];
      dataSource.range = Range(0, 50);

      await pendingSubscribe;

      expect(serverAPI.subscribe).toHaveBeenCalledWith(
        {
          ...defaultSubscribeOptions,
          groupBy: ["test2"],
          range: { from: 0, to: 50 },
          table: {
            module: "SIMUL",
            table: "instruments",
          },
          viewport: expect.stringMatching(/^\S{21}$/),
        },
        expect.any(Function),
      );
    });
  });

  describe("suspend while subscribing", () => {
    const subscribed = {
      type: "subscribed",
      tableSchema: { columns: [], key: "id", table },
    } as unknown as Parameters<VuuDataSource["handleMessageFromServer"]>[0];

    it("defers the suspend until subscribed", async () => {
      const dataSource = new VuuDataSource({ table, viewport: "vp-1" });
      const callback = vi.fn();
      const subscribing = dataSource.subscribe({}, callback);
      dataSource.suspend(true, 1000);
      await subscribing;

      const serverAPI = await ConnectionManager.serverAPI;
      expect(dataSource.status).toEqual("subscribing");
      expect(serverAPI.send).not.toHaveBeenCalledWith(
        expect.objectContaining({ type: "suspend" }),
      );

      dataSource.handleMessageFromServer(subscribed);

      expect(callback).toHaveBeenCalledWith(subscribed);
      expect(dataSource.status).toEqual("suspended");
      expect(serverAPI.send).toHaveBeenCalledWith({
        escalateDelay: 1000,
        escalateToDisable: true,
        type: "suspend",
        viewport: "vp-1",
      });
    });

    it("cancels the deferred suspend when resumed before subscribed", async () => {
      const dataSource = new VuuDataSource({ table, viewport: "vp-1" });
      const subscribing = dataSource.subscribe({}, vi.fn());
      dataSource.suspend();
      const callback = vi.fn();
      dataSource.resume(callback);
      await subscribing;

      dataSource.handleMessageFromServer(subscribed);

      const serverAPI = await ConnectionManager.serverAPI;
      expect(callback).toHaveBeenCalledWith(subscribed);
      expect(dataSource.status).toEqual("subscribed");
      expect(serverAPI.send).not.toHaveBeenCalledWith(
        expect.objectContaining({ type: "suspend" }),
      );
      expect(serverAPI.send).not.toHaveBeenCalledWith(
        expect.objectContaining({ type: "resume" }),
      );
    });
  });

  describe("rpcRequest before subscribed", () => {
    it.each(["before subscribe", "while subscribing"])(
      "made %s, is sent once subscribed",
      async (when) => {
        const dataSource = new VuuDataSource({ table, viewport: "vp-1" });
        const response = { type: "SUCCESS_RESULT", data: undefined };
        const serverAPI = await ConnectionManager.serverAPI;
        vi.mocked(serverAPI.rpcCall).mockResolvedValue(response);

        const subscribe = () => dataSource.subscribe({}, vi.fn());
        const subscribing =
          when === "while subscribing" ? subscribe() : undefined;
        const request = dataSource.rpcRequest({
          params: {},
          rpcName: "createSessionTable",
          type: "RPC_REQUEST",
        });
        await (subscribing ?? subscribe());
        expect(serverAPI.rpcCall).not.toHaveBeenCalled();

        dataSource.handleMessageFromServer({
          type: "subscribed",
          tableSchema: { columns: [], key: "id", table },
        } as unknown as Parameters<
          VuuDataSource["handleMessageFromServer"]
        >[0]);

        expect(await request).toEqual(response);
        expect(serverAPI.rpcCall).toHaveBeenCalledWith({
          context: { type: "VIEWPORT_CONTEXT", viewPortId: "vp-1" },
          params: {},
          rpcName: "createSessionTable",
          type: "RPC_REQUEST",
        });
      },
    );
  });

  describe("prop setters", () => {
    const callback = () => undefined;
    it("calls server when range set", async () => {
      const serverAPI = await ConnectionManager.serverAPI;

      const dataSource = new VuuDataSource({ table, viewport: "vp1" });
      await dataSource.subscribe({}, callback);

      const range = Range(0, 20);
      dataSource.range = range;

      expect(serverAPI.send).toHaveBeenCalledWith({
        type: "setViewRange",
        range,
        viewport: "vp1",
      });
    });
    it("calls server when aggregations set", async () => {
      const { send } = await ConnectionManager.serverAPI;

      const dataSource = new VuuDataSource({ table, viewport: "vp1" });
      await dataSource.subscribe({}, callback);

      const aggregations = [{ column: "col1", aggType: 1 } as const];
      dataSource.aggregations = aggregations;

      expect(send).toHaveBeenCalledWith({
        type: "config",
        config: {
          aggregations,
          columns: [],
          filterSpec: { filter: "" },
          groupBy: [],
          sort: { sortDefs: [] },
        },
        viewport: "vp1",
      });
    });

    it("calls server when columns set", async () => {
      const { send } = await ConnectionManager.serverAPI;
      const dataSource = new VuuDataSource({ table, viewport: "vp1" });
      await dataSource.subscribe({}, callback);

      const columns = ["col1", "col2"];
      dataSource.columns = columns;

      expect(send).toHaveBeenCalledWith({
        type: "config",
        config: {
          aggregations: [],
          columns: ["col1", "col2"],
          filterSpec: { filter: "" },
          groupBy: [],
          sort: { sortDefs: [] },
        },
        viewport: "vp1",
      });
    });
    it("calls server when filter set", async () => {
      const { send } = await ConnectionManager.serverAPI;
      const dataSource = new VuuDataSource({ table, viewport: "vp1" });
      await dataSource.subscribe({}, callback);

      const filterSpec = { filter: 'exchange="SETS"' };
      dataSource.filter = filterSpec;

      expect(send).toHaveBeenCalledWith({
        type: "config",
        config: {
          aggregations: [],
          columns: ["exchange"],
          filterSpec: {
            filter: 'exchange="SETS"',
            filterStruct: {
              column: "exchange",
              op: "=",
              value: "SETS",
            },
          },
          groupBy: [],
          sort: { sortDefs: [] },
        },
        viewport: "vp1",
      });
    });

    it("calls server when baseFilter set", async () => {
      const { send } = await ConnectionManager.serverAPI;
      const dataSource = new VuuDataSource({ table, viewport: "vp1" });
      await dataSource.subscribe({}, callback);

      const baseFilterSpec = { filter: 'exchange="SETS"' };
      dataSource.baseFilter = baseFilterSpec;

      expect(send).toHaveBeenCalledWith({
        type: "config",
        config: {
          aggregations: [],
          columns: ["exchange"],
          filterSpec: {
            filter: 'exchange="SETS"',
            filterStruct: {
              column: "exchange",
              op: "=",
              value: "SETS",
            },
          },
          groupBy: [],
          sort: { sortDefs: [] },
        },
        viewport: "vp1",
      });
    });

    it("calls server when groupBy set, using config message", async () => {
      const { send } = await ConnectionManager.serverAPI;
      const dataSource = new VuuDataSource({ table, viewport: "vp1" });
      await dataSource.subscribe({}, callback);

      const groupBy = ["col1", "col2"];
      dataSource.groupBy = groupBy;

      expect(send).toHaveBeenCalledWith({
        type: "config",
        config: {
          aggregations: [],
          columns: [],
          filterSpec: {
            filter: "",
          },
          groupBy,
          sort: { sortDefs: [] },
        },
        viewport: "vp1",
      });
    });

    it("calls server when config set, if config has changed", async () => {
      const { send } = await ConnectionManager.serverAPI;
      const dataSource = new VuuDataSource({ table, viewport: "vp1" });
      await dataSource.subscribe({}, callback);

      let config: ConfigType = {
        aggregations: [] as const,
        columns: [],
        filterSpec: { filter: "" },
        groupBy: [],
        sort: { sortDefs: [{ column: "col1", sortType: "A" }] },
      };

      dataSource.config = config;

      expect(send).toHaveBeenCalledWith({
        type: "config",
        config: {
          aggregations: [],
          columns: [],
          filterSpec: { filter: "" },
          groupBy: [],
          sort: { sortDefs: [{ column: "col1", sortType: "A" }] },
        },
        viewport: "vp1",
      });

      config = {
        aggregations: [],
        columns: ["col1", "col2", "col3"],
        filterSpec: { filter: "" },
        groupBy: [],
        sort: { sortDefs: [] },
      };

      dataSource.config = config;

      expect(send).toHaveBeenCalledWith({
        type: "config",
        config: {
          aggregations: [],
          columns: ["col1", "col2", "col3"],
          filterSpec: { filter: "" },
          groupBy: [],
          sort: { sortDefs: [] },
        },
        viewport: "vp1",
      });
    });

    it("parses filterStruct, if filterQuery only is provided", async () => {
      const { send } = await ConnectionManager.serverAPI;
      const dataSource = new VuuDataSource({ table, viewport: "vp1" });
      await dataSource.subscribe({}, callback);

      const config: ConfigType = {
        aggregations: [],
        columns: [],
        filterSpec: { filter: 'ccy = "EUR"' },
        groupBy: [],
        sort: { sortDefs: [] },
      };

      dataSource.config = config;

      expect(send).toHaveBeenCalledWith({
        type: "config",
        config: {
          aggregations: [],
          columns: ["ccy"],
          filterSpec: {
            filter: 'ccy = "EUR"',
            filterStruct: {
              column: "ccy",
              op: "=",
              value: "EUR",
            },
          },
          groupBy: [],
          sort: { sortDefs: [] },
        },
        viewport: "vp1",
      });
    });

    it("parses filterStruct, if both baseFilter and filter are provided", async () => {
      const { send } = await ConnectionManager.serverAPI;
      const dataSource = new VuuDataSource({ table, viewport: "vp1" });
      await dataSource.subscribe({}, callback);

      const config: ConfigType = {
        aggregations: [],
        baseFilterSpec: { filter: 'ccy = "EUR"' },
        columns: [],
        filterSpec: { filter: 'exchange starts "X"' },
        groupBy: [],
        sort: { sortDefs: [] },
      };

      dataSource.config = config;

      expect(send).toHaveBeenCalledWith({
        type: "config",
        config: {
          aggregations: [],
          columns: ["ccy", "exchange"],
          filterSpec: {
            filter: 'exchange starts "X" and ccy = "EUR"',
            filterStruct: {
              filters: [
                { column: "exchange", op: "starts", value: "X" },
                { column: "ccy", op: "=", value: "EUR" },
              ],
              op: "and",
            },
          },
          groupBy: [],
          sort: { sortDefs: [] },
        },
        viewport: "vp1",
      });
    });

    it("parses filterStruct, if baseFilter only is provided", async () => {
      const { send } = await ConnectionManager.serverAPI;
      const dataSource = new VuuDataSource({ table, viewport: "vp1" });
      await dataSource.subscribe({}, callback);

      const config: ConfigType = {
        aggregations: [],
        baseFilterSpec: { filter: 'ccy = "GBP"' },
        columns: [],
        filterSpec: { filter: "" },
        groupBy: [],
        sort: { sortDefs: [] },
      };

      dataSource.config = config;

      expect(send).toHaveBeenCalledWith({
        type: "config",
        config: {
          aggregations: [],
          columns: ["ccy"],
          filterSpec: {
            filter: 'ccy = "GBP"',
            filterStruct: { column: "ccy", op: "=", value: "GBP" },
          },
          groupBy: [],
          sort: { sortDefs: [] },
        },
        viewport: "vp1",
      });
    });

    it("does not call server when config set, if config has not changed", async () => {
      const { send } = await ConnectionManager.serverAPI;
      const dataSource = new VuuDataSource({ table, viewport: "vp1" });
      await dataSource.subscribe({}, callback);

      const config: ConfigType = {
        aggregations: [],
        baseFilterSpec: { filter: "" },
        columns: [],
        filterSpec: { filter: "" },
        groupBy: [],
        sort: { sortDefs: [{ column: "col1", sortType: "A" }] },
      };

      dataSource.config = config;
      send["mockClear"]();

      dataSource.config = config;

      expect(send).toHaveBeenCalledTimes(0);
    });

    it("constrains range using maxRangeEnd from subscribed.tableSchema.rangeLimits", async () => {
      const { send } = await ConnectionManager.serverAPI;
      const dataSource = new VuuDataSource({ table, viewport: "vp1" });
      await dataSource.subscribe({}, callback);

      dataSource.handleMessageFromServer({
        type: "subscribed",
        tableSchema: {
          rangeLimits: {
            maxRangeEnd: 80,
            maxRangeWidth: 1000,
          },
        },
      } as any);

      dataSource.handleMessageFromServer({
        type: "viewport-update",
        mode: "batch",
        rows: [],
        size: 1000,
      } as any);

      send["mockClear"]();
      dataSource.range = Range(50, 120);

      expect(send).toHaveBeenCalledWith({
        type: "setViewRange",
        viewport: "vp1",
        range: { from: 50, to: 80 },
      });
    });

    it("constrains range using maxRangeWidth from subscribed.tableSchema.rangeLimits", async () => {
      const { send } = await ConnectionManager.serverAPI;
      const dataSource = new VuuDataSource({ table, viewport: "vp1" });
      await dataSource.subscribe({}, callback);

      dataSource.handleMessageFromServer({
        type: "subscribed",
        tableSchema: {
          rangeLimits: {
            maxRangeEnd: 1000,
            maxRangeWidth: 25,
          },
        },
      } as any);

      dataSource.handleMessageFromServer({
        type: "viewport-update",
        mode: "batch",
        rows: [],
        size: 1000,
      } as any);

      send["mockClear"]();
      dataSource.range = Range(50, 120);

      expect(send).toHaveBeenCalledWith({
        type: "setViewRange",
        viewport: "vp1",
        range: { from: 50, to: 75 },
      });
    });
  });

  describe("autoSubscribe Columns", () => {
    it("includes autosubscribe columns in subscription", async () => {
      const callback = () => undefined;
      const dataSource = new VuuDataSource({
        autosubscribeColumns: ["col4"],
        columns: ["col1", "col2", "col3"],
        table,
      });
      await dataSource.subscribe({}, callback);

      const serverAPI = await ConnectionManager.serverAPI;
      expect(serverAPI.subscribe).toHaveBeenCalledWith(
        {
          ...defaultSubscribeOptions,
          columns: ["col1", "col2", "col3", "col4"],
          table: {
            module: "SIMUL",
            table: "instruments",
          },
          viewport: expect.stringMatching(/^\S{21}$/),
        },
        expect.any(Function),
      );
    });

    it("handles dupe autosubscribe columns", async () => {
      const callback = () => undefined;
      const dataSource = new VuuDataSource({
        autosubscribeColumns: ["col1", "col4", "col3"],
        columns: ["col1", "col2", "col3"],
        table,
      });
      await dataSource.subscribe({}, callback);

      const serverAPI = await ConnectionManager.serverAPI;
      expect(serverAPI.subscribe).toHaveBeenCalledWith(
        {
          ...defaultSubscribeOptions,
          columns: ["col1", "col2", "col3", "col4"],
          table: {
            module: "SIMUL",
            table: "instruments",
          },
          viewport: expect.stringMatching(/^\S{21}$/),
        },
        expect.any(Function),
      );
    });

    it("includes autosubscribe columns in columns prop", async () => {
      const dataSource = new VuuDataSource({
        autosubscribeColumns: ["col1", "col4", "col3"],
        columns: ["col1", "col2", "col3"],
        table,
      });
      expect(dataSource.columns).toEqual(["col1", "col2", "col3", "col4"]);
    });

    it("allows update to columns, correctly allowing for autoSubscribe colmns", async () => {
      const dataSource = new VuuDataSource({
        autosubscribeColumns: ["col1", "col4"],
        columns: ["col1", "col2", "col3"],
        table,
      });
      expect(dataSource.columns).toEqual(["col1", "col2", "col3", "col4"]);
      expect(dataSource.config.columns).toEqual([
        "col1",
        "col2",
        "col3",
        "col4",
      ]);

      dataSource.columns = ["col1", "col2"];

      expect(dataSource.columns).toEqual(["col1", "col2", "col4"]);
      expect(dataSource.config.columns).toEqual(["col1", "col2", "col4"]);

      // Simulates adding an autosubscribed column via column picker (dataSource.columns.concat("col4"))
      dataSource.columns = dataSource.columns.concat("col4");
      expect(dataSource.columns).toEqual(["col1", "col2", "col4"]);
      expect(dataSource.config.columns).toEqual(["col1", "col2", "col4"]);
    });

    it("includes autosubscribe columns when columns are passed to subscribe", async () => {
      const callback = () => undefined;
      const dataSource = new VuuDataSource({
        autosubscribeColumns: ["col4"],
        columns: ["col1", "col2"],
        table,
      });
      await dataSource.subscribe({ columns: ["col1", "col3"] }, callback);

      const serverAPI = await ConnectionManager.serverAPI;
      expect(serverAPI.subscribe).toHaveBeenCalledWith(
        {
          ...defaultSubscribeOptions,
          columns: ["col1", "col3", "col4"],
          table: {
            module: "SIMUL",
            table: "instruments",
          },
          viewport: expect.stringMatching(/^\S{21}$/),
        },
        expect.any(Function),
      );
      expect(dataSource.columns).toEqual(["col1", "col3", "col4"]);
      expect(dataSource.config.columns).toEqual(["col1", "col3", "col4"]);
    });
  });

  describe("filter columns", () => {
    const callback = () => undefined;
    const subscribedColumns = async () => {
      const serverAPI = await ConnectionManager.serverAPI;
      const [[{ columns }]] = (
        serverAPI.subscribe as unknown as {
          mock: { calls: [[{ columns: string[] }]] };
        }
      ).mock.calls.slice(-1) as [[{ columns: string[] }]];
      return columns;
    };

    it("subscribes to columns referenced by the filter but not requested", async () => {
      const dataSource = new VuuDataSource({
        columns: ["ric", "description"],
        filterSpec: { filter: 'marketCap > 30000000000 and ccy = "EUR"' },
        table,
      });
      await dataSource.subscribe({}, callback);
      expect(await subscribedColumns()).toEqual([
        "ric",
        "description",
        "marketCap",
        "ccy",
      ]);
    });

    it("does not repeat filter columns that are requested", async () => {
      const dataSource = new VuuDataSource({
        columns: ["ric", "ccy"],
        filterSpec: { filter: 'ccy = "EUR"' },
        table,
      });
      await dataSource.subscribe({}, callback);
      expect(await subscribedColumns()).toEqual(["ric", "ccy"]);
    });

    it("subscribes to filter and base filter columns passed to subscribe", async () => {
      const dataSource = new VuuDataSource({ columns: ["ric"], table });
      await dataSource.subscribe(
        {
          baseFilterSpec: { filter: 'exchange = "XLON"' },
          filterSpec: { filter: "price > 100" },
        },
        callback,
      );
      expect(await subscribedColumns()).toEqual(["ric", "exchange", "price"]);
    });

    it("adds a filter column when filter is set, removes it when filter is cleared", async () => {
      const dataSource = new VuuDataSource({
        columns: ["ric", "description"],
        table,
        viewport: "vp1",
      });
      await dataSource.subscribe({}, callback);
      const serverAPI = await ConnectionManager.serverAPI;
      const { send } = serverAPI;
      send["mockClear"]();

      dataSource.setFilter({ column: "marketCap", op: ">", value: 30e9 });
      expect(dataSource.columns).toEqual(["ric", "description", "marketCap"]);
      expect(send).toHaveBeenLastCalledWith(
        expect.objectContaining({
          type: "config",
          config: expect.objectContaining({
            columns: ["ric", "description", "marketCap"],
            filterSpec: expect.objectContaining({
              filter: "marketCap > 30000000000",
            }),
          }),
        }),
      );

      dataSource.setFilter({ column: "pe", op: "<", value: 20 });
      expect(dataSource.columns).toEqual(["ric", "description", "pe"]);

      dataSource.clearFilter();
      expect(dataSource.columns).toEqual(["ric", "description"]);
      expect(send).toHaveBeenLastCalledWith(
        expect.objectContaining({
          type: "config",
          config: expect.objectContaining({
            columns: ["ric", "description"],
          }),
        }),
      );
    });

    it("keeps a filter column subscribed when requested, after filter is cleared", async () => {
      const dataSource = new VuuDataSource({
        columns: ["ric"],
        filterSpec: { filter: "marketCap > 1000" },
        table,
      });
      expect(dataSource.columns).toEqual(["ric", "marketCap"]);
      // e.g. switching to a column set that shows the filter column
      dataSource.columns = ["ric", "marketCap", "pe"];
      dataSource.clearFilter();
      expect(dataSource.columns).toEqual(["ric", "marketCap", "pe"]);
    });

    it("keeps filter columns subscribed when requested columns change", async () => {
      const dataSource = new VuuDataSource({
        columns: ["ric", "description"],
        filterSpec: { filter: "marketCap > 1000" },
        table,
      });
      dataSource.columns = ["ric"];
      expect(dataSource.columns).toEqual(["ric", "marketCap"]);
      // removing the filter column itself, as a column picker would
      dataSource.columns = dataSource.columns.filter(
        (name) => name !== "marketCap",
      );
      expect(dataSource.columns).toEqual(["ric", "marketCap"]);
    });

    it("does not drop autosubscribe columns when a filter column is removed", async () => {
      const dataSource = new VuuDataSource({
        autosubscribeColumns: ["ccy"],
        columns: ["ric"],
        filterSpec: { filter: 'ccy = "EUR" and price > 10' },
        table,
      });
      expect(dataSource.columns).toEqual(["ric", "ccy", "price"]);
      dataSource.clearFilter();
      expect(dataSource.columns).toEqual(["ric", "ccy"]);
    });

    it("includes filter columns in config columns", async () => {
      const dataSource = new VuuDataSource({ columns: ["ric"], table });
      dataSource.filter = { filter: "price > 10" };
      expect(dataSource.config.columns).toEqual(["ric", "price"]);
    });
  });
});

describe("VuuDataSource createSessionDataSource session config", () => {
  const table = { module: "SIMUL", table: "instruments" };
  const sessionTableResponse = {
    type: "SUCCESS_RESULT",
    data: { table: { module: "SIMUL", table: "session-xyz" } },
  };

  const subscribedDataSource = async (
    props: ConstructorParameters<typeof VuuDataSource>[0],
  ) => {
    const dataSource = new VuuDataSource(props);
    await dataSource.subscribe({}, () => undefined);
    dataSource.handleMessageFromServer({
      type: "subscribed",
      tableSchema: { columns: [], key: "id", table: props.table },
    } as unknown as Parameters<VuuDataSource["handleMessageFromServer"]>[0]);
    return dataSource;
  };

  it("restricts session columns to session.columns when no call-time override is supplied", async () => {
    const { rpcCall } = await ConnectionManager.serverAPI;
    vi.mocked(rpcCall).mockResolvedValueOnce(sessionTableResponse as any);
    const dataSource = await subscribedDataSource({
      table,
      columns: ["bbg", "currency", "description"],
      session: { columns: ["ric", "isin"] },
    });

    const session = await dataSource.createSessionDataSource("All", "export");

    expect(session?.columns).toEqual(["ric", "isin"]);
  });

  it("a call-time override takes precedence over the datasource's own session config", async () => {
    const { rpcCall } = await ConnectionManager.serverAPI;
    vi.mocked(rpcCall).mockResolvedValueOnce(sessionTableResponse as any);
    const dataSource = await subscribedDataSource({
      table,
      columns: ["bbg", "currency", "description"],
      session: { columns: ["ric", "isin"] },
    });

    const session = await dataSource.createSessionDataSource("All", "export", {
      columns: ["lotSize"],
    });

    expect(session?.columns).toEqual(["lotSize"]);
  });

  it("without session.columns or a call-time override, the session inherits the source columns", async () => {
    const { rpcCall } = await ConnectionManager.serverAPI;
    vi.mocked(rpcCall).mockResolvedValueOnce(sessionTableResponse as any);
    const dataSource = await subscribedDataSource({
      table,
      columns: ["bbg", "currency", "description"],
      autosubscribeColumns: ["ric"],
    });

    const session = await dataSource.createSessionDataSource("All", "export");

    expect(session?.columns).toEqual(["bbg", "currency", "description", "ric"]);
  });

  describe("createSessionTable rpc params", () => {
    const lastRpcParams = async () => {
      const { rpcCall } = await ConnectionManager.serverAPI;
      return (vi.mocked(rpcCall).mock.lastCall?.[0] as any)?.params;
    };

    it("sends only copyOption and sessionType when no blueprint params are set", async () => {
      const { rpcCall } = await ConnectionManager.serverAPI;
      vi.mocked(rpcCall).mockResolvedValueOnce(sessionTableResponse as any);
      const dataSource = await subscribedDataSource({
        table,
        session: { columns: ["ric"] },
      });

      await dataSource.createSessionDataSource("All", "export");

      expect(await lastRpcParams()).toEqual({
        copyOption: "All",
        sessionType: "export",
      });
    });

    it("sends sessionTableName and columnsToCopy (joined) from a call-time override", async () => {
      const { rpcCall } = await ConnectionManager.serverAPI;
      vi.mocked(rpcCall).mockResolvedValueOnce(sessionTableResponse as any);
      const dataSource = await subscribedDataSource({ table });

      await dataSource.createSessionDataSource("Empty", "import", {
        sessionTableName: "import-instruments-basic",
        columnsToCopy: ["ric", "isin", "currency"],
      });

      expect(await lastRpcParams()).toEqual({
        copyOption: "Empty",
        sessionType: "import",
        sessionTableName: "import-instruments-basic",
        columnsToCopy: "ric,isin,currency",
      });
    });

    it('sends columnsToCopy "*" unchanged', async () => {
      const { rpcCall } = await ConnectionManager.serverAPI;
      vi.mocked(rpcCall).mockResolvedValueOnce(sessionTableResponse as any);
      const dataSource = await subscribedDataSource({ table });

      await dataSource.createSessionDataSource("All", "edit", {
        columnsToCopy: "*",
      });

      expect(await lastRpcParams()).toEqual({
        copyOption: "All",
        sessionType: "edit",
        columnsToCopy: "*",
      });
    });

    it("falls back to the datasource's session config for blueprint params", async () => {
      const { rpcCall } = await ConnectionManager.serverAPI;
      vi.mocked(rpcCall).mockResolvedValueOnce(sessionTableResponse as any);
      const dataSource = await subscribedDataSource({
        table,
        session: { sessionTableName: "edit-instruments-lite" },
      });

      await dataSource.createSessionDataSource("Selected");

      expect(await lastRpcParams()).toEqual({
        copyOption: "Selected",
        sessionType: "edit",
        sessionTableName: "edit-instruments-lite",
      });
    });
  });

  it("stores the source datasource on created session datasources", async () => {
    const { rpcCall } = await ConnectionManager.serverAPI;
    vi.mocked(rpcCall).mockResolvedValueOnce(sessionTableResponse as any);
    const dataSource = await subscribedDataSource({ table });
    const otherDataSource = new VuuDataSource({
      table: { module: "SIMUL", table: "orders" },
    });

    const session = await dataSource.createSessionDataSource("All", "export");

    expect(session?.isSessionDataSourceOf(dataSource)).toBe(true);
    expect(session?.isSessionDataSourceOf(otherDataSource)).toBe(false);
    expect(dataSource.isSessionDataSourceOf(session as VuuDataSource)).toBe(
      false,
    );
  });

  it("rejects when the returned session table's module does not match session.table", async () => {
    const { rpcCall } = await ConnectionManager.serverAPI;
    vi.mocked(rpcCall).mockResolvedValueOnce(sessionTableResponse as any);
    const dataSource = await subscribedDataSource({
      table,
      session: { table: { module: "WRONG_MODULE", table: "whatever" } },
    });

    await expect(
      dataSource.createSessionDataSource("All", "export"),
    ).rejects.toThrow(/does not match expected edit table module/);
  });

  it("unsubscribes a session datasource when subscribe-failed is received from the server, but leaves permanent datasources subscribed", async () => {
    const { rpcCall } = await ConnectionManager.serverAPI;
    vi.mocked(rpcCall).mockResolvedValueOnce(sessionTableResponse as any);
    const dataSource = await subscribedDataSource({
      table,
      viewport: "vp-source",
    });
    const session = await dataSource.createSessionDataSource("All", "edit");
    const sessionCallback = vi.fn();
    await session?.subscribe({}, sessionCallback);

    const onSessionUnsubscribed = vi.fn(() => session?.status);
    session?.on("unsubscribed", onSessionUnsubscribed);

    session?.handleMessageFromServer({
      clientViewportId: "session-xyz",
      type: "subscribe-failed",
      msg: "no such session table",
    });

    expect(sessionCallback).toHaveBeenCalledWith({
      clientViewportId: "session-xyz",
      type: "subscribe-failed",
      msg: "no such session table",
    });
    expect(session?.status).toBe("unsubscribed");
    expect(onSessionUnsubscribed).toHaveBeenCalledWith("session-xyz");
    expect(onSessionUnsubscribed).toHaveReturnedWith("unsubscribed");

    const onSourceUnsubscribed = vi.fn();
    dataSource.on("unsubscribed", onSourceUnsubscribed);
    dataSource.handleMessageFromServer({
      clientViewportId: "vp-source",
      type: "subscribe-failed",
      msg: "transient error",
    });
    expect(dataSource.status).not.toBe("unsubscribed");
    expect(onSourceUnsubscribed).not.toHaveBeenCalled();
  });
});

describe("VuuDataSource editCell", () => {
  const table = { module: "SIMUL", table: "instruments" };

  const subscribedDataSource = async () => {
    const dataSource = new VuuDataSource({ table });
    await dataSource.subscribe({}, () => undefined);
    dataSource.handleMessageFromServer({
      type: "subscribed",
      tableSchema: { columns: [], key: "id", table },
    } as unknown as Parameters<VuuDataSource["handleMessageFromServer"]>[0]);
    return dataSource;
  };

  const lastRpcParams = async () => {
    const { rpcCall } = await ConnectionManager.serverAPI;
    return (vi.mocked(rpcCall).mock.lastCall?.[0] as any)?.params;
  };

  it("sends a null edit, which clears a cell, as an empty string", async () => {
    const { rpcCall } = await ConnectionManager.serverAPI;
    vi.mocked(rpcCall).mockResolvedValueOnce({
      type: "SUCCESS_RESULT",
      data: undefined,
    } as any);
    const dataSource = await subscribedDataSource();

    await dataSource.editCell("key-1", "description", null);

    expect(await lastRpcParams()).toEqual({
      column: "description",
      data: "",
      key: "key-1",
    });
  });

  it.each([
    ["a string", "EDITED"],
    ["an empty string", ""],
    ["a number", 0],
    ["a boolean", false],
  ])("sends %s unchanged", async (_, value) => {
    const { rpcCall } = await ConnectionManager.serverAPI;
    vi.mocked(rpcCall).mockResolvedValueOnce({
      type: "SUCCESS_RESULT",
      data: undefined,
    } as any);
    const dataSource = await subscribedDataSource();

    await dataSource.editCell("key-1", "price", value);

    expect(await lastRpcParams()).toEqual({
      column: "price",
      data: value,
      key: "key-1",
    });
  });
});
