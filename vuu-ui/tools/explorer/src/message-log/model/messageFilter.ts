import { type Category, categories } from "./describeMessage";
import type { StoredMessage } from "./MessageStore";
import type { ViewportHistory } from "./ViewportHistory";

/** Fields that can be named in a filter, as in type:CHANGE_VP or size>10. */
export const filterFields = [
  { example: "type:", field: "type", help: "message type" },
  { example: "table:", field: "table", help: "table name" },
  { example: "vp:", field: "vp", help: "viewport id" },
  { example: "dir:out", field: "dir", help: "sent or received" },
  { example: "size>10", field: "size", help: "in KB" },
  { example: "ms>50", field: "ms", help: "reply time" },
];

type Test = (message: StoredMessage) => boolean;

export type TextFilter = {
  /** True when a message can start to match after it has been added. */
  changesLater: boolean;
  matches: Test;
};

const compare = (value: number | undefined, operator: string, to: number) =>
  value !== undefined && (operator === ">" ? value > to : value < to);

const contains = (text: string | undefined, search: string) =>
  text?.toLowerCase().includes(search) === true;

const fieldTest = (
  field: string,
  value: string,
  knownTypes: ReadonlySet<string>,
): Test | undefined => {
  const search = value.toLowerCase();
  switch (field.toLowerCase()) {
    case "type":
      // a whole type name is that type only: CHANGE_VP, not CHANGE_VP_RANGE
      return knownTypes.has(value.toUpperCase())
        ? ({ type }) => type === value.toUpperCase()
        : ({ type }) => contains(type, search);
    case "table":
      return ({ viewportHistories }) =>
        viewportHistories.some(({ table }) => contains(table, search));
    case "vp":
      return ({ viewports }) =>
        viewports?.some(({ id }) => contains(id, search)) === true;
    case "dir":
      return ({ direction }) => direction === search;
  }
};

/**
 * Reads a filter. Terms are separated by spaces and all must match. A term
 * is field:value, size or ms with > or <, or text to find anywhere in the
 * message. Quotes keep spaces, and a leading - reverses a term.
 */
export const parseTextFilter = (
  text: string,
  knownTypes: ReadonlySet<string>,
): TextFilter => {
  const tests: Test[] = [];
  let changesLater = false;
  for (const [, minus, term] of text.matchAll(/(-?)((?:[^\s"]|"[^"]*"?)+)/g)) {
    const comparison = term.match(/^(size|ms)([<>])([\d.]+)$/i);
    const field = term.match(/^(\w+):(.+)$/);
    const plainText = term.replaceAll('"', "").toLowerCase();
    let test: Test | undefined;
    if (comparison) {
      const [, name, operator, number] = comparison;
      if (name.toLowerCase() === "ms") {
        changesLater = true;
        test = ({ replyMs }) => compare(replyMs, operator, Number(number));
      } else {
        test = ({ size }) => compare(size / 1000, operator, Number(number));
      }
    } else if (/^(type|table|vp|dir|size|ms)[:<>]?$/i.test(term)) {
      // a field with no value yet, while it is typed
      continue;
    } else if (field) {
      test = fieldTest(field[1], field[2].replaceAll('"', ""), knownTypes);
    }
    test ??= ({ summary, text: messageText, type, viewportHistories }) =>
      contains(type, plainText) ||
      contains(summary, plainText) ||
      viewportHistories.some(({ table }) => contains(table, plainText)) ||
      contains(messageText, plainText);
    const matched = test;
    tests.push(minus ? (message) => !matched(message) : matched);
  }
  return {
    changesLater,
    matches: (message) => tests.every((test) => test(message)),
  };
};

export type MessageFilter = {
  categories: readonly Category[];
  text: string;
  /** Epoch ms. */
  time?: { from: number; to: number };
  viewport?: ViewportHistory;
};

export const defaultFilter: MessageFilter = {
  categories: categories.filter((category) => category !== "Heartbeat"),
  text: "",
};

export type CompiledFilter = { changesLater: boolean; matches: Test };

export const compileFilter = (
  { categories, text, time, viewport }: MessageFilter,
  knownTypes: ReadonlySet<string>,
): CompiledFilter => {
  const textFilter = parseTextFilter(text, knownTypes);
  return {
    changesLater: textFilter.changesLater,
    matches: (message) =>
      categories.includes(message.category) &&
      (viewport === undefined ||
        message.viewportHistories.includes(viewport)) &&
      (time === undefined ||
        (message.time >= time.from && message.time < time.to)) &&
      textFilter.matches(message),
  };
};

/**
 * The messages that pass a filter, kept up to date by testing only the ones
 * that arrived since the last time.
 */
export class FilteredMessages {
  #filter: CompiledFilter;
  #messages: StoredMessage[] = [];
  #nextKey = 0;

  constructor(filter: CompiledFilter) {
    this.#filter = filter;
  }

  /** Oldest first. The array is a new one whenever it differs. */
  update(all: readonly StoredMessage[]): readonly StoredMessage[] {
    const firstKey = all[0]?.key ?? Number.POSITIVE_INFINITY;
    if (this.#filter.changesLater) {
      return all.filter(this.#filter.matches);
    }
    let messages = this.#messages;
    if (messages.length > 0 && messages[0].key < firstKey) {
      messages = messages.filter(({ key }) => key >= firstKey);
    }
    const start = Math.max(0, this.#nextKey - (all[0]?.key ?? 0));
    const added = all.slice(start).filter(this.#filter.matches);
    if (added.length > 0) {
      messages = messages.concat(added);
    }
    this.#nextKey = (all.at(-1)?.key ?? this.#nextKey - 1) + 1;
    this.#messages = messages;
    return messages;
  }
}
