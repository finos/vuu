/**
 * The inspector script. DedicatedWorker runs it in the worker ahead of
 * worker.ts, in development builds and in builds that import
 * "@vuu-ui/vuu-data-remote/inspector".
 */
import type {
  ConnectionInspector,
  InspectorConnectWorker,
} from "../inspector-hook";
import { Inspector } from "./Inspector";

const inspector = new Inspector();

(globalThis as { vuuInspector?: ConnectionInspector }).vuuInspector = inspector;

self.addEventListener(
  "message",
  (evt: MessageEvent<InspectorConnectWorker | { type: string }>) => {
    if (evt.data.type === "vuu-inspector-connect-worker") {
      // this listener is first, so worker.ts does not see the message
      evt.stopImmediatePropagation();
      inspector.connect((evt.data as InspectorConnectWorker).port);
    }
  },
);
