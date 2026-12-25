import { ArrayDataSource } from "@vuu-ui/vuu-data-local";
import type {
  SelectRowRequest,
  VuuRowDataItemType,
  VuuSort,
} from "@vuu-ui/vuu-protocol-types";
import { noScrolling, Row, type ScrollingAPI, Table } from "@vuu-ui/vuu-table";
import { metadataKeys } from "@vuu-ui/vuu-utils";
import type {
  ColumnDescriptor,
  RowProps,
  TableConfig,
  TableRowSelectHandler,
} from "@vuu-ui/vuu-table-types";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatMs, formatTime } from "./model/format";
import type { StoredMessage } from "./model/MessageStore";

const columns: ColumnDescriptor[] = [
  { name: "key", serverDataType: "long", hidden: true },
  { name: "direction", serverDataType: "string", hidden: true },
  { name: "error", serverDataType: "boolean", hidden: true },
  { name: "time", label: "Time", serverDataType: "string", width: 96 },
  { name: "type", label: "Type", serverDataType: "string", width: 180 },
  { name: "summary", label: "Summary", serverDataType: "string", width: 160 },
  {
    name: "reply",
    label: "Reply",
    serverDataType: "string",
    type: { name: "string" },
    align: "right",
    width: 64,
  },
];

const config: TableConfig = { columnLayout: "fit", columns };

const { KEY } = metadataKeys;

const toRow = ({
  direction,
  error,
  key,
  replyMs,
  summary,
  time,
  type,
}: StoredMessage): VuuRowDataItemType[] => [
  key,
  direction,
  error !== undefined,
  formatTime(time, true),
  type,
  direction === "in" ? (error ?? summary) : summary,
  replyMs === undefined ? "" : formatMs(replyMs),
];

let nextId = 1;

/** The messages shown, as they arrive. */
class MessageDataSource extends ArrayDataSource {
  /** Tells one set of rows from the next, as the filter changes. */
  readonly id = nextId++;

  constructor(messages: readonly StoredMessage[], sort?: VuuSort) {
    super({
      columnDescriptors: columns,
      data: messages.map(toRow),
      keyColumn: "key",
      sort,
    });
  }

  /** Where a row is shown, sorted as it is. */
  indexOf(rowKey: string) {
    return this.currentData.findIndex((row) => row[KEY] === rowKey);
  }

  add(messages: readonly StoredMessage[]) {
    for (const message of messages) {
      this.insert(toRow(message));
    }
  }
}

/** A message row, marked with its direction, and as an error. */
const MessageRow = ({ className, dataRow, ...props }: RowProps) => (
  <Row
    {...props}
    className={[
      className,
      `vuuMessageLogRow-${dataRow.direction}`,
      dataRow.error ? "vuuMessageLogRow-error" : undefined,
    ]
      .filter(Boolean)
      .join(" ")}
    dataRow={dataRow}
  />
);

export interface MessageTableProps {
  /** In the order they arrived. */
  messages: readonly StoredMessage[];
  onSelect: (key: number | undefined) => void;
  selectedKey?: number;
}

/**
 * The messages, oldest first unless sorted otherwise, following new ones
 * while scrolled to the end. Messages added to the end of the array are
 * added to the table; any other change replaces its rows.
 */
export const MessageTable = ({
  messages,
  onSelect,
  selectedKey,
}: MessageTableProps) => {
  const shownRef = useRef<readonly StoredMessage[]>(messages);
  const [dataSource, setDataSource] = useState(
    () => new MessageDataSource(messages),
  );
  const scrollingApiRef = useRef<ScrollingAPI>(noScrolling);

  useEffect(() => {
    const shown = shownRef.current;
    shownRef.current = messages;
    // the same messages, perhaps more of them, in a new array
    const startsWithShown =
      messages.length >= shown.length &&
      messages[0]?.key === shown[0]?.key &&
      messages[shown.length - 1]?.key === shown[shown.length - 1]?.key;
    if (startsWithShown && messages.length === shown.length) {
      return;
    } else if (startsWithShown && shown.length > 0) {
      dataSource.add(messages.slice(shown.length));
    } else {
      setDataSource(new MessageDataSource(messages, dataSource.sort));
    }
  }, [dataSource, messages]);

  // A message selected from outside the table, e.g. a request's reply, is
  // selected and scrolled into view
  useEffect(() => {
    if (selectedKey === undefined) return;
    const rowKey = `${selectedKey}`;
    const request: Omit<SelectRowRequest, "vpId"> = {
      type: "SELECT_ROW",
      preserveExistingSelection: false,
      rowKey,
    };
    dataSource.select(request);
    const index = dataSource.indexOf(rowKey);
    if (index !== -1) {
      scrollingApiRef.current.scrollToIndex(index);
    }
  }, [dataSource, selectedKey]);

  const handleSelect = useMemo<TableRowSelectHandler>(
    () => (dataRow) =>
      onSelect(dataRow === null ? undefined : Number(dataRow.key)),
    [onSelect],
  );

  return (
    <Table
      // new rows: a new table, scrolled to its end
      key={dataSource.id}
      Row={MessageRow}
      config={config}
      dataSource={dataSource}
      followNewRows
      height="auto"
      onSelect={handleSelect}
      scrollingApiRef={scrollingApiRef}
      selectionModel="single"
      showColumnHeaderMenus={false}
      width="auto"
    />
  );
};
