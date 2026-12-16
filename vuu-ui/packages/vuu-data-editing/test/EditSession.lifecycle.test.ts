import type { DataSource } from "@vuu-ui/vuu-data-types";
import type {
  RpcResultError,
  RpcResultSuccess,
} from "@vuu-ui/vuu-protocol-types";
import { StaleUpdateError as UtilsStaleUpdateError } from "@vuu-ui/vuu-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EditSession, StaleUpdateError } from "../src";

vi.hoisted(() => {
  class MockWorker {
    onmessage: ((event: MessageEvent) => void) | null = null;

    constructor(_url: string) {
      void _url;
    }

    postMessage(_message: unknown) {
      void _message;
    }

    terminate() {
      return undefined;
    }
  }

  vi.stubGlobal("Worker", MockWorker);
});

type Editable = Required<DataSource>;
type AddRow = Editable["addRow"];
type CreateSession = Editable["createSessionDataSource"];
type EndEdit = Editable["endEditSession"];
type EditCell = Editable["editCell"];

const SUCCESS: RpcResultSuccess = { type: "SUCCESS_RESULT", data: undefined };
const ERROR: RpcResultError = {
  type: "ERROR_RESULT",
  errorMessage: "edit rejected",
};

class MockDataSource {
  constructor(
    private endEdit: EndEdit,
    private createSession: CreateSession,
    private edit: EditCell = vi.fn().mockResolvedValue(SUCCESS),
    private addRowImpl?: AddRow,
  ) {}

  addRow(...args: Parameters<AddRow>) {
    return this.addRowImpl?.(...args);
  }

  endEditSession(...args: Parameters<EndEdit>) {
    return this.endEdit(...args);
  }

  createSessionDataSource(...args: Parameters<CreateSession>) {
    return this.createSession(...args);
  }

  editCell(...args: Parameters<EditCell>) {
    return this.edit(...args);
  }
}

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, reject, resolve };
};

describe("EditSession lifecycle", () => {
  let createSession: CreateSession;
  let editSession: EditSession;
  let editCell: EditCell;
  let endEdit: EndEdit;

  beforeEach(() => {
    endEdit = vi.fn();
    editCell = vi.fn().mockResolvedValue(SUCCESS);
    createSession = vi.fn(
      async () => dataSource as unknown as DataSource,
    ) as CreateSession;
    const dataSource = new MockDataSource(
      endEdit,
      createSession,
      editCell,
    ) as unknown as DataSource;
    editSession = new EditSession({ dataSource: dataSource });
  });

  it("publishes lifecycle transitions", async () => {
    const lifecycleListener = vi.fn();
    editSession.on("lifecycle", lifecycleListener);

    await editSession.begin();
    await editSession.end();

    expect(lifecycleListener.mock.calls.map(([state]) => state.status)).toEqual(
      ["starting", "active", "ending", "idle"],
    );
  });

  it("adds a populated row and updates the add count after success", async () => {
    const addRow = vi.fn<AddRow>().mockResolvedValue({
      data: undefined,
      type: "SUCCESS_RESULT",
    });
    editSession = new EditSession({
      dataSource: new MockDataSource(
        endEdit,
        createSession,
        editCell,
        addRow,
      ) as unknown as DataSource,
    });

    await editSession.addRow({ id: 7, name: "Alice" });

    expect(addRow).toHaveBeenCalledWith({ id: 7, name: "Alice" });
    expect(editSession.addCount).toBe(1);
  });

  it("adds a new row through the datasource addRow method", async () => {
    const datasourceAddRow = vi.fn<AddRow>().mockResolvedValue(SUCCESS);
    const source = new MockDataSource(
      endEdit,
      createSession,
      editCell,
      datasourceAddRow,
    ) as unknown as DataSource;
    editSession = new EditSession({ dataSource: source });
    editSession.configureNewRow(["role_name"], ["role_name"]);
    editSession.setNewRowValue("role_name", "Administrator");

    await expect(editSession.addNewRow()).resolves.toEqual(SUCCESS);

    expect(datasourceAddRow).toHaveBeenCalledWith({
      role_name: "Administrator",
    });
    expect(editSession.addCount).toBe(1);
  });

  it("does not update the add count when adding a row fails", async () => {
    const addRow = vi.fn<AddRow>().mockResolvedValue({
      errorMessage: "Insert rejected",
      type: "ERROR_RESULT",
    });
    editSession = new EditSession({
      dataSource: new MockDataSource(
        endEdit,
        createSession,
        editCell,
        addRow,
      ) as unknown as DataSource,
    });

    await editSession.addRow({ id: 7 });

    expect(editSession.addCount).toBe(0);
  });

  it("owns draft values and required-field errors for a new row", async () => {
    const addRow = vi.fn<AddRow>().mockResolvedValue(SUCCESS);
    editSession = new EditSession({
      dataSource: new MockDataSource(endEdit, createSession, editCell, addRow),
    });
    editSession.configureNewRow(["id", "name"]);
    editSession.setNewRowValue("id", 7);
    expect(editSession.isNewRowComplete()).toBe(false);

    await expect(editSession.addNewRow()).resolves.toEqual(SUCCESS);
    expect(editSession.newRowState.errors).toEqual({ name: "Value required" });
    expect(addRow).not.toHaveBeenCalled();

    editSession.setNewRowValue("name", "Alice");
    expect(editSession.isNewRowComplete()).toBe(true);
    await expect(editSession.addNewRow()).resolves.toEqual(SUCCESS);
    expect(addRow).toHaveBeenCalledWith({ id: 7, name: "Alice" });
    expect(editSession.newRowState).toMatchObject({
      draftRevision: 1,
      errors: {},
      values: {},
    });
  });

  it("allows some columns to be optional for a new row", async () => {
    const addRow = vi.fn<AddRow>().mockResolvedValue(SUCCESS);
    editSession = new EditSession({
      dataSource: new MockDataSource(endEdit, createSession, editCell, addRow),
    });
    editSession.configureNewRow(["id", "name", "description"], ["id", "name"]);
    editSession.setNewRowValue("id", 7);
    expect(editSession.isNewRowComplete()).toBe(false);

    await expect(editSession.addNewRow()).resolves.toEqual(SUCCESS);
    expect(editSession.newRowState.errors).toEqual({ name: "Value required" });
    expect(addRow).not.toHaveBeenCalled();

    editSession.setNewRowValue("name", "Alice");
    expect(editSession.isNewRowComplete()).toBe(true);
    await expect(editSession.addNewRow()).resolves.toEqual(SUCCESS);
    expect(addRow).toHaveBeenCalledWith({ id: 7, name: "Alice" });
    expect(editSession.newRowState).toMatchObject({
      draftRevision: 1,
      errors: {},
      values: {},
    });
  });

  it("blocks new-row completion and submission when an optional column has an invalid value", async () => {
    const addRow = vi.fn<AddRow>().mockResolvedValue(SUCCESS);
    editSession = new EditSession({
      dataSource: new MockDataSource(endEdit, createSession, editCell, addRow),
    });
    editSession.configureNewRow(["id", "name", "quantity"], ["id", "name"]);
    editSession.setNewRowValue("id", 7);
    editSession.setNewRowError("quantity", "Invalid quantity");
    editSession.setNewRowValue("name", "Alice");

    expect(editSession.isNewRowComplete()).toBe(false);

    await expect(editSession.addNewRow()).resolves.toEqual(SUCCESS);
    expect(addRow).not.toHaveBeenCalled();
    expect(editSession.newRowState.errors).toEqual({
      quantity: "Invalid quantity",
    });

    // Clearing the optional column value clears its error and allows submission
    editSession.setNewRowValue("quantity", undefined);
    expect(editSession.newRowState.errors).toEqual({});
    expect(editSession.newRowState.values).toEqual({ id: 7, name: "Alice" });
    expect(editSession.isNewRowComplete()).toBe(true);

    await expect(editSession.addNewRow()).resolves.toEqual(SUCCESS);
    expect(addRow).toHaveBeenCalledWith({ id: 7, name: "Alice" });
  });

  it("reports a server rejection against the final column and allows a retry", async () => {
    const addRow = vi
      .fn<AddRow>()
      .mockResolvedValueOnce({
        errorMessage: "Insert rejected",
        type: "ERROR_RESULT",
      })
      .mockResolvedValue(SUCCESS);
    editSession = new EditSession({
      dataSource: new MockDataSource(endEdit, createSession, editCell, addRow),
    });
    editSession.configureNewRow(["id", "name"]);
    editSession.setNewRowValue("id", 7);
    editSession.setNewRowValue("name", "Alice");

    await expect(editSession.addNewRow()).resolves.toMatchObject({
      type: "ERROR_RESULT",
    });
    expect(editSession.newRowState).toMatchObject({
      errors: { name: "Insert rejected" },
      rowErrorColumn: "name",
    });

    await expect(editSession.addNewRow()).resolves.toEqual(SUCCESS);
    expect(addRow).toHaveBeenCalledTimes(2);
    expect(editSession.newRowState.errors).toEqual({});
  });

  it("clears a server rejection when any draft value changes", async () => {
    const addRow = vi.fn<AddRow>().mockResolvedValue({
      errorMessage: "Insert rejected",
      type: "ERROR_RESULT",
    });
    editSession = new EditSession({
      dataSource: new MockDataSource(endEdit, createSession, editCell, addRow),
    });
    editSession.configureNewRow(["id", "name"]);
    editSession.setNewRowValue("id", 7);
    editSession.setNewRowValue("name", "Alice");
    await editSession.addNewRow();

    editSession.setNewRowValue("id", 8);
    expect(editSession.newRowState.errors).toEqual({});
    expect(editSession.newRowState.rowErrorColumn).toBeUndefined();
  });

  it("prevents duplicate new-row submissions", async () => {
    const pendingAdd = deferred<RpcResultSuccess>();
    const addRow = vi.fn<AddRow>().mockReturnValue(pendingAdd.promise);
    editSession = new EditSession({
      dataSource: new MockDataSource(endEdit, createSession, editCell, addRow),
    });
    editSession.configureNewRow(["id"]);
    editSession.setNewRowValue("id", 7);

    const firstAdd = editSession.addNewRow();
    await Promise.resolve();
    const secondAdd = editSession.addNewRow();
    pendingAdd.resolve(SUCCESS);

    await expect(firstAdd).resolves.toEqual(SUCCESS);
    await expect(secondAdd).resolves.toEqual(SUCCESS);
    expect(addRow).toHaveBeenCalledTimes(1);
  });

  it("serializes end behind a pending begin", async () => {
    const pendingBegin = deferred<DataSource | undefined>();
    createSession = vi.fn(() => pendingBegin.promise);
    const dataSource = new MockDataSource(endEdit, createSession);
    editSession = new EditSession({ dataSource: dataSource });

    const beginPromise = editSession.begin();
    await Promise.resolve();
    expect(editSession.lifecycle.status).toBe("starting");

    const endPromise = editSession.end();
    expect(endEdit).not.toHaveBeenCalled();

    pendingBegin.resolve(dataSource as unknown as DataSource);
    await beginPromise;
    await endPromise;

    expect(createSession).toHaveBeenCalledTimes(1);
    expect(endEdit).toHaveBeenCalledTimes(1);
    expect(editSession.lifecycle).toEqual({ status: "idle" });
  });

  it("does not begin a second session when begin is queued twice", async () => {
    await Promise.all([editSession.begin(), editSession.begin()]);

    expect(createSession).toHaveBeenCalledTimes(1);
    expect(editSession.lifecycle.status).toBe("active");
  });

  it("forwards copy options and defaults to All, defaults sessionType to edit", async () => {
    await editSession.begin();
    expect(createSession).toHaveBeenCalledWith("All", "edit");

    await editSession.end();
    createSession = vi.fn(
      async () => selectedDataSource as unknown as DataSource,
    ) as CreateSession;
    const selectedDataSource = new MockDataSource(endEdit, createSession);
    editSession = new EditSession({ dataSource: selectedDataSource });
    await editSession.begin("Selected");
    expect(createSession).toHaveBeenCalledWith("Selected", "edit");
  });

  it("forwards sessionType to createSessionDataSource", async () => {
    await editSession.begin("Empty", "import");
    expect(createSession).toHaveBeenCalledWith("Empty", "import");
  });

  it("keeps a failed end session active and allows retry", async () => {
    const endError = new Error("end failed");
    endEdit = vi
      .fn()
      .mockRejectedValueOnce(endError)
      .mockResolvedValueOnce(undefined);
    createSession = vi.fn(
      async () => dataSource as unknown as DataSource,
    ) as CreateSession;
    const dataSource = new MockDataSource(endEdit, createSession);
    editSession = new EditSession({ dataSource: dataSource });

    await editSession.begin();
    await expect(editSession.end()).rejects.toBe(endError);

    expect(editSession.lifecycle).toMatchObject({
      status: "error",
      operation: "end",
      error: endError,
    });
    expect(editSession.inEditMode).toBe(true);

    await editSession.end();
    expect(editSession.lifecycle).toEqual({ status: "idle" });
  });

  it("re-exports and handles stale update errors", async () => {
    const staleUpdateError = new StaleUpdateError("stale update");
    const editStateListener = vi.fn();
    endEdit = vi.fn().mockRejectedValue(staleUpdateError);
    createSession = vi.fn(
      async () => dataSource as unknown as DataSource,
    ) as CreateSession;
    const dataSource = new MockDataSource(endEdit, createSession);
    editSession = new EditSession({ dataSource: dataSource });
    editSession.on("editState", editStateListener);

    expect(StaleUpdateError).toBe(UtilsStaleUpdateError);
    await editSession.begin();
    await expect(editSession.end()).rejects.toBe(staleUpdateError);
    expect(editStateListener).toHaveBeenCalledWith("stale");
    expect(editSession.editState).toBe("stale");
  });

  it("keeps stale authoritative until a successful retry ends the session", async () => {
    const staleUpdateError = new StaleUpdateError("stale update");
    endEdit = vi
      .fn()
      .mockRejectedValueOnce(staleUpdateError)
      .mockResolvedValueOnce(undefined);
    createSession = vi.fn(
      async () => dataSource as unknown as DataSource,
    ) as CreateSession;
    const dataSource = new MockDataSource(endEdit, createSession);
    editSession = new EditSession({ dataSource: dataSource });

    await editSession.begin();
    await editSession.commit("row-1", "price", 100, 101, true);
    await expect(editSession.end(true)).rejects.toBe(staleUpdateError);
    expect(editSession.editState).toBe("stale");

    await editSession.end(true, true);
    expect(editSession.editState).toBe("clean");

    await editSession.begin();
    expect(editSession.editState).toBe("clean");
  });

  it("prioritizes validation over stale and restores stale after correction", async () => {
    const staleUpdateError = new StaleUpdateError("stale update");
    endEdit = vi.fn().mockRejectedValue(staleUpdateError);
    createSession = vi.fn(
      async () => dataSource as unknown as DataSource,
    ) as CreateSession;
    const dataSource = new MockDataSource(endEdit, createSession);
    editSession = new EditSession({ dataSource: dataSource });

    await editSession.begin();
    await editSession.commit("row-1", "price", 100, 101, true);
    await expect(editSession.end(true)).rejects.toBe(staleUpdateError);
    await editSession.commit("row-1", "price", 100, "invalid", false);

    expect(editSession.editState).toBe("invalid");
    expect(editSession.invalidCount).toBe(1);

    await editSession.commit("row-1", "price", 100, 102, true);
    expect(editSession.editState).toBe("stale");
    expect(editSession.invalidCount).toBe(0);
  });

  it("runs edits and end operations on the created session datasource", async () => {
    const sessionEnd = vi.fn<EndEdit>().mockResolvedValue(undefined);
    const sessionEdit = vi.fn<EditCell>().mockResolvedValue(SUCCESS);
    const unusedCreate = vi.fn<CreateSession>();
    const sessionDataSource = new MockDataSource(
      sessionEnd,
      unusedCreate,
      sessionEdit,
    );
    const sourceEnd = vi.fn<EndEdit>();
    const sourceEdit = vi.fn<EditCell>();
    const sourceCreate = vi
      .fn<CreateSession>()
      .mockResolvedValue(sessionDataSource as unknown as DataSource);
    const sourceDataSource = new MockDataSource(
      sourceEnd,
      sourceCreate,
      sourceEdit,
    );
    editSession = new EditSession({ dataSource: sourceDataSource });

    await editSession.begin();
    expect(editSession.sessionDataSource).toBe(sessionDataSource);
    await editSession.commit("row-1", "price", 100, 101, true);
    await editSession.end(true);

    expect(sessionEdit).toHaveBeenCalledWith("row-1", "price", 101);
    expect(sessionEnd).toHaveBeenCalledWith(true, false);
    expect(sourceEdit).not.toHaveBeenCalled();
    expect(sourceEnd).not.toHaveBeenCalled();
    expect(editSession.dataSource).toBe(sourceDataSource);
    expect(editSession.sessionDataSource).toBeUndefined();
  });

  it("keeps the session datasource selected after an end failure", async () => {
    const endError = new Error("end failed");
    const sessionEnd = vi.fn<EndEdit>().mockRejectedValue(endError);
    const sessionDataSource = new MockDataSource(
      sessionEnd,
      vi.fn<CreateSession>(),
    );
    const sourceDataSource = new MockDataSource(
      vi.fn<EndEdit>(),
      vi
        .fn<CreateSession>()
        .mockResolvedValue(sessionDataSource as unknown as DataSource),
    );
    editSession = new EditSession({ dataSource: sourceDataSource });

    await editSession.begin();
    await expect(editSession.end(true)).rejects.toBe(endError);

    expect(editSession.dataSource).toBe(sessionDataSource);
    expect(editSession.sessionDataSource).toBe(sessionDataSource);
    expect(editSession.lifecycle).toMatchObject({
      operation: "end",
      sessionDataSource,
      status: "error",
    });
  });

  describe("with createCopySource", () => {
    /** Reports its size as soon as it is subscribed. */
    const copySource = () => {
      const source = {
        subscribe: vi.fn<DataSource["subscribe"]>(async (_props, callback) => {
          callback({
            clientViewportId: "copy",
            mode: "size-only",
            size: 10,
            type: "viewport-update",
          });
        }),
        unsubscribe: vi.fn(),
      };
      return source as typeof source & DataSource;
    };

    it("an All session is copied once the copy source has reported its size", async () => {
      let callback: Parameters<DataSource["subscribe"]>[1] | undefined;
      const source = {
        subscribe: vi.fn<DataSource["subscribe"]>(async (_props, cb) => {
          callback = cb;
        }),
        unsubscribe: vi.fn(),
      } as unknown as DataSource;
      editSession = new EditSession({
        createCopySource: () => source,
        dataSource: new MockDataSource(
          endEdit,
          createSession,
        ) as unknown as DataSource,
      });

      const begin = editSession.begin();
      await vi.waitFor(() => expect(callback).toBeDefined());
      expect(createSession).not.toHaveBeenCalled();

      callback?.({
        clientViewportId: "copy",
        mode: "size-only",
        size: 0,
        type: "viewport-update",
      });
      await begin;
      expect(createSession).toHaveBeenCalledWith(
        "All",
        "edit",
        undefined,
        source,
      );
    });

    it("begin fails, and the copy source is released, when it fails to subscribe", async () => {
      const source = {
        subscribe: vi.fn<DataSource["subscribe"]>(async (_props, callback) => {
          callback({ clientViewportId: "copy", type: "subscribe-failed" });
        }),
        unsubscribe: vi.fn(),
      };
      editSession = new EditSession({
        createCopySource: () => source as unknown as DataSource,
        dataSource: new MockDataSource(
          endEdit,
          createSession,
        ) as unknown as DataSource,
      });

      await expect(editSession.begin()).rejects.toThrow("subscribe failed");
      expect(createSession).not.toHaveBeenCalled();
      expect(source.unsubscribe).toHaveBeenCalledTimes(1);
      expect(editSession.copySource).toBeUndefined();
    });

    it("the source as copy source is neither subscribed nor unsubscribed", async () => {
      const dataSource = Object.assign(
        new MockDataSource(endEdit, createSession),
        { subscribe: vi.fn(), unsubscribe: vi.fn() },
      ) as unknown as DataSource;
      editSession = new EditSession({
        createCopySource: () => dataSource,
        dataSource,
      });

      await editSession.begin();
      expect(createSession).toHaveBeenCalledWith(
        "All",
        "edit",
        undefined,
        dataSource,
      );
      expect(editSession.copySource).toBe(dataSource);

      await editSession.end();
      expect(dataSource.subscribe).not.toHaveBeenCalled();
      expect(dataSource.unsubscribe).not.toHaveBeenCalled();
      expect(editSession.copySource).toBeUndefined();
    });

    it("an All session is copied from a copy source, subscribed while the session is active", async () => {
      const source = copySource();
      editSession = new EditSession({
        createCopySource: () => source,
        dataSource: new MockDataSource(
          endEdit,
          createSession,
        ) as unknown as DataSource,
      });

      await editSession.begin();
      expect(createSession).toHaveBeenCalledWith(
        "All",
        "edit",
        undefined,
        source,
      );
      expect(source.subscribe).toHaveBeenCalledTimes(1);
      expect(editSession.copySource).toBe(source);
      expect(source.unsubscribe).not.toHaveBeenCalled();

      await editSession.end();
      expect(source.unsubscribe).toHaveBeenCalledTimes(1);
      expect(editSession.copySource).toBeUndefined();
    });

    it("Selected and Empty sessions are copied from the source itself", async () => {
      const createCopySource = vi.fn(copySource);
      for (const copyOption of ["Selected", "Empty"] as const) {
        editSession = new EditSession({
          createCopySource,
          dataSource: new MockDataSource(
            endEdit,
            createSession,
          ) as unknown as DataSource,
        });
        await editSession.begin(copyOption);
        expect(createSession).toHaveBeenLastCalledWith(copyOption, "edit");
        await editSession.end();
      }
      expect(createCopySource).not.toHaveBeenCalled();
    });

    it("the copy source is released when begin fails", async () => {
      const source = copySource();
      editSession = new EditSession({
        createCopySource: () => source,
        dataSource: new MockDataSource(
          endEdit,
          vi.fn().mockRejectedValueOnce(new Error("begin failed")),
        ) as unknown as DataSource,
      });

      await expect(editSession.begin()).rejects.toThrow("begin failed");
      expect(source.unsubscribe).toHaveBeenCalledTimes(1);
      expect(editSession.copySource).toBeUndefined();
    });
  });

  it("reports begin failures without entering edit mode", async () => {
    const beginError = new Error("begin failed");
    createSession = vi.fn().mockRejectedValueOnce(beginError);
    editSession = new EditSession({
      dataSource: new MockDataSource(endEdit, createSession),
    });

    await expect(editSession.begin()).rejects.toBe(beginError);

    expect(editSession.lifecycle).toMatchObject({
      status: "error",
      operation: "begin",
      error: beginError,
    });
    expect(editSession.inEditMode).toBe(false);
  });

  it("keeps valid and invalid counts correct through repeated edits", async () => {
    const states: string[] = [];
    editSession.on("editState", (state) => states.push(state));
    await editSession.begin();

    await editSession.commit("row-1", "price", 100, 101, true);
    expect([
      editSession.editCount,
      editSession.invalidCount,
      editSession.editState,
    ]).toEqual([1, 0, "dirty"]);

    await editSession.commit("row-1", "price", 100, 102, false);
    await editSession.commit("row-1", "price", 100, 103, false);
    expect([
      editSession.editCount,
      editSession.invalidCount,
      editSession.editState,
    ]).toEqual([0, 1, "invalid"]);

    await editSession.commit("row-1", "price", 100, 104, true);
    await editSession.commit("row-1", "price", 100, 105, true);
    expect([
      editSession.editCount,
      editSession.invalidCount,
      editSession.editState,
    ]).toEqual([1, 0, "dirty"]);

    await editSession.commit("row-1", "price", 100, 100, true);
    expect([
      editSession.editCount,
      editSession.invalidCount,
      editSession.editState,
    ]).toEqual([0, 0, "clean"]);
    expect(states).toEqual(["dirty", "invalid", "dirty", "clean"]);
  });

  it("moves rejected edits from valid to invalid without inflating counts", async () => {
    editCell = vi
      .fn()
      .mockResolvedValueOnce(ERROR)
      .mockResolvedValueOnce(SUCCESS)
      .mockResolvedValueOnce(ERROR)
      .mockResolvedValueOnce(SUCCESS);
    createSession = vi.fn(
      async () => dataSource as unknown as DataSource,
    ) as CreateSession;
    const dataSource = new MockDataSource(endEdit, createSession, editCell);
    editSession = new EditSession({ dataSource: dataSource });
    await editSession.begin();

    await editSession.commit("row-1", "price", 100, 101, true);
    expect([
      editSession.editCount,
      editSession.invalidCount,
      editSession.editState,
    ]).toEqual([0, 1, "invalid"]);

    await editSession.commit("row-1", "price", 100, 102, true);
    expect([editSession.editCount, editSession.invalidCount]).toEqual([1, 0]);

    await editSession.commit("row-1", "price", 100, 103, true);
    expect([editSession.editCount, editSession.invalidCount]).toEqual([0, 1]);

    await editSession.commit("row-1", "price", 100, 100, true);
    expect([
      editSession.editCount,
      editSession.invalidCount,
      editSession.editState,
    ]).toEqual([0, 0, "clean"]);
  });

  it("ignores superseded commit responses and keeps the newest cell state", async () => {
    const first = deferred<RpcResultError>();
    const second = deferred<RpcResultSuccess>();
    editCell = vi
      .fn<EditCell>()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    createSession = vi.fn(
      async () => dataSource as unknown as DataSource,
    ) as CreateSession;
    const dataSource = new MockDataSource(endEdit, createSession, editCell);
    editSession = new EditSession({ dataSource: dataSource });
    await editSession.begin();

    const firstCommit = editSession.commit("row-1", "price", 100, 101, true);
    const secondCommit = editSession.commit("row-1", "price", 101, 102, true);

    second.resolve(SUCCESS);
    await secondCommit;
    first.resolve(ERROR);
    await expect(firstCommit).rejects.toThrow(
      "Edit response superseded for row-1:price",
    );

    expect(editSession.isCellEdited("row-1", "price")).toBe(true);
    expect([
      editSession.editCount,
      editSession.invalidCount,
      editSession.editState,
    ]).toEqual([1, 0, "dirty"]);
  });

  it("keeps concurrent cell responses attached to current row state", async () => {
    const firstRevert = deferred<RpcResultSuccess>();
    const secondRevert = deferred<RpcResultError>();
    editCell = vi
      .fn<EditCell>()
      .mockResolvedValueOnce(SUCCESS)
      .mockResolvedValueOnce(SUCCESS)
      .mockReturnValueOnce(firstRevert.promise)
      .mockReturnValueOnce(secondRevert.promise);
    createSession = vi.fn(
      async () => dataSource as unknown as DataSource,
    ) as CreateSession;
    const dataSource = new MockDataSource(endEdit, createSession, editCell);
    editSession = new EditSession({ dataSource: dataSource });
    await editSession.begin();
    await editSession.commit("row-1", "price", 100, 101, true);
    await editSession.commit("row-1", "size", 10, 11, true);

    const firstCommit = editSession.commit("row-1", "price", 101, 100, true);
    const secondCommit = editSession.commit("row-1", "size", 11, 10, true);
    firstRevert.resolve(SUCCESS);
    await firstCommit;
    secondRevert.resolve(ERROR);
    await secondCommit;

    expect([
      editSession.editCount,
      editSession.invalidCount,
      editSession.editState,
    ]).toEqual([0, 1, "invalid"]);
  });

  it("undoes only edits that existed when the undo request began", async () => {
    const pendingUndo = deferred<RpcResultSuccess>();
    const dataSource: DataSource = {
      createSessionDataSource: vi.fn(
        async () => dataSource as unknown as DataSource,
      ),
      editCell: vi.fn().mockResolvedValue(SUCCESS),
      endEditSession: vi.fn(),
      undoRowChange: vi.fn().mockReturnValue(pendingUndo.promise),
    } as unknown as DataSource;
    editSession = new EditSession({ dataSource: dataSource });
    await editSession.begin();
    await editSession.commit("row-1", "price", 100, 101, true);

    const undo = editSession.undoRowChange("row-1", "editCell");
    await editSession.commit("row-1", "size", 10, 11, true);
    pendingUndo.resolve(SUCCESS);
    await undo;

    expect(editSession.isCellEdited("row-1", "price")).toBe(false);
    expect(editSession.isCellEdited("row-1", "size")).toBe(true);
    expect([editSession.editCount, editSession.invalidCount]).toEqual([1, 0]);
  });

  it("notifies delete count boundaries while cell edits keep the session dirty", async () => {
    const states: string[] = [];
    editSession.on("editState", (state) => states.push(state));
    await editSession.begin();
    await editSession.commit("row-1", "price", 100, 101, true);
    states.length = 0;

    const deleteSelectedRows = vi.fn().mockResolvedValue({
      type: "SUCCESS_RESULT",
    });
    (
      editSession.dataSource as unknown as Record<string, unknown>
    ).deleteSelectedRows = deleteSelectedRows;
    (
      editSession.dataSource as unknown as Record<string, unknown>
    ).selectedRowsCount = 1;

    await editSession.deleteSelectedRows();

    expect(states).toEqual(["dirty"]);
    expect(editSession.editState).toBe("dirty");
  });

  it("automatically ends the edit session without calling endEditSession when the session datasource unsubscribes", async () => {
    const sessionListeners = new Map<string, () => void>();
    const sessionEnd = vi.fn<EndEdit>();
    const sessionDataSource = {
      status: "subscribed",
      editCell: vi.fn<EditCell>().mockResolvedValue(SUCCESS),
      endEditSession: sessionEnd,
      on: vi.fn((event: string, listener: () => void) => {
        sessionListeners.set(event, listener);
      }),
      removeListener: vi.fn((event: string) => {
        sessionListeners.delete(event);
      }),
    } as unknown as DataSource;
    const sourceDataSource = new MockDataSource(
      vi.fn<EndEdit>(),
      vi.fn<CreateSession>().mockResolvedValue(sessionDataSource),
    );
    editSession = new EditSession({
      dataSource: sourceDataSource as unknown as DataSource,
    });

    await editSession.begin();
    await editSession.commit("row-1", "price", 100, 101, true);
    expect(editSession.inEditMode).toBe(true);
    expect(editSession.editState).toBe("dirty");

    (sessionDataSource as { status: string }).status = "unsubscribed";
    sessionListeners.get("unsubscribed")?.();
    await Promise.resolve();
    await Promise.resolve();

    expect(sessionEnd).not.toHaveBeenCalled();
    expect(editSession.lifecycle).toEqual({ status: "idle" });
    expect(editSession.inEditMode).toBe(false);
    expect(editSession.sessionDataSource).toBeUndefined();
    expect(editSession.dataSource).toBe(sourceDataSource);
    expect(editSession.editState).toBe("clean");
    expect(editSession.editCount).toBe(0);
  });
});
