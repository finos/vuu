import { describe, expect, it } from "vitest";
import {
  addSavedFilters,
  seedSavedFilters,
  toSavedFilters,
} from "../src/savedFilters";

const eur = { name: "EUR", op: "=", column: "currency", value: "EUR" };
const gbp = { name: "GBP", op: "=", column: "currency", value: "GBP" };
const big = { name: "Big", op: ">", column: "price", value: 1000 };

describe("toSavedFilters", () => {
  it("keeps named filters, by table", () => {
    expect(
      toSavedFilters({
        "SIMUL:instruments": [eur, { op: "=" }, "x"],
        "SIMUL:prices": "x",
        "SIMUL:orders": [],
      }),
    ).toEqual({ "SIMUL:instruments": [eur] });
    expect(toSavedFilters([])).toBeUndefined();
    expect(toSavedFilters({})).toBeUndefined();
  });
});

describe("addSavedFilters", () => {
  it("adds filters, keeping a saved filter of the same name", () => {
    const mine = { ...eur, value: "EURO" };
    expect(
      addSavedFilters(
        { "SIMUL:instruments": [mine] },
        { "SIMUL:instruments": [eur, gbp], "SIMUL:prices": [big] },
      ),
    ).toEqual({
      "SIMUL:instruments": [mine, gbp],
      "SIMUL:prices": [big],
    });
  });

  it("returns the saved filters themselves when nothing is added", () => {
    const saved = { "SIMUL:instruments": [eur] };
    expect(addSavedFilters(saved, { "SIMUL:instruments": [eur] })).toBe(saved);
  });
});

describe("seedSavedFilters", () => {
  const configured = { "SIMUL:instruments": [eur, gbp] };

  it("adds the config's filters the first time, and records them", () => {
    expect(seedSavedFilters({}, {}, configured)).toEqual({
      filters: configured,
      seeded: { "SIMUL:instruments": ["EUR", "GBP"] },
    });
  });

  it("doesn't add again a filter the user has deleted or renamed", () => {
    const renamed = { ...gbp, name: "Sterling" };
    const result = seedSavedFilters(
      { "SIMUL:instruments": [renamed] },
      { "SIMUL:instruments": ["EUR", "GBP"] },
      configured,
    );
    expect(result.filters).toEqual({ "SIMUL:instruments": [renamed] });
  });

  it("adds a filter newly listed in the config", () => {
    const saved = { "SIMUL:instruments": [eur, gbp] };
    const seeded = { "SIMUL:instruments": ["EUR", "GBP"] };
    expect(
      seedSavedFilters(saved, seeded, {
        ...configured,
        "SIMUL:prices": [big],
      }),
    ).toEqual({
      filters: { ...saved, "SIMUL:prices": [big] },
      seeded: { ...seeded, "SIMUL:prices": ["Big"] },
    });
  });

  it("keeps the user's filter of the same name", () => {
    const mine = { ...eur, value: "EURO" };
    expect(
      seedSavedFilters({ "SIMUL:instruments": [mine] }, {}, configured),
    ).toEqual({
      filters: { "SIMUL:instruments": [mine, gbp] },
      seeded: { "SIMUL:instruments": ["EUR", "GBP"] },
    });
  });

  it("changes nothing once every filter is seeded", () => {
    const saved = { "SIMUL:instruments": [eur, gbp] };
    const seeded = { "SIMUL:instruments": ["EUR", "GBP"] };
    const result = seedSavedFilters(saved, seeded, configured);
    expect(result.filters).toBe(saved);
    expect(result.seeded).toBe(seeded);
  });
});
