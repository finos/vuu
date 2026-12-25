import type {
  ServerToClientTableRows,
  VuuRow,
} from "@vuu-ui/vuu-protocol-types";
import type { MessageStore, StoredMessage } from "./MessageStore";
import type { ViewportHistory } from "./ViewportHistory";

/** How many earlier messages are read to find the last values of the rows. */
const MAX_LOOK_BACK = 300;

/** What a grouped viewport puts ahead of the column values. */
const groupColumns = [
  "(depth)",
  "(expanded)",
  "(path)",
  "(leaf)",
  "(label)",
  "(count)",
];

const rowsFor = (message: StoredMessage, viewport: ViewportHistory) => {
  if (message.text === undefined) return [];
  const { rows } = JSON.parse(message.text).body as ServerToClientTableRows;
  return rows.filter(
    ({ updateType, viewPortId }) =>
      viewPortId === viewport.id && updateType !== "SIZE",
  );
};

export type DecodedRow = {
  /** Columns whose value differs from the last one captured for the row. */
  changed: ReadonlySet<number>;
  /** True when no earlier values were found. */
  isNew: boolean;
  row: VuuRow;
};

/** Rows of a TABLE_ROW message, against the values sent before it. */
export const decodeRows = (
  store: MessageStore,
  message: StoredMessage,
  viewport: ViewportHistory,
): { columns: string[]; rows: DecodedRow[] } => {
  const rows = rowsFor(message, viewport);
  const { columns, groupBy } = viewport.stateAt(message.key);

  const previous = new Map<string, VuuRow>();
  const wanted = new Set(rows.map(({ rowKey }) => rowKey));
  let looked = 0;
  for (
    let key = message.key - 1;
    wanted.size > 0 && looked < MAX_LOOK_BACK;
    key--
  ) {
    const earlier = store.get(key);
    if (!earlier) break;
    if (
      earlier.type === "TABLE_ROW" &&
      earlier.viewportHistories.includes(viewport)
    ) {
      looked += 1;
      for (const row of rowsFor(earlier, viewport)) {
        if (wanted.delete(row.rowKey)) {
          previous.set(row.rowKey, row);
        }
      }
    }
  }

  return {
    columns: groupBy.length > 0 ? [...groupColumns, ...columns] : columns,
    rows: rows.map((row) => {
      const before = previous.get(row.rowKey);
      const changed = new Set<number>();
      if (before?.data.length === row.data.length) {
        row.data.forEach((value, i) => {
          if (value !== before.data[i]) changed.add(i);
        });
      }
      return { changed, isNew: before === undefined, row };
    }),
  };
};
