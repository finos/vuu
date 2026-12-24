import { describe, expect, it } from "vitest";
import { getTableSearchFilter } from "../src/table-search/useTableSearch";

describe("getTableSearchFilter", () => {
  it("is empty when there is no base filter and no search filter", () => {
    expect(getTableSearchFilter()).toBe("");
    expect(getTableSearchFilter("", "")).toBe("");
  });

  it("applies the base filter alone when there is no search text", () => {
    expect(getTableSearchFilter('ric != "AAPL"')).toBe('(ric != "AAPL")');
  });

  it("applies the search filter alone when there is no base filter", () => {
    expect(getTableSearchFilter("", 'ric contains "Mi"')).toBe(
      '(ric contains "Mi")',
    );
  });

  it("combines base filter and search filter", () => {
    expect(
      getTableSearchFilter(
        'ric != "AAPL" and ric != "MSFT"',
        'description contains "Micro" or ric contains "Micro"',
      ),
    ).toBe(
      '(ric != "AAPL" and ric != "MSFT") and (description contains "Micro" or ric contains "Micro")',
    );
  });
});
