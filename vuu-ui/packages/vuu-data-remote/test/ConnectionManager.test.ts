import type { ServerAPI } from "@vuu-ui/vuu-data-types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type MockWorker = {
  onMessage: (message: unknown) => void;
  connect: ReturnType<typeof vi.fn>;
  send: ReturnType<typeof vi.fn>;
  terminate: ReturnType<typeof vi.fn>;
};

const mocks = vi.hoisted(() => ({
  workers: [] as MockWorker[],
  rejectNextConnect: false,
}));

vi.mock("../src/DedicatedWorker", () => ({
  DedicatedWorker: class {
    onMessage: (message: unknown) => void;
    constructor(onMessage: (message: unknown) => void) {
      this.onMessage = onMessage;
      mocks.workers.push(this as unknown as MockWorker);
    }
    connect = vi.fn(async () => {
      if (mocks.rejectNextConnect) {
        mocks.rejectNextConnect = false;
        throw Error("Unable to connect");
      }
      return {
        loginResponse: {
          sessionId: "session-1",
          type: "LOGIN_SUCCESS",
          vuuServerId: "server-1",
        },
        status: "connected",
      };
    });
    send = vi.fn();
    terminate = vi.fn();
  },
}));

import ConnectionManager, {
  DEFAULT_CONNECTION_ID,
} from "../src/ConnectionManager";

const connectOptions = {
  token: "token",
  url: "wss://localhost/websocket",
};

const subscribeMessage = (viewport: string) =>
  ({
    viewport,
    table: { module: "SIMUL", table: "instruments" },
  }) as unknown as Parameters<ServerAPI["subscribe"]>[0];

const viewportUpdate = (clientViewportId: string) => ({
  clientViewportId,
  rows: [],
  type: "viewport-update",
});

let connectionCount = 0;
const nextConnectionId = () => `test-${++connectionCount}`;
const lastWorker = () => mocks.workers[mocks.workers.length - 1];

describe("ConnectionManager", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("viewport messages", () => {
    let serverAPI: ServerAPI;
    let postMessage: (message: unknown) => void;

    beforeEach(async () => {
      const id = nextConnectionId();
      await ConnectionManager.connectTo(id, connectOptions);
      serverAPI = await ConnectionManager.serverAPIFor(id);
      postMessage = lastWorker().onMessage;
    });

    it("routes viewport messages to the subscribed viewport", () => {
      const callback = vi.fn();
      serverAPI.subscribe(subscribeMessage("vp-1"), callback);
      postMessage(viewportUpdate("vp-1"));
      expect(callback).toHaveBeenCalledWith(viewportUpdate("vp-1"));
    });

    it("drops messages in flight for a viewport that has been closed", () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const callback = vi.fn();
      serverAPI.subscribe(subscribeMessage("vp-2"), callback);
      serverAPI.unsubscribe("vp-2");
      serverAPI.destroy("vp-2");
      postMessage(viewportUpdate("vp-2"));
      expect(callback).not.toHaveBeenCalled();
      expect(error).not.toHaveBeenCalled();
    });

    it("logs an error for messages for an unknown viewport", () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      postMessage(viewportUpdate("vp-unknown"));
      expect(error).toHaveBeenCalledWith(
        "[ConnectionManager] %s message received, viewport not found",
        "viewport-update",
      );
    });

    it("delivers messages again when a closed viewport id is resubscribed", () => {
      const callback = vi.fn();
      serverAPI.subscribe(subscribeMessage("vp-3"), vi.fn());
      serverAPI.unsubscribe("vp-3");
      serverAPI.destroy("vp-3");
      serverAPI.subscribe(subscribeMessage("vp-3"), callback);
      postMessage(viewportUpdate("vp-3"));
      expect(callback).toHaveBeenCalledTimes(1);
    });
  });

  describe("multiple connections", () => {
    it("gives each connection its own worker", async () => {
      const workerCount = mocks.workers.length;
      await ConnectionManager.connectTo(nextConnectionId(), connectOptions);
      await ConnectionManager.connectTo(nextConnectionId(), connectOptions);
      expect(mocks.workers.length).toBe(workerCount + 2);
    });

    it("routes a viewport's messages only to the connection it subscribed through", async () => {
      const idA = nextConnectionId();
      const idB = nextConnectionId();
      await ConnectionManager.connectTo(idA, connectOptions);
      const workerA = lastWorker();
      await ConnectionManager.connectTo(idB, connectOptions);
      const workerB = lastWorker();
      const serverA = await ConnectionManager.serverAPIFor(idA);
      const serverB = await ConnectionManager.serverAPIFor(idB);

      const callbackA = vi.fn();
      const callbackB = vi.fn();
      serverA.subscribe(subscribeMessage("shared-vp"), callbackA);
      serverB.subscribe(subscribeMessage("shared-vp"), callbackB);

      expect(workerA.send).toHaveBeenCalledWith(
        expect.objectContaining({ type: "subscribe", viewport: "shared-vp" }),
      );
      workerB.onMessage(viewportUpdate("shared-vp"));
      expect(callbackB).toHaveBeenCalledTimes(1);
      expect(callbackA).not.toHaveBeenCalled();
    });

    it("reports connection status per connection", async () => {
      const idA = nextConnectionId();
      const idB = nextConnectionId();
      await ConnectionManager.connectTo(idA, connectOptions);
      const workerA = lastWorker();
      await ConnectionManager.connectTo(idB, connectOptions);

      const listenerA = vi.fn();
      const listenerB = vi.fn();
      ConnectionManager.onConnectionStatus(idA, listenerA);
      const removeB = ConnectionManager.onConnectionStatus(idB, listenerB);
      workerA.onMessage("connected");

      expect(listenerA).toHaveBeenCalledWith("connected");
      expect(listenerB).not.toHaveBeenCalled();
      expect(ConnectionManager.connectedFor(idA)).toBe(true);
      expect(ConnectionManager.connectedFor(idB)).toBe(false);
      removeB();
    });

    it("emits connection-status only for the default connection", async () => {
      const id = nextConnectionId();
      await ConnectionManager.connectTo(id, connectOptions);
      const worker = lastWorker();
      const statusHandler = vi.fn();
      ConnectionManager.on("connection-status", statusHandler);

      worker.onMessage("connected");
      expect(statusHandler).not.toHaveBeenCalled();
      ConnectionManager.removeListener("connection-status", statusHandler);
    });

    it("returns the login response from connectWithLoginResponseTo", async () => {
      const result = await ConnectionManager.connectWithLoginResponseTo(
        nextConnectionId(),
        connectOptions,
      );
      expect(result).toEqual({
        loginResponse: expect.objectContaining({ sessionId: "session-1" }),
        status: "connected",
      });
    });

    it("returns connection-failed from connectTo when the login is refused", async () => {
      mocks.rejectNextConnect = true;
      await expect(
        ConnectionManager.connectTo(nextConnectionId(), connectOptions),
      ).resolves.toBe("connection-failed");
    });

    it("terminates the worker and forgets the connection on destroyConnection", async () => {
      const id = nextConnectionId();
      await ConnectionManager.connectTo(id, connectOptions);
      const worker = lastWorker();
      await ConnectionManager.destroyConnection(id);
      expect(worker.send).toHaveBeenCalledWith({ type: "disconnect" });
      expect(worker.terminate).toHaveBeenCalled();
      expect(ConnectionManager.connectionStatusFor(id)).toBe("closed");
    });
  });

  describe("default connection", () => {
    it("is the connection used by connect and serverAPI", async () => {
      await expect(ConnectionManager.connect(connectOptions)).resolves.toBe(
        "connected",
      );
      const worker = lastWorker();
      const serverAPI = await ConnectionManager.serverAPI;
      expect(serverAPI).toBe(
        await ConnectionManager.serverAPIFor(DEFAULT_CONNECTION_ID),
      );

      const statusHandler = vi.fn();
      ConnectionManager.on("connection-status", statusHandler);
      worker.onMessage("connected");
      expect(statusHandler).toHaveBeenCalledWith("connected");
      expect(ConnectionManager.connected).toBe(true);
      ConnectionManager.removeListener("connection-status", statusHandler);
    });

    it("does not start a worker until a connection is used", () => {
      const workerCount = mocks.workers.length;
      expect(ConnectionManager.connectionStatusFor(nextConnectionId())).toBe(
        "closed",
      );
      expect(mocks.workers.length).toBe(workerCount);
    });
  });

  describe("connectionStatusSourceFor", () => {
    it("follows only its own connection, until the listener is removed", async () => {
      const id = nextConnectionId();
      const otherId = nextConnectionId();
      const source = ConnectionManager.connectionStatusSourceFor(id);
      expect(ConnectionManager.connectionStatusSourceFor(id)).toBe(source);
      expect(source.connected).toBe(false);

      await ConnectionManager.connectTo(id, connectOptions);
      const worker = lastWorker();
      await ConnectionManager.connectTo(otherId, connectOptions);
      const otherWorker = lastWorker();

      const listener = vi.fn();
      source.on("connection-status", listener);
      otherWorker.onMessage("disconnected");
      expect(listener).not.toHaveBeenCalled();
      worker.onMessage("disconnected");
      expect(listener.mock.calls).toEqual([["disconnected"]]);
      expect(source.connected).toBe(false);

      source.removeListener("connection-status", listener);
      worker.onMessage("reconnected");
      expect(listener).toHaveBeenCalledTimes(1);
      expect(source.connected).toBe(true);
    });
  });
});
