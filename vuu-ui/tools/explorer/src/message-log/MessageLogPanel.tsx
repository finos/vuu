import { Button, Pill, PillGroup, Switch, Text } from "@salt-ds/core";
import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import { Icon } from "@vuu-ui/vuu-ui-controls";
import { useMemo, useState, useSyncExternalStore } from "react";
import { exportJson } from "./exportJson";
import { FilterInput } from "./FilterInput";
import { type MessageLogClient, messageLog } from "./MessageLogClient";
import { MessageDetail } from "./MessageDetail";
import { type Category, categories } from "./model/describeMessage";
import {
  formatDecimal,
  formatMs,
  formatNumber,
  formatTime,
} from "./model/format";
import type { StoredMessage } from "./model/MessageStore";
import { compileFilter, FilteredMessages } from "./model/messageFilter";
import { toSecond } from "./model/TrafficSeries";
import { VirtualRows } from "./VirtualRows";

import messageLogCss from "./MessageLog.css";

/** Heartbeats name no viewport, so a table never has any. */
const kinds = categories.filter((category) => category !== "Heartbeat");

const MessageRow = ({ message }: { message: StoredMessage }) => {
  const { direction, error, replyMs, summary, time, type } = message;
  return (
    <>
      <span className="vuuMessageLogCode vuuMessageLogRow-time">
        {formatTime(time, true)}
      </span>
      <span
        className={`vuuMessageLogCode vuuMessageLogRow-type${error ? " vuuMessageLogError" : ""}`}
      >
        <span
          aria-label={direction === "in" ? "Received" : "Sent"}
          className={`vuuMessageLogArrow-${direction}`}
          role="img"
        >
          {direction === "in" ? "↓" : "↑"}
        </span>{" "}
        {type}
      </span>
      <span className={error ? "vuuMessageLogError" : undefined}>
        {direction === "in" ? (error ?? summary) : summary}
      </span>
      <span className="vuuMessageLogRow-number">
        {replyMs === undefined ? null : formatMs(replyMs)}
      </span>
    </>
  );
};

export interface MessageLogPanelProps {
  /** The data source's viewport id, which is the request id of its CREATE_VP. */
  clientViewportId: string;
  /** Defaults to the Explorer's own client. */
  client?: MessageLogClient;
}

/**
 * The messages on the Vuu WebSocket about one table's viewport, newest first,
 * with what the selected one says. Shown in the context panel.
 */
export const MessageLogPanel = ({
  clientViewportId,
  client = messageLog,
}: MessageLogPanelProps) => {
  const targetWindow = useWindow();
  useComponentCssInjection({
    css: messageLogCss,
    testId: "vuu-message-log",
    window: targetWindow,
  });
  const { store } = client;
  useSyncExternalStore(store.subscribe, store.getVersion);

  const viewport = store.viewports.findLast(
    (vp) => vp.clientViewportId === clientViewportId,
  );
  const [selectedKinds, setSelectedKinds] = useState<Category[]>(kinds);
  const [text, setText] = useState("");
  const [selected, setSelected] = useState<StoredMessage>();
  const [paused, setPaused] = useState<{
    at: number;
    messages: readonly StoredMessage[];
  }>();
  /** Messages up to this key were cleared from this panel. */
  const [clearedTo, setClearedTo] = useState(-1);
  const [newestFirst, setNewestFirst] = useState(false);
  const [, setRowValuesChanged] = useState(0);
  const rowValuesSince =
    viewport === undefined ? undefined : client.rowValuesSince(viewport.table);
  const rowValues = rowValuesSince !== undefined;

  const typeCount = store.counts.size;
  const forViewport = useMemo(
    () =>
      new FilteredMessages(
        compileFilter(
          { categories, text: "", viewport },
          new Set(store.counts.keys()),
        ),
      ),
    [store, viewport],
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new message type can change what the text means
  const filtered = useMemo(
    () =>
      new FilteredMessages(
        compileFilter(
          { categories: selectedKinds, text, viewport },
          new Set(store.counts.keys()),
        ),
      ),
    [selectedKinds, store, text, typeCount, viewport],
  );

  const all = paused?.messages ?? store.messages;
  const tableMessages = forViewport
    .update(all)
    .filter(({ key }) => key > clearedTo);
  const messages = filtered.update(all).filter(({ key }) => key > clearedTo);

  const kindCounts = new Map<Category, number>();
  for (const { category } of tableMessages) {
    kindCounts.set(category, (kindCounts.get(category) ?? 0) + 1);
  }

  if (!client.compatible) {
    return (
      <Text className="vuuMessageLog-empty" color="secondary">
        This version of the Vuu worker can't send its messages to the log.
      </Text>
    );
  }
  if (!viewport) {
    return (
      <Text className="vuuMessageLog-empty" color="secondary">
        No messages yet. They appear once the server opens this table.
      </Text>
    );
  }

  const now = toSecond(Date.now());
  const rate = viewport.series.rate(now - 5, now).messages;
  const since = tableMessages[0]?.time;

  const changeRowValues = (on: boolean) => {
    client.setRowValues(viewport.table, on);
    setRowValuesChanged((count) => count + 1);
  };

  return (
    <div className="vuuMessageLog">
      <div className="vuuMessageLog-status">
        <Text className="vuuMessageLog-capture">
          <span
            className={`vuuMessageLog-dot${paused ? " vuuMessageLog-dot-paused" : ""}`}
          />
          <strong>{paused ? "Paused" : "Capturing"}</strong>
          <span className="vuuMessageLog-secondary">
            {paused
              ? ` at ${formatTime(paused.at)}, still capturing`
              : ` · ${formatDecimal(rate)} a second · ${viewport.id}`}
          </span>
        </Text>
        <Switch
          checked={rowValues}
          label="Row values"
          onChange={(evt) => changeRowValues(evt.target.checked)}
        />
        <Button
          onClick={() =>
            setPaused(
              paused
                ? undefined
                : { at: Date.now(), messages: store.messages.slice() },
            )
          }
        >
          {paused ? "Resume" : "Pause"}
        </Button>
        <Button
          onClick={() => {
            setClearedTo(store.messages.at(-1)?.key ?? clearedTo);
            setSelected(undefined);
            setPaused(undefined);
          }}
        >
          Clear
        </Button>
      </div>
      <div className="vuuMessageLog-filter">
        <FilterInput onChange={setText} store={store} value={text} />
      </div>
      <PillGroup
        aria-label="Kinds of message"
        className="vuuMessageLog-kinds"
        onSelectionChange={(_, values) =>
          setSelectedKinds(values as Category[])
        }
        selected={selectedKinds}
        selectionVariant="multiple"
      >
        {kinds.map((kind) => (
          <Pill key={kind} value={kind}>
            {kind}{" "}
            <span className="vuuMessageLog-count">
              {formatNumber(kindCounts.get(kind) ?? 0)}
            </span>
          </Pill>
        ))}
      </PillGroup>
      <div className="vuuMessageLog-list">
        <div className="vuuMessageLogRow vuuMessageLogRow-header">
          <button
            aria-label={
              newestFirst
                ? "Time, newest first. Show oldest first"
                : "Time, oldest first. Show newest first"
            }
            className="vuuMessageLogSort"
            onClick={() => setNewestFirst(!newestFirst)}
            type="button"
          >
            Time
            <Icon name={newestFirst ? "arrow-down" : "arrow-up"} size={12} />
          </button>
          <span>Type</span>
          <span>Summary</span>
          <span className="vuuMessageLogRow-number">Reply</span>
        </div>
        {messages.length > 0 ? (
          <VirtualRows
            aria-label={
              newestFirst ? "Messages, newest first" : "Messages, oldest first"
            }
            items={messages}
            newestFirst={newestFirst}
            onSelect={setSelected}
            renderRow={(message) => <MessageRow message={message} />}
            selectedKey={selected?.key}
          />
        ) : (
          <Text className="vuuMessageLog-empty" color="secondary">
            {tableMessages.length === 0
              ? clearedTo >= 0
                ? "Cleared. New messages for this table appear here."
                : "Waiting for messages"
              : "No messages match. Clear the filter or turn a kind back on."}
          </Text>
        )}
      </div>
      {selected ? (
        <MessageDetail
          key={selected.key}
          message={selected}
          latestRows={
            selected.type === "TABLE_ROW"
              ? tableMessages.findLast(
                  ({ key, text, type }) =>
                    type === "TABLE_ROW" &&
                    text !== undefined &&
                    key > selected.key,
                )
              : undefined
          }
          onShowMessage={setSelected}
          onTurnOnRowValues={
            selected.type === "TABLE_ROW" && !rowValues && !viewport.closed
              ? () => changeRowValues(true)
              : undefined
          }
          rowValuesSince={rowValuesSince}
          store={store}
        />
      ) : (
        <Text className="vuuMessageLog-hint" color="secondary">
          Pick a message to see what it says.
        </Text>
      )}
      <div className="vuuMessageLog-footer">
        <Text color="secondary">
          {formatNumber(messages.length)} of{" "}
          {formatNumber(tableMessages.length)} messages
          {since === undefined ? null : ` since ${formatTime(since)}`}
        </Text>
        <Button
          disabled={messages.length === 0}
          onClick={() =>
            exportJson(
              `vuu-messages-${viewport.table}`,
              messages.map(
                ({ direction, requestId, size, text, time, type }) => ({
                  direction,
                  requestId,
                  size,
                  text,
                  time,
                  type,
                }),
              ),
            )
          }
        >
          Export…
        </Button>
      </div>
    </div>
  );
};
