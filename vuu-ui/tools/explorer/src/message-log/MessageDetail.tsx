import {
  Button,
  Tab,
  TabBar,
  Table,
  TabList,
  Tabs,
  TabTrigger,
  TBody,
  TD,
  Text,
  TH,
  THead,
  TR,
} from "@salt-ds/core";
import { useMemo, useState } from "react";
import { decodeRows } from "./model/decodeRows";
import { describeSort, type MessageBody } from "./model/describeMessage";
import { formatMs, formatNumber, formatSize, formatTime } from "./model/format";
import type { MessageStore, StoredMessage } from "./model/MessageStore";
import type { ViewportHistory } from "./model/ViewportHistory";

const MAX_ROWS = 50;

const describeValue = (name: string, value: unknown): string => {
  if (name === "sort") return describeSort(value as never);
  if (name === "filterSpec") {
    return (value as { filter?: string }).filter || "none";
  }
  if (name === "range") {
    const { from, to } = value as { from: number; to: number };
    return `${formatNumber(from)} to ${formatNumber(to)}`;
  }
  if (Array.isArray(value) && value.every((v) => typeof v !== "object")) {
    return value.length === 0 ? "none" : value.join(", ");
  }
  return typeof value === "object" ? JSON.stringify(value) : String(value);
};

const Rows = ({
  message,
  store,
  viewport,
}: {
  message: StoredMessage;
  store: MessageStore;
  viewport: ViewportHistory;
}) => {
  const { columns, rows } = useMemo(
    () => decodeRows(store, message, viewport),
    [message, store, viewport],
  );
  if (rows.length === 0) return null;
  return (
    <section className="vuuMessageLogDetail-rows">
      <div className="vuuMessageLogDetail-rowsTitle">
        <Text styleAs="label">
          <strong>Rows in this message</strong>
        </Text>
        <Text className="vuuMessageLogKey-changed" color="secondary">
          changed value
        </Text>
      </div>
      <div className="vuuMessageLogDetail-rowsTable">
        <Table>
          <THead>
            <TR>
              <TH textAlign="right">#</TH>
              {columns.map((column) => (
                <TH key={column}>{column}</TH>
              ))}
            </TR>
          </THead>
          <TBody>
            {rows.slice(0, MAX_ROWS).map(({ changed, row }) => (
              <TR key={row.rowKey}>
                <TD textAlign="right">{row.rowIndex}</TD>
                {row.data.map((value, i) => (
                  <TD
                    className={
                      changed.has(i) ? "vuuMessageLogCell-changed" : undefined
                    }
                    // biome-ignore lint/suspicious/noArrayIndexKey: values are identified by position
                    key={i}
                    textAlign={typeof value === "number" ? "right" : "left"}
                  >
                    {String(value)}
                  </TD>
                ))}
              </TR>
            ))}
          </TBody>
        </Table>
      </div>
      {rows.length > MAX_ROWS ? (
        <Text color="secondary">
          First {MAX_ROWS} of {rows.length} rows. Raw JSON has them all.
        </Text>
      ) : null}
    </section>
  );
};

export interface MessageDetailProps {
  /** The newest message after this one with row values, for a TABLE_ROW. */
  latestRows?: StoredMessage;
  message: StoredMessage;
  onShowMessage: (message: StoredMessage) => void;
  /** Turns on Row values for this message's table, when it can be. */
  onTurnOnRowValues?: () => void;
  /** When Row values was turned on for the table, if it is on. */
  rowValuesSince?: number;
  store: MessageStore;
}

/** What one message says, decoded, or as the JSON that was sent. */
export const MessageDetail = ({
  latestRows,
  message,
  onShowMessage,
  onTurnOnRowValues,
  rowValuesSince,
  store,
}: MessageDetailProps) => {
  const [view, setView] = useState("decoded");
  const {
    direction,
    error,
    replyMs,
    requestId,
    size,
    text,
    textDropped,
    time,
    type,
  } = message;

  const json = useMemo(() => {
    try {
      return text === undefined ? undefined : JSON.parse(text);
    } catch {
      return undefined;
    }
  }, [text]);
  const other = store.get(message.replyKey ?? message.requestKey ?? -1);
  const [viewport] = message.viewportHistories;

  const fields: [string, string][] = [
    ["Direction", direction === "in" ? "server to client" : "client to server"],
    ["Request", requestId && requestId !== "NA" ? requestId : "none"],
    ["Size", formatSize(size)],
  ];
  if (error) fields.push(["Error", error]);
  const body = json?.body as MessageBody | undefined;
  if (body && type !== "TABLE_ROW") {
    for (const [name, value] of Object.entries(body)) {
      if (
        value !== null &&
        value !== undefined &&
        !/^(type|viewPortId|vpId)$/.test(name)
      ) {
        fields.push([name, describeValue(name, value)]);
      }
    }
  }

  return (
    <section aria-label="Message detail" className="vuuMessageLogDetail">
      <div className="vuuMessageLogDetail-header">
        <Text
          className={`vuuMessageLogCode${error ? " vuuMessageLogError" : ""}`}
          styleAs="h4"
        >
          {type}
        </Text>
        <Text color="secondary">
          {formatTime(time, true)}
          {replyMs === undefined ? null : `, reply in ${formatMs(replyMs)}`}
        </Text>
        <Tabs onChange={(_, value) => setView(value)} value={view}>
          <TabBar>
            <TabList appearance="transparent">
              <Tab value="decoded">
                <TabTrigger>Decoded</TabTrigger>
              </Tab>
              <Tab value="raw">
                <TabTrigger>Raw JSON</TabTrigger>
              </Tab>
            </TabList>
          </TabBar>
        </Tabs>
      </div>
      <div className="vuuMessageLogDetail-body">
        {view === "raw" ? (
          <pre className="vuuMessageLogCode">
            {json === undefined ? text : JSON.stringify(json, null, 2)}
          </pre>
        ) : (
          <>
            <dl className="vuuMessageLogFields">
              {fields.map(([name, value]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd
                    className={
                      name === "Error"
                        ? "vuuMessageLogCode vuuMessageLogError"
                        : "vuuMessageLogCode"
                    }
                  >
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            {other ? (
              <Button
                className="vuuMessageLogDetail-pair"
                onClick={() => onShowMessage(other)}
              >
                {message.replyKey === undefined ? "Request: " : "Reply: "}
                <span className="vuuMessageLogCode">{other.type}</span>
              </Button>
            ) : null}
            {type === "TABLE_ROW" && text !== undefined && viewport ? (
              <Rows message={message} store={store} viewport={viewport} />
            ) : null}
            {text === undefined ? (
              <Text className="vuuMessageLogDetail-noText" color="secondary">
                {textDropped
                  ? "The log had fallen behind, so this message came without its contents."
                  : rowValuesSince === undefined
                    ? "Row values aren't kept, only how many rows changed. Turn on Row values to keep them for this table, from now on and from the start in later sessions."
                    : latestRows
                      ? `Row values are kept from ${formatTime(rowValuesSince)}. This message came before that.`
                      : `Row values are kept from ${formatTime(rowValuesSince)}, starting with the next TABLE_ROW.`}
                {onTurnOnRowValues && !textDropped ? (
                  <Button
                    appearance="transparent"
                    onClick={onTurnOnRowValues}
                    sentiment="accented"
                  >
                    Turn on Row values
                  </Button>
                ) : null}
                {latestRows && !textDropped ? (
                  <Button
                    appearance="transparent"
                    onClick={() => onShowMessage(latestRows)}
                    sentiment="accented"
                  >
                    Show the latest rows
                  </Button>
                ) : null}
              </Text>
            ) : null}
          </>
        )}
      </div>
      <div className="vuuMessageLogDetail-footer">
        <Button
          disabled={text === undefined}
          onClick={() => {
            if (text !== undefined) void navigator.clipboard.writeText(text);
          }}
        >
          Copy JSON
        </Button>
      </div>
    </section>
  );
};
