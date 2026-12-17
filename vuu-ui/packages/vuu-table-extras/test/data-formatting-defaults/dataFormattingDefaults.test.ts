import { describe, expect, it } from "vitest";
import {
  applyDataTypeDefaults,
  type DataFormattingDefaults,
  removeDataTypeDefaults,
} from "../../src/data-formatting-defaults/dataFormattingDefaults";

const defaults: DataFormattingDefaults = {
  double: {
    align: "right",
    formatting: { decimals: 2, zeroPad: true },
    width: 100,
  },
};

describe("applyDataTypeDefaults", () => {
  it("fills what the column doesn't set", () => {
    expect(
      applyDataTypeDefaults({ name: "bid", serverDataType: "double" }, defaults),
    ).toEqual({
      align: "right",
      name: "bid",
      serverDataType: "double",
      type: { formatting: { decimals: 2, zeroPad: true }, name: "number" },
      width: 100,
    });
  });

  it("keeps the column's own values", () => {
    expect(
      applyDataTypeDefaults(
        {
          name: "bid",
          serverDataType: "double",
          type: { formatting: { decimals: 4 }, name: "number" },
          width: 80,
        },
        defaults,
      ),
    ).toEqual({
      align: "right",
      name: "bid",
      serverDataType: "double",
      type: { formatting: { decimals: 4, zeroPad: true }, name: "number" },
      width: 80,
    });
  });

  it("returns the column itself with no defaults for its type", () => {
    const column = { name: "ccy", serverDataType: "string" as const };
    expect(applyDataTypeDefaults(column, defaults)).toBe(column);
  });
});

describe("removeDataTypeDefaults", () => {
  it("undoes applyDataTypeDefaults", () => {
    const column = {
      name: "bid",
      serverDataType: "double" as const,
      type: { formatting: { decimals: 4 }, name: "number" },
      width: 80,
    };
    expect(
      removeDataTypeDefaults(applyDataTypeDefaults(column, defaults), defaults),
    ).toEqual(column);
  });
});
