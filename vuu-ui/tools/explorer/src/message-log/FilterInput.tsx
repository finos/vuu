import { ComboBox, Option } from "@salt-ds/core";
import { useMemo } from "react";
import { formatNumber } from "./model/format";
import type { MessageStore } from "./model/MessageStore";
import { filterFields } from "./model/messageFilter";

const MAX_SUGGESTIONS = 10;

/** Fields that make sense for the messages of one table. */
const fields = filterFields.filter(
  ({ field }) => field !== "table" && field !== "vp",
);

type Suggestion = { help: string; term: string };

export interface FilterInputProps {
  onChange: (text: string) => void;
  store: MessageStore;
  value: string;
}

/** The text filter, with suggestions for the term being typed. */
export const FilterInput = ({ onChange, store, value }: FilterInputProps) => {
  const start = value.lastIndexOf(" ") + 1;
  const before = value.slice(0, start);
  const term = value.slice(start);
  const typeCount = store.counts.size;

  // biome-ignore lint/correctness/useExhaustiveDependencies: counts are read when there is a new type, not for each message
  const suggestions = useMemo<Suggestion[]>(() => {
    const [, minus = "", search] = term.match(/^(-?)type:(.*)$/i) ?? [];
    if (search !== undefined) {
      return Array.from(store.counts)
        .filter(([type]) => type.startsWith(search.toUpperCase()))
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([type, count]) => ({
          help: formatNumber(count),
          term: `${minus}type:${type}`,
        }));
    }
    return fields
      .filter(({ field }) => term === "" || field.startsWith(term))
      .map(({ example, help }) => ({ help, term: example }));
  }, [store, term, typeCount]);

  const showSuggestions = !suggestions.some((s) => s.term === term);

  return (
    <ComboBox<string>
      className="vuuMessageLogFilter"
      onChange={(evt) => onChange((evt.target as HTMLInputElement).value)}
      onSelectionChange={(_, [selected]) => {
        if (selected !== undefined) onChange(selected);
      }}
      placeholder="Filter: text, type:CHANGE_VP, dir:out, ms>20"
      selected={[]}
      inputProps={{ "aria-label": "Filter messages" }}
      selectOnTab={false}
      value={value}
    >
      {showSuggestions
        ? suggestions.slice(0, MAX_SUGGESTIONS).map(({ help, term }) => (
            <Option key={term} value={before + term}>
              <span className="vuuMessageLogFilter-term">{term}</span>
              <span className="vuuMessageLogFilter-help">{help}</span>
            </Option>
          ))
        : null}
    </ComboBox>
  );
};
