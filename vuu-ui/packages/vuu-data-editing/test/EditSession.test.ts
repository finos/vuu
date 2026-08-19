import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DataSource } from "@vuu-ui/vuu-data-types";
import { EditSession } from "../src";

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
type CreateSession = Editable["createSessionDataSource"];
type EndEdit = Editable["endEditSession"];
type EditCell = Editable["editCell"];

export class MockDataSource {
  constructor(
    private createSession: CreateSession,
    private endEdit: EndEdit,
    private edit: EditCell,
  ) { }

  createSessionDataSource(...args: Parameters<CreateSession>) {
    return this.createSession(...args);
  }

  endEditSession(...args: Parameters<EndEdit>) {
    return this.endEdit(...args);
  }

  editCell(...args: Parameters<EditCell>) {
    return this.edit(...args);
  }

  addRow(_rowData?: any) {
    return Promise.resolve({ data: undefined, type: "SUCCESS_RESULT" as const });
  }
}

describe("EditSession", () => {
  let editSession: EditSession;
  let createSession: CreateSession;
  let endEdit: EndEdit;
  let edit: EditCell;

  beforeEach(() => {
    endEdit = vi.fn();
    edit = vi.fn();
    createSession = vi.fn(
      async () => editApi as unknown as DataSource,
    ) as CreateSession;
    const editApi = new MockDataSource(createSession, endEdit, edit) as unknown as DataSource;
    editSession = new EditSession({ dataSource: editApi });
  });

  it("begins with no edit and zero counts", () => {
    expect(editSession.editCount).toEqual(0);
    expect(editSession.invalidCount).toEqual(0);
    expect(editSession.inEditMode).toEqual(false);
  });

  it("supports the legacy beginEditSession API", async () => {
    const sessionDataSource = {} as DataSource;
    const beginEditSession = vi.fn().mockResolvedValue(sessionDataSource);
    const sourceDataSource = {
      beginEditSession,
    } as unknown as DataSource;
    const legacyEditSession = new EditSession({
      dataSource: sourceDataSource,
      deleteMode: "soft",
      editSessionApi: "beginEditSession",
    });

    await legacyEditSession.begin("Selected");

    expect(beginEditSession).toHaveBeenCalledWith("selected-rows");
    expect(legacyEditSession.sessionDataSource).toBe(sessionDataSource);
  });

  it("edits outside an edit session throw an error", async () => {
    await expect(() =>
      editSession.commit("key-01", "col-1", 100, 150, true),
    ).rejects.toThrowError(/No edit session in progress/);
  });

  it("returns correct state when edit session in progress", async () => {
    await editSession.begin();
    expect(editSession.inEditMode).toEqual(true);
    expect(editSession.isDirty).toEqual(false);
    await editSession.end();
    expect(editSession.inEditMode).toEqual(false);
  });

  it("sets isDirty to true on valid cell edits, invalid edits, additions, and soft deletes", async () => {
    await editSession.begin();
    expect(editSession.isDirty).toEqual(false);

    await editSession.commit("key-01", "col-1", 100, 150, true);
    expect(editSession.isDirty).toEqual(true);

    // Revert edit
    await editSession.commit("key-01", "col-1", 150, 100, true);
    expect(editSession.isDirty).toEqual(false);

    // Invalid edit
    await editSession.commit("key-01", "col-1", 100, "abc", false);
    expect(editSession.isDirty).toEqual(true);

    // Addition
    await editSession.addRow({ id: "new-row-id" });
    expect(editSession.isDirty).toEqual(true);

    await editSession.end();
  });

  it("increments edit count on first edit, emits edit event", async () => {
    const editEventListener = vi.fn();
    editSession.on("editState", editEventListener);

    await editSession.begin();

    await editSession.commit("key-01", "col-1", 100, 150, true);

    expect(editSession.editCount).toEqual(1);
    expect(editEventListener).toHaveBeenCalledTimes(1);
    expect(editEventListener).toHaveBeenCalledWith("dirty");

    await editSession.commit("key-01", "col-2", 100, 150, true);
    expect(editSession.editCount).toEqual(2);
    // no further call
    expect(editEventListener).toHaveBeenCalledTimes(1);

    await editSession.end();
  });

  it("decrements edit count on reverted edits, emits edit event whem no edits remaining", async () => {
    const editEventListener = vi.fn();
    editSession.on("editState", editEventListener);

    await editSession.begin();

    await editSession.commit("key-01", "col-1", 100, 150, true);
    await editSession.commit("key-01", "col-2", 100, 150, true);

    editEventListener.mockClear();

    await editSession.commit("key-01", "col-1", 150, 100, true);
    expect(editSession.editCount).toEqual(1);
    expect(editEventListener).toHaveBeenCalledTimes(0);

    await editSession.commit("key-01", "col-2", 150, 100, true);
    expect(editSession.editCount).toEqual(0);
    expect(editEventListener).toHaveBeenCalledTimes(1);
    expect(editEventListener).toHaveBeenCalledWith("clean");

    await editSession.end();
  });

  it("increments invalid count and emits edit event on invalid commit", async () => {
    const editEventListener = vi.fn();
    editSession.on("editState", editEventListener);

    await editSession.begin();

    await editSession.commit("key-01", "col-1", 100, "abc", false);

    expect(editSession.editCount).toEqual(0);
    expect(editSession.invalidCount).toEqual(1);
    expect(editEventListener).toHaveBeenCalledTimes(1);
    expect(editEventListener).toHaveBeenCalledWith("invalid");

    await editSession.commit("key-01", "col-1", "abc", 150, true);
    expect(editSession.editCount).toEqual(1);
    expect(editEventListener).toHaveBeenCalledTimes(2);
    expect(editEventListener).toHaveBeenNthCalledWith(2, "dirty");

    await editSession.end();
  });

  it("increments invalid count and emits edit event on invalid commit", async () => {
    const editEventListener = vi.fn();
    editSession.on("editState", editEventListener);

    await editSession.begin();

    await editSession.commit("key-01", "col-1", 100, "abc", false);

    expect(editSession.editCount).toEqual(0);
    expect(editSession.invalidCount).toEqual(1);
    expect(editEventListener).toHaveBeenCalledTimes(1);
    expect(editEventListener).toHaveBeenCalledWith("invalid");

    await editSession.commit("key-01", "col-1", "abc", 100, true);
    expect(editSession.editCount).toEqual(0);
    expect(editEventListener).toHaveBeenCalledTimes(2);
    expect(editEventListener).toHaveBeenNthCalledWith(2, "clean");

    await editSession.end();
  });

  it("identifies when a control has been edited during current session", async () => {
    const editEventListener = vi.fn();
    editSession.on("editState", editEventListener);

    await editSession.begin();

    await editSession.commit("key-01", "col-1", 100, 200, true);
    expect(editSession.isCellEdited("key-01", "col-1")).toEqual(true);
    await editSession.commit("key-01", "col-1", 200, 100, true);
    expect(editSession.isCellEdited("key-01", "col-1")).toEqual(false);

    await editSession.end();
  });

  it("does not treat invalid edit asd an edit for tracking purposes", async () => {
    const editEventListener = vi.fn();
    editSession.on("editState", editEventListener);

    await editSession.begin();

    await editSession.commit("key-01", "col-1", 100, "abc", false);
    expect(editSession.isCellEdited("key-01", "col-1")).toEqual(false);
    await editSession.commit("key-01", "col-1", "abc", 200, true);
    expect(editSession.isCellEdited("key-01", "col-1")).toEqual(true);
    await editSession.commit("key-01", "col-1", 200, 100, true);
    expect(editSession.isCellEdited("key-01", "col-1")).toEqual(false);

    await editSession.end();
  });

  it("allows a newly inserted row to be undone without local cell edits", async () => {
    const undoRowChange = vi.fn().mockResolvedValue({
      type: "SUCCESS_RESULT",
    });
    const editApi: DataSource = {
      addRow: vi.fn().mockResolvedValue({
        data: { key: "row-001" },
        type: "SUCCESS_RESULT",
      }),
      createSessionDataSource: vi.fn(
        async () => editApi as unknown as DataSource,
      ),
      endEditSession: vi.fn(),
      undoRowChange,
    } as unknown as DataSource;
    const insertedRowSession = new EditSession({ dataSource: editApi });
    await insertedRowSession.begin();
    await insertedRowSession.addRow({ id: "row-001" });

    await insertedRowSession.undoRowChange("row-001", "addRow");

    expect(undoRowChange).toHaveBeenCalledWith("row-001");
    expect(insertedRowSession.addCount).toBe(0);
  });

  it("deselects the row when an added row is undone", async () => {
    const undoRowChange = vi.fn().mockResolvedValue({
      type: "SUCCESS_RESULT",
    });
    const select = vi.fn();
    const editApi: DataSource = {
      addRow: vi.fn().mockResolvedValue({
        data: { key: "row-001" },
        type: "SUCCESS_RESULT",
      }),
      createSessionDataSource: vi.fn(
        async () => editApi as unknown as DataSource,
      ),
      endEditSession: vi.fn(),
      select,
      undoRowChange,
    } as unknown as DataSource;
    const insertedRowSession = new EditSession({ dataSource: editApi });
    await insertedRowSession.begin();
    await insertedRowSession.addRow({ id: "row-001" });

    await insertedRowSession.undoRowChange("row-001", "addRow");

    expect(undoRowChange).toHaveBeenCalledWith("row-001");
    expect(select).toHaveBeenCalledWith({
      preserveExistingSelection: true,
      rowKey: "row-001",
      type: "DESELECT_ROW",
    });
    expect(insertedRowSession.addCount).toBe(0);
  });

  it("skips deselecting the row when an added row is undone and selectedRowsCount is 0", async () => {
    const undoRowChange = vi.fn().mockResolvedValue({
      type: "SUCCESS_RESULT",
    });
    const select = vi.fn();
    const editApi: DataSource = {
      addRow: vi.fn().mockResolvedValue({
        data: { key: "row-001" },
        type: "SUCCESS_RESULT",
      }),
      createSessionDataSource: vi.fn(
        async () => editApi as unknown as DataSource,
      ),
      endEditSession: vi.fn(),
      select,
      selectedRowsCount: 0,
      undoRowChange,
    } as unknown as DataSource;
    const insertedRowSession = new EditSession({ dataSource: editApi });
    await insertedRowSession.begin();
    await insertedRowSession.addRow({ id: "row-001" });

    await insertedRowSession.undoRowChange("row-001", "addRow");

    expect(undoRowChange).toHaveBeenCalledWith("row-001");
    expect(select).not.toHaveBeenCalled();
    expect(insertedRowSession.addCount).toBe(0);
  });

  it("tracks the action of each changed row, without vuuAction", async () => {
    const editApi: DataSource = {
      addRow: vi.fn().mockResolvedValue({
        data: { key: "row-003" },
        type: "SUCCESS_RESULT",
      }),
      createSessionDataSource: vi.fn(
        async () => editApi as unknown as DataSource,
      ),
      deleteSelectedRows: vi.fn().mockResolvedValue({
        data: { deletedKeys: ["row-002"] },
        type: "SUCCESS_RESULT",
      }),
      editCell: vi.fn().mockResolvedValue({ type: "SUCCESS_RESULT" }),
      endEditSession: vi.fn(),
      select: vi.fn(),
      selectedRowsCount: 1,
      undoRowChange: vi.fn().mockResolvedValue({
        data: undefined,
        type: "SUCCESS_RESULT",
      }),
    } as unknown as DataSource;

    const session = new EditSession({ dataSource: editApi });
    const rowActionChanged = vi.fn();
    session.on("rowActionChanged", rowActionChanged);
    await session.begin();

    await session.commit("row-001", "price", 100, 150, true);
    await session.deleteSelectedRows();
    await session.addRow({ id: "row-003" });
    expect(session.getRowAction("row-001")).toBe("editCell");
    expect(session.getRowAction("row-002")).toBe("deleteRow");
    expect(session.getRowAction("row-003")).toBe("addRow");
    expect(session.getRowAction("row-004")).toBeUndefined();
    expect(rowActionChanged.mock.calls).toEqual([["row-002"], ["row-003"]]);

    await session.undoRowChange("row-002", "deleteRow");
    expect(session.getRowAction("row-002")).toBeUndefined();
    expect(session.deleteCount).toBe(0);
    expect(rowActionChanged).toHaveBeenLastCalledWith("row-002");

    await session.undoRowChange("row-001", "editCell");
    expect(session.getRowAction("row-001")).toBeUndefined();
  });

  it("decrements addCount when an added row is deleted and then undone", async () => {
    const undoRowChange = vi.fn().mockResolvedValue({
      data: undefined,
      type: "SUCCESS_RESULT",
    });
    const select = vi.fn();
    const editApi: DataSource = {
      addRow: vi.fn().mockResolvedValue({
        data: { key: "row-001" },
        type: "SUCCESS_RESULT",
      }),
      createSessionDataSource: vi.fn(
        async () => editApi as unknown as DataSource,
      ),
      deleteSelectedRows: vi.fn().mockResolvedValue({
        type: "SUCCESS_RESULT",
      }),
      endEditSession: vi.fn(),
      select,
      selectedRowsCount: 1,
      tableSchema: { key: "id", columns: [] },
      undoRowChange,
    } as unknown as DataSource;

    const session = new EditSession({ dataSource: editApi });
    await session.begin();
    await session.addRow({ id: "row-001" });
    expect(session.addCount).toBe(1);

    await session.deleteSelectedRows();
    expect(session.deleteCount).toBe(1);
    expect(select).toHaveBeenCalledWith({ type: "DESELECT_ALL" });

    // Undoing with action "deleteRow" decrements both deleteCount and addCount
    await session.undoRowChange("row-001", "deleteRow");

    expect(session.deleteCount).toBe(0);
    expect(session.addCount).toBe(0);
    expect(session.editState).toBe("clean");
  });

  it("decrements addCount when a server-generated key returned in addRow response map is deleted and then undone", async () => {
    const undoRowChange = vi.fn().mockResolvedValue({
      data: undefined,
      type: "SUCCESS_RESULT",
    });
    const editApi: DataSource = {
      addRow: vi.fn().mockResolvedValue({
        data: { key: "server-gen-002" },
        type: "SUCCESS_RESULT",
      }),
      createSessionDataSource: vi.fn(
        async () => editApi as unknown as DataSource,
      ),
      deleteSelectedRows: vi.fn().mockResolvedValue({
        type: "SUCCESS_RESULT",
      }),
      endEditSession: vi.fn(),
      selectedRowsCount: 1,
      undoRowChange,
    } as unknown as DataSource;

    const session = new EditSession({ dataSource: editApi });
    await session.begin();
    // Server returns key in response data map
    await session.addRow({});
    expect(session.addCount).toBe(1);

    await session.deleteSelectedRows();
    expect(session.deleteCount).toBe(1);

    await session.undoRowChange("server-gen-002", "deleteRow");
    expect(session.deleteCount).toBe(0);
    expect(session.addCount).toBe(0);
    expect(session.editState).toBe("clean");
  });

  it("tracks server-generated key from response map (e.g. Map('key' -> 'ABC1')) across undo lifecycle", async () => {
    const undoRowChange = vi.fn().mockResolvedValue({
      data: undefined,
      type: "SUCCESS_RESULT",
    });
    const editApi: DataSource = {
      addRow: vi.fn().mockResolvedValue({
        data: { key: "ABC1" },
        type: "SUCCESS_RESULT",
      }),
      createSessionDataSource: vi.fn(
        async () => editApi as unknown as DataSource,
      ),
      deleteSelectedRows: vi.fn().mockResolvedValue({
        type: "SUCCESS_RESULT",
      }),
      endEditSession: vi.fn(),
      selectedRowsCount: 1,
      undoRowChange,
    } as unknown as DataSource;

    const session = new EditSession({ dataSource: editApi });
    await session.begin();
    await session.addRow({});
    expect(session.addCount).toBe(1);

    await session.deleteSelectedRows();
    expect(session.deleteCount).toBe(1);

    await session.undoRowChange("ABC1", "deleteRow");
    expect(session.deleteCount).toBe(0);
    expect(session.addCount).toBe(0);
    expect(session.editState).toBe("clean");
  });

  it("does not delete or increment count when selectedRowsCount is 0", async () => {
    const deleteSelectedRows = vi.fn();
    const editApi: DataSource = {
      createSessionDataSource: vi.fn(
        async () => editApi as unknown as DataSource,
      ),
      deleteSelectedRows,
      endEditSession: vi.fn(),
      selectedRowsCount: 0,
    } as unknown as DataSource;

    const session = new EditSession({ dataSource: editApi });
    await session.begin();
    await session.deleteSelectedRows();

    expect(deleteSelectedRows).not.toHaveBeenCalled();
    expect(session.deleteCount).toBe(0);
  });

  it("decrements addCount and leaves deleteCount at 0 when an added row is deleted via deleteSelectedRows with deletedKeys", async () => {
    const editApi: DataSource = {
      addRow: vi.fn().mockResolvedValue({
        data: { key: "new-row-1" },
        type: "SUCCESS_RESULT",
      }),
      createSessionDataSource: vi.fn(
        async () => editApi as unknown as DataSource,
      ),
      deleteSelectedRows: vi.fn().mockResolvedValue({
        data: { deletedKeys: ["new-row-1"] },
        type: "SUCCESS_RESULT",
      }),
      endEditSession: vi.fn(),
      select: vi.fn(),
      selectedRowsCount: 1,
    } as unknown as DataSource;

    const session = new EditSession({ dataSource: editApi });
    await session.begin();
    await session.addRow({});
    expect(session.addCount).toBe(1);
    expect(session.deleteCount).toBe(0);
    expect(session.editState).toBe("dirty");

    // Deleting the newly added row via deleteSelectedRows
    await session.deleteSelectedRows();

    // Since the row was newly added, deleting it cancels out the addition
    expect(session.addCount).toBe(0);
    expect(session.deleteCount).toBe(0);
    expect(session.editState).toBe("clean");
  });

  it("partitions deletedKeys between added rows and existing source rows in deleteSelectedRows", async () => {
    const editApi: DataSource = {
      addRow: vi.fn().mockResolvedValue({
        data: { key: "new-row-1" },
        type: "SUCCESS_RESULT",
      }),
      createSessionDataSource: vi.fn(
        async () => editApi as unknown as DataSource,
      ),
      deleteSelectedRows: vi.fn().mockResolvedValue({
        data: { deletedKeys: ["new-row-1", "source-row-2", "source-row-3"] },
        type: "SUCCESS_RESULT",
      }),
      endEditSession: vi.fn(),
      select: vi.fn(),
      selectedRowsCount: 3,
    } as unknown as DataSource;

    const session = new EditSession({ dataSource: editApi });
    await session.begin();
    await session.addRow({});
    expect(session.addCount).toBe(1);

    // Deleting 3 rows: 1 newly added row, 2 existing source rows
    await session.deleteSelectedRows();

    expect(session.addCount).toBe(0);
    expect(session.deleteCount).toBe(2);
    expect(session.editState).toBe("dirty");
  });

  it("discards cell edits on an added row when it is deleted via deleteSelectedRows", async () => {
    const editApi: DataSource = {
      addRow: vi.fn().mockResolvedValue({
        data: { key: "new-row-1" },
        type: "SUCCESS_RESULT",
      }),
      createSessionDataSource: vi.fn(
        async () => editApi as unknown as DataSource,
      ),
      deleteSelectedRows: vi.fn().mockResolvedValue({
        data: { deletedKeys: ["new-row-1"] },
        type: "SUCCESS_RESULT",
      }),
      editCell: vi.fn().mockResolvedValue({
        data: undefined,
        type: "SUCCESS_RESULT",
      }),
      endEditSession: vi.fn(),
      select: vi.fn(),
      selectedRowsCount: 1,
    } as unknown as DataSource;

    const session = new EditSession({ dataSource: editApi });
    const cellEditChanged = vi.fn();
    session.on("cellEditChanged", cellEditChanged);
    await session.begin();

    await session.addRow({});
    await session.commit("new-row-1", "name", "Alice", "Alicia", true);
    await session.commit("new-row-1", "qty", 10, "bad", false);
    expect(session.addCount).toBe(1);
    expect(session.editCount).toBe(1);
    expect(session.invalidCount).toBe(1);
    expect(session.editState).toBe("invalid");
    cellEditChanged.mockClear();

    await session.deleteSelectedRows();

    expect(session.addCount).toBe(0);
    expect(session.editCount).toBe(0);
    expect(session.invalidCount).toBe(0);
    expect(session.deleteCount).toBe(0);
    expect(session.hasRowChanges("new-row-1")).toBe(false);
    expect(session.isCellEdited("new-row-1", "name")).toBe(false);
    expect(cellEditChanged).toHaveBeenCalledWith("new-row-1", "name");
    expect(session.editState).toBe("clean");
  });

  it("clears cell markers after undoing row changes", async () => {
    const undoRowChange = vi.fn().mockResolvedValue({
      data: undefined,
      type: "SUCCESS_RESULT",
    });
    const editApi: DataSource = {
      createSessionDataSource: vi.fn(
        async () => editApi as unknown as DataSource,
      ),
      editCell: vi.fn().mockResolvedValue({
        data: undefined,
        type: "SUCCESS_RESULT",
      }),
      endEditSession: vi.fn(),
      undoRowChange,
    } as unknown as DataSource;
    const rowEditSession = new EditSession({ dataSource: editApi });
    const cellEditChanged = vi.fn();
    rowEditSession.on("cellEditChanged", cellEditChanged);
    await rowEditSession.begin();
    await rowEditSession.commit("row-001", "name", "Alice", "Alicia", true);
    cellEditChanged.mockClear();

    await rowEditSession.undoRowChange("row-001", "editCell");

    expect(rowEditSession.isCellEdited("row-001", "name")).toBe(false);
    expect(cellEditChanged).toHaveBeenCalledWith("row-001", "name");
  });

  it("clones rowDefaults in constructor to prevent external mutation", async () => {
    const rowDefaults = { unknownCol: "value" };
    const sessionDataSource = {
      tableSchema: {
        columns: [{ name: "validCol" }],
        key: "id",
      },
    } as unknown as DataSource;
    const mockDataSource = {
      createSessionDataSource: vi.fn(async () => sessionDataSource),
    } as unknown as DataSource;
    const session = new EditSession({
      dataSource: mockDataSource,
      rowDefaults,
    });
    await session.begin();
    expect(rowDefaults).toEqual({ unknownCol: "value" });
  });

  it("prunes row key from tracked edits and hasRowChanges is false when cell edits are reverted", async () => {
    await editSession.begin();
    await editSession.commit("key-01", "col-1", 100, 150, true);
    expect(editSession.hasRowChanges("key-01")).toBe(true);

    await editSession.commit("key-01", "col-1", 150, 100, true);
    expect(editSession.hasRowChanges("key-01")).toBe(false);
    await editSession.end();
  });

  it("handles commit resolution gracefully when edit session ends", async () => {
    let resolveEditCell: (value: unknown) => void = () => {};
    const editCellPromise = new Promise((resolve) => {
      resolveEditCell = resolve;
    });
    const editApi = {
      createSessionDataSource: vi.fn(
        async () => editApi as unknown as DataSource,
      ),
      editCell: vi.fn(() => editCellPromise),
      endEditSession: vi.fn(),
    } as unknown as DataSource;
    const session = new EditSession({ dataSource: editApi });
    await session.begin();

    const commitPromise = session.commit("row-001", "name", "A", "B", true);

    await session.end();

    resolveEditCell({ type: "SUCCESS_RESULT" });

    await expect(commitPromise).resolves.toEqual({
      data: undefined,
      type: "SUCCESS_RESULT",
    });
  });

  it("batches editState events when setting delete Count", async () => {
    const editApi = {
      createSessionDataSource: vi.fn(
        async () => editApi as unknown as DataSource,
      ),
      deleteSelectedRows: vi.fn().mockResolvedValue({
        type: "SUCCESS_RESULT",
      }),
      endEditSession: vi.fn(),
      selectedRowsCount: 2,
    } as unknown as DataSource;
    const session = new EditSession({ dataSource: editApi });
    await session.begin();

    const editStateListener = vi.fn();
    session.on("editState", editStateListener);

    await session.deleteSelectedRows();

    expect(session.deleteCount).toBe(2);
    expect(editStateListener).toHaveBeenCalledTimes(1);
    expect(editStateListener).toHaveBeenCalledWith("dirty");
  });

  it("produces a single unified editState event in undoRowChange", async () => {
    const undoRowChange = vi.fn().mockResolvedValue({
      type: "SUCCESS_RESULT",
    });
    const editApi = {
      createSessionDataSource: vi.fn(
        async () => editApi as unknown as DataSource,
      ),
      addRow: vi.fn().mockResolvedValue({
        data: { key: "row-1" },
        type: "SUCCESS_RESULT",
      }),
      editCell: vi.fn().mockResolvedValue({
        data: undefined,
        type: "SUCCESS_RESULT",
      }),
      endEditSession: vi.fn(),
      undoRowChange,
    } as unknown as DataSource;
    const session = new EditSession({ dataSource: editApi });
    await session.begin();

    await session.addRow({ id: "row-1" });
    await session.commit("row-1", "name", "Alice", "Alicia", true);

    const editStateListener = vi.fn();
    session.on("editState", editStateListener);

    await session.undoRowChange("row-1", "editCell");

    expect(editStateListener).toHaveBeenCalledTimes(1);
    expect(editStateListener).toHaveBeenCalledWith("clean");
  });

  describe("cancel", () => {
    it("does not record an edit or send anything when no edit was committed", async () => {
      const cellEditListener = vi.fn();
      const editStateListener = vi.fn();
      await editSession.begin();
      editSession.on("cellEditChanged", cellEditListener);
      editSession.on("editState", editStateListener);

      const response = await editSession.cancel("key-01", "col-1", 100);

      expect(response.type).toEqual("SUCCESS_RESULT");
      expect(edit).not.toHaveBeenCalled();
      expect(editSession.isCellEdited("key-01", "col-1")).toEqual(false);
      expect(editSession.hasRowChanges("key-01")).toEqual(false);
      expect(editSession.editState).toEqual("clean");
      expect(cellEditListener).not.toHaveBeenCalled();
      expect(editStateListener).not.toHaveBeenCalled();
    });

    it("discards an invalid edit, without sending anything to server", async () => {
      await editSession.begin();
      await editSession.commit("key-01", "col-1", 100, "abc", false);
      expect(editSession.invalidCount).toEqual(1);
      expect(editSession.editState).toEqual("invalid");

      await editSession.cancel("key-01", "col-1", 100);

      expect(edit).not.toHaveBeenCalled();
      expect(editSession.invalidCount).toEqual(0);
      expect(editSession.editCount).toEqual(0);
      expect(editSession.hasRowChanges("key-01")).toEqual(false);
      expect(editSession.editState).toEqual("clean");
    });

    it("restores a previously committed valid edit when an invalid edit is cancelled", async () => {
      await editSession.begin();
      await editSession.commit("key-01", "col-1", 100, 150, true);
      await editSession.commit("key-01", "col-1", 150, "abc", false);
      expect(editSession.invalidCount).toEqual(1);
      expect(editSession.editCount).toEqual(0);
      vi.mocked(edit).mockClear();

      await editSession.cancel("key-01", "col-1", 150);

      expect(edit).not.toHaveBeenCalled();
      expect(editSession.invalidCount).toEqual(0);
      expect(editSession.editCount).toEqual(1);
      expect(editSession.isCellEdited("key-01", "col-1")).toEqual(true);
      expect(editSession.editState).toEqual("dirty");

      // reverting the committed edit still returns the cell to its original state
      await editSession.commit("key-01", "col-1", 150, 100, true);
      expect(editSession.isCellEdited("key-01", "col-1")).toEqual(false);
      expect(editSession.editState).toEqual("clean");
    });

    it("leaves a committed valid edit unchanged", async () => {
      await editSession.begin();
      await editSession.commit("key-01", "col-1", 100, 150, true);
      vi.mocked(edit).mockClear();

      await editSession.cancel("key-01", "col-1", 150);

      expect(edit).not.toHaveBeenCalled();
      expect(editSession.editCount).toEqual(1);
      expect(editSession.isCellEdited("key-01", "col-1")).toEqual(true);
    });

    it("is a no-op outside an edit session", async () => {
      await expect(
        editSession.cancel("key-01", "col-1", 100),
      ).resolves.toEqual({ data: undefined, type: "SUCCESS_RESULT" });
      expect(edit).not.toHaveBeenCalled();
    });
  });
});
