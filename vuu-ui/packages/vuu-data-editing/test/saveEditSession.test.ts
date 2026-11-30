import { afterEach, describe, expect, it, vi } from "vitest";
import type { EditSession } from "../src/EditSession";
import { runExclusive, saveEditSession } from "../src/saveEditSession";

const createSession = (props: Partial<EditSession> = {}) =>
  ({
    canSave: true,
    editState: "dirty",
    sessionDataSource: {},
    ...props,
  }) as EditSession & { canSave: boolean; sessionDataSource: unknown };

const deferred = () => {
  let resolve: (confirmed: boolean) => void = () => undefined;
  const promise = new Promise<boolean>((res) => {
    resolve = res;
  });
  return { promise, resolve };
};

describe("saveEditSession", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("saves at once when there is no confirmation", () => {
    const onSave = vi.fn();
    void saveEditSession({ editSession: createSession(), onSave });
    expect(onSave).toHaveBeenCalledExactlyOnceWith(false);
  });

  it.each([
    ["dirty", false],
    ["stale", true],
  ] as const)(
    "a %s session is confirmed, then saved, with force %s",
    async (editState, force) => {
      const editSession = createSession({ editState });
      const confirmSave = vi.fn(async () => true);
      const onSave = vi.fn();
      await saveEditSession({ confirmSave, editSession, onSave });
      expect(confirmSave).toHaveBeenCalledExactlyOnceWith({
        editSession,
        force,
      });
      expect(onSave).toHaveBeenCalledExactlyOnceWith(force);
    },
  );

  it("does not save when declined, and asks again next time", async () => {
    const editSession = createSession();
    const confirmSave = vi.fn(() => false);
    const onSave = vi.fn();
    await saveEditSession({ confirmSave, editSession, onSave });
    await saveEditSession({ confirmSave, editSession, onSave });
    expect(confirmSave).toHaveBeenCalledTimes(2);
    expect(onSave).not.toHaveBeenCalled();
  });

  it.each([
    ["rejects", () => Promise.reject(Error("no"))],
    [
      "throws",
      () => {
        throw Error("no");
      },
    ],
  ])(
    "reports a confirmation that %s, without saving",
    async (_, confirmSave) => {
      const editSession = createSession();
      const onError = vi.fn();
      const onSave = vi.fn();
      const props = { confirmSave, editSession, onError, onSave };
      await expect(saveEditSession(props)).resolves.toBeUndefined();
      expect(onError).toHaveBeenCalledExactlyOnceWith(Error("no"), "save");
      expect(onSave).not.toHaveBeenCalled();

      await saveEditSession({ ...props, confirmSave: () => true });
      expect(onSave).toHaveBeenCalledOnce();
    },
  );

  it("logs a failed confirmation when there is no onError", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    await saveEditSession({
      confirmSave: () => Promise.reject(Error("no")),
      editSession: createSession(),
      onSave: vi.fn(),
    });
    expect(consoleError).toHaveBeenCalledOnce();
  });

  it("ignores Save and Cancel while a confirmation is pending", async () => {
    const editSession = createSession();
    const { promise, resolve } = deferred();
    const confirmSave = vi.fn(() => promise);
    const confirmCancel = vi.fn(() => true);
    const onSave = vi.fn();
    const saved = saveEditSession({ confirmSave, editSession, onSave });
    await saveEditSession({ confirmSave, editSession, onSave });
    expect(await runExclusive(editSession, confirmCancel)).toBeUndefined();

    resolve(true);
    await saved;
    expect(confirmSave).toHaveBeenCalledOnce();
    expect(confirmCancel).not.toHaveBeenCalled();
    expect(onSave).toHaveBeenCalledOnce();
  });

  it("ignores Save while a Cancel confirmation is pending", async () => {
    const editSession = createSession();
    const { promise, resolve } = deferred();
    const onSave = vi.fn();
    const cancelled = runExclusive(editSession, () => promise);
    await saveEditSession({ editSession, onSave });
    expect(onSave).not.toHaveBeenCalled();
    resolve(false);
    expect(await cancelled).toBe(false);
  });

  it("does nothing when there is nothing to save", async () => {
    const confirmSave = vi.fn(() => true);
    const onSave = vi.fn();
    const editSession = createSession({ canSave: false });
    await saveEditSession({ confirmSave, editSession, onSave });
    await saveEditSession({ confirmSave, editSession: undefined, onSave });
    expect(confirmSave).not.toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("does not save if the session can no longer be saved once confirmed", async () => {
    const editSession = createSession();
    const onSave = vi.fn();
    await saveEditSession({
      confirmSave: () => {
        Object.assign(editSession, { canSave: false });
        return true;
      },
      editSession,
      onSave,
    });
    expect(onSave).not.toHaveBeenCalled();
  });

  it("a late answer does not save, or block, the next session", async () => {
    const editSession = createSession();
    const { promise, resolve } = deferred();
    const onSave = vi.fn();
    const first = saveEditSession({
      confirmSave: () => promise,
      editSession,
      onSave,
    });
    Object.assign(editSession, { sessionDataSource: {} });
    const onSaveNext = vi.fn();
    await saveEditSession({ editSession, onSave: onSaveNext });
    expect(onSaveNext).toHaveBeenCalledOnce();

    resolve(true);
    await first;
    expect(onSave).not.toHaveBeenCalled();
  });
});
