import { describe, expect, it } from "vitest";
import { buildValidationChecker, getEditValidationRules } from "../src";

describe("buildValidationChecker", () => {
  it("applies the built-in rules", () => {
    const numeric = buildValidationChecker([{ name: "char-numeric" }]);
    expect(numeric("12", "commit")).toEqual({ ok: true });
    expect(numeric("1a", "commit").ok).toBe(false);

    const integer = buildValidationChecker([{ name: "value-integer" }]);
    expect(integer("12", "commit")).toEqual({ ok: true });
    expect(integer("1.5", "commit").ok).toBe(false);
  });

  it("applies only the rules of the edit phase", () => {
    const checker = buildValidationChecker([
      { name: "char-numeric", phase: "change" },
    ]);
    expect(checker("a", "commit")).toEqual({ ok: true });
    expect(checker("a", "change").ok).toBe(false);
    expect(checker("a", "*").ok).toBe(false);
  });

  it("throws for a rule that is not registered", () => {
    const checker = buildValidationChecker([{ name: "no-such-rule" }]);
    expect(() => checker("a", "commit")).toThrow("no-such-rule");
  });
});

describe("getEditValidationRules", () => {
  it("returns the rules of the edit phase, commit by default", () => {
    const change = { name: "char-numeric", phase: "change" } as const;
    const commit = { name: "value-integer" };
    const descriptor = {
      name: "quantity",
      type: { name: "number", rules: [change, commit] },
    } as const;
    expect(getEditValidationRules(descriptor as never, "change")).toEqual([
      change,
    ]);
    expect(getEditValidationRules(descriptor as never, "commit")).toEqual([
      commit,
    ]);
    expect(getEditValidationRules(descriptor as never, "*")).toHaveLength(2);
  });
});
