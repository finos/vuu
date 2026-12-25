import type {
  VuuFilter,
  VuuGroupBy,
  VuuSort,
} from "@vuu-ui/vuu-protocol-types";
import type { ConnectionStatus } from "../WebSocketConnection";

/**
 * What the inspector script in the worker and an inspector client say to each
 * other. Increment the version when a change would break an existing client.
 */
export const INSPECTOR_VERSION = 1;

/**
 * off: nothing is captured.
 * metrics: every message is described, and all but TABLE_ROW messages have
 * their text.
 * full: TABLE_ROW messages have their text too. Lasts for a limited time,
 * then goes back to metrics.
 */
export type CaptureLevel = "off" | "metrics" | "full";

export type CaptureState = {
  level: CaptureLevel;
  /** When full capture ends, epoch ms. */
  until?: number;
  /**
   * Tables full capture is limited to, with viewports. A TABLE_ROW's rows
   * are kept when its viewport is named in either; all are kept when both
   * are undefined.
   */
  tables?: string[];
  /** Server viewport ids full capture is limited to. */
  viewports?: string[];
};

/** A viewport a message names. For TABLE_ROW, with what it says about it. */
export type MessageViewport = {
  /** The server viewport id. */
  id: string;
  /** Data rows in the message. */
  rows?: number;
  /** Rows in the whole viewport. */
  rowCount?: number;
};

export type InspectedMessage = {
  /** Counts up by one for each message, so a gap means messages were missed. */
  id: number;
  direction: "in" | "out";
  requestId?: string;
  /** Length of the text, in characters. */
  size: number;
  /** The text of the message. An auth token or password is redacted. */
  text?: string;
  /** True when the text was left out because the inspector had fallen behind. */
  textDropped?: true;
  /** Epoch ms, with a fraction. */
  time: number;
  type: string;
  viewports?: MessageViewport[];
};

/** The latest configuration the server confirmed for a viewport. */
export type InspectedViewport = {
  clientViewportId: string;
  columns: string[];
  enabled: boolean;
  filterSpec: VuuFilter;
  groupBy: VuuGroupBy;
  id: string;
  range: { from: number; to: number };
  sort: VuuSort;
  table: string;
};

export type InspectedConnection = {
  status: ConnectionStatus;
  time: number;
  url: string;
};

export type MessageToInspector =
  /** The first message on a port. */
  | {
      type: "hello";
      capture: CaptureState;
      connection?: InspectedConnection;
      version: number;
      /** The viewports open now, whose create messages came before. */
      viewports: InspectedViewport[];
    }
  | { type: "capture"; capture: CaptureState }
  | { type: "connection"; connection: InspectedConnection }
  /** The inspector must answer each batch with "received". */
  | {
      type: "messages";
      batch: number;
      /** Time the inspector has used in the worker since the last batch, ms. */
      cost: number;
      messages: InspectedMessage[];
    };

export type MessageFromInspector =
  | {
      type: "capture";
      /** How long full capture lasts, ms. */
      duration?: number;
      level: CaptureLevel;
      /** Table names, as the server gives them in CREATE_VP_SUCCESS. */
      tables?: string[];
      viewports?: string[];
    }
  | { type: "received"; batch: number };
