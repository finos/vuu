import type { SchemaColumn } from "@vuu-ui/vuu-data-types";

export type TypeFamily = "text" | "number" | "boolean" | "timestamp";

export const TYPE_FAMILIES: readonly { family: TypeFamily; label: string }[] = [
  { family: "text", label: "Text" },
  { family: "number", label: "Number" },
  { family: "boolean", label: "Boolean" },
  { family: "timestamp", label: "Timestamp" },
];

/** The kind of value a column holds, from its server data type. */
export const getTypeFamily = ({ serverDataType }: SchemaColumn): TypeFamily => {
  switch (serverDataType) {
    case "string":
    case "char":
      return "text";
    case "boolean":
      return "boolean";
    case "epochtimestamp":
    case "epochtimestampnano":
      return "timestamp";
    default:
      return "number";
  }
};

export type JsonTokenType =
  "key" | "string" | "number" | "boolean" | "null" | "punctuation";

export interface JsonToken {
  text: string;
  type?: JsonTokenType;
}

const JSON_TOKEN =
  /("(?:\\.|[^"\\])*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false)\b|\b(null)\b|([{}[\],:])/g;

/** A line of pretty-printed JSON, split into tokens for highlighting. */
export const tokenizeJsonLine = (line: string): JsonToken[] => {
  const tokens: JsonToken[] = [];
  let last = 0;
  for (const match of line.matchAll(JSON_TOKEN)) {
    const index = match.index ?? 0;
    if (index > last) {
      tokens.push({ text: line.slice(last, index) });
    }
    const [text, str, colon, num, bool, nul] = match;
    if (str !== undefined) {
      tokens.push({ text: str, type: colon ? "key" : "string" });
      if (colon) tokens.push({ text: colon, type: "punctuation" });
    } else if (num !== undefined) {
      tokens.push({ text, type: "number" });
    } else if (bool !== undefined) {
      tokens.push({ text, type: "boolean" });
    } else if (nul !== undefined) {
      tokens.push({ text, type: "null" });
    } else {
      tokens.push({ text, type: "punctuation" });
    }
    last = index + text.length;
  }
  if (last < line.length) {
    tokens.push({ text: line.slice(last) });
  }
  return tokens;
};
