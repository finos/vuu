import type {
  ColumnDescriptor,
  RuntimeColumnDescriptor,
} from "@vuu-ui/vuu-table-types";
import { describe, expect, it } from "vitest";
import { canEditTogether } from "../src/cell-block/edit-groups";

const together = (
  a: Omit<ColumnDescriptor, "name">,
  b: Omit<ColumnDescriptor, "name">,
) =>
  canEditTogether(
    { ...a, name: "a" } as RuntimeColumnDescriptor,
    { ...b, name: "b" } as RuntimeColumnDescriptor,
  );

const dropdown = (...values: string[]) =>
  ({
    serverDataType: "string",
    type: { name: "string", renderer: { name: "dropdown-cell", values } },
  }) as const;

const rule = (value: string, message = "") =>
  ({
    serverDataType: "string",
    type: { name: "string", rules: [{ name: "vuu-pattern", value, message }] },
  }) as const;

describe("canEditTogether", () => {
  it("goes by data type", () => {
    const string = { serverDataType: "string" } as const;
    const int = { serverDataType: "int" } as const;
    expect(together(string, string)).toBe(true);
    expect(together(string, int)).toBe(false);
    expect(together(int, { serverDataType: "double" })).toBe(false);
    // both whole numbers
    expect(together(int, { serverDataType: "long" })).toBe(true);
    expect(
      together(
        { serverDataType: "long" },
        { serverDataType: "long", type: "date/time" },
      ),
    ).toBe(false);
  });

  it("goes by editor and its values", () => {
    const text = { serverDataType: "string" } as const;
    expect(together(text, dropdown("EUR", "USD"))).toBe(false);
    expect(together(dropdown("EUR", "USD"), dropdown("USD", "EUR"))).toBe(true);
    expect(together(dropdown("EUR", "USD"), dropdown("EUR"))).toBe(false);
    // the default editor, named or not
    expect(
      together(text, {
        serverDataType: "string",
        type: { name: "string", renderer: { name: "input-cell" } },
      }),
    ).toBe(true);
  });

  it("goes by validation rules, not their messages", () => {
    expect(together(rule("^a"), rule("^a", "starts with a"))).toBe(true);
    expect(together(rule("^a"), rule("^b"))).toBe(false);
    expect(together(rule("^a"), { serverDataType: "string" })).toBe(false);
  });

  it("ignores formatting and alignment", () => {
    expect(
      together(
        { align: "left", serverDataType: "double" },
        {
          serverDataType: "double",
          type: { name: "number", formatting: { decimals: 2 } },
        },
      ),
    ).toBe(true);
  });

  it("goes by editGroup alone, if either column has one", () => {
    const limit = { editGroup: "limits" };
    expect(
      together(
        { ...limit, serverDataType: "int" },
        { ...limit, serverDataType: "double" },
      ),
    ).toBe(true);
    expect(together(limit, {})).toBe(false);
    expect(together(limit, { editGroup: "other" })).toBe(false);
  });
});
