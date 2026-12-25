import type {
  ConnectOptions,
  VuuUIMessageIn,
  VuuUIMessageOut,
  WithRequestId,
} from "@vuu-ui/vuu-data-types";
import { DeferredPromise, getLoggingConfigForWorker } from "@vuu-ui/vuu-utils";
import type {
  SelectRequest,
  VuuLoginSuccessResponse,
  VuuCreateVisualLink,
  VuuRemoveVisualLink,
  VuuRpcMenuRequest,
  VuuRpcServiceRequest,
} from "@vuu-ui/vuu-protocol-types";
// Note: inlined-worker is a generated file, it must be built
import { inspectorSourceCode, workerSourceCode } from "./inlined-worker";
import { getEnabledInspector, offerWorkerToInspector } from "./inspector-hook";

type WorkerScript = { inspected: boolean; url: string };
let workerScript: WorkerScript | undefined;

/**
 * Made when the first worker starts, so that an inspector enabled by
 * importing "@vuu-ui/vuu-data-remote/inspector" is included.
 */
const getWorkerScript = (): WorkerScript => {
  if (workerScript === undefined) {
    // Written so that a bundler drops the inspector from a production build.
    const inspector =
      process.env.NODE_ENV !== "production"
        ? inspectorSourceCode
        : (getEnabledInspector() ?? "");
    const blob = new Blob(
      [getLoggingConfigForWorker(), inspector, workerSourceCode],
      { type: "text/javascript" },
    );
    workerScript = {
      inspected: inspector !== "",
      url: URL.createObjectURL(blob),
    };
  }
  return workerScript;
};

export class DedicatedWorker {
  #deferredConnection?: DeferredPromise<
    | {
        loginResponse: VuuLoginSuccessResponse & { sessionId: string };
        status: "connected" | "reconnected";
      }
    | { status: "rejected" }
  >;
  #stopInspection?: () => void;
  #worker: Promise<Worker>;

  constructor(onMessage: (msg: VuuUIMessageIn) => void) {
    const deferredWorker = new DeferredPromise<Worker>();
    this.#worker = deferredWorker.promise;
    const { inspected, url } = getWorkerScript();
    const worker = new Worker(url);
    if (inspected) {
      this.#stopInspection = offerWorkerToInspector(worker);
    }
    const timer: number | null = window.setTimeout(() => {
      console.warn("timed out waiting for worker to load");
    }, 1000);
    worker.onmessage = (msg: MessageEvent<VuuUIMessageIn>) => {
      const { data: message } = msg;
      if (message.type === "ready") {
        window.clearTimeout(timer);
        deferredWorker.resolve(worker);
      } else if (message.type === "connected") {
        // how do we detect reconnected
        this.#deferredConnection?.resolve({
          loginResponse: message.loginResponse,
          status: "connected",
        });
      } else if (message.type === "connection-failed") {
        this.#deferredConnection?.reject(Error(message.reason));
      } else {
        onMessage(message);
      }
    };
  }

  async connect(options: ConnectOptions) {
    this.#deferredConnection = new DeferredPromise<
      | {
          loginResponse: VuuLoginSuccessResponse & { sessionId: string };
          status: "connected" | "reconnected";
        }
      | { status: "rejected" }
    >();
    this.send({
      ...options,
      type: "connect",
    });
    return this.#deferredConnection.promise;
  }

  async send(
    message:
      | VuuUIMessageOut
      | WithRequestId<
          | VuuCreateVisualLink
          | VuuRemoveVisualLink
          | VuuRpcServiceRequest
          | VuuRpcMenuRequest
          | SelectRequest
        >,
  ) {
    (await this.#worker).postMessage(message);
  }

  async terminate() {
    this.#stopInspection?.();
    (await this.#worker).terminate();
  }
}
