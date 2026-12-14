import { ArrayDataSource } from "@vuu-ui/vuu-data-local";
import { metadataKeys, Range } from "@vuu-ui/vuu-utils";
import { describe, expect, it, vi } from "vitest";
import { currencyFilter } from "../../../showcase/src/examples/Docs/Testing/currency-filter";

// The tests shown in the showcase's Testing guide (Docs/Testing)

describe("currencyFilter", () => {
  it("filters by the currency", () => {
    expect(currencyFilter("GBP")).toEqual({ filter: 'currency = "GBP"' });
  });

  it("clears the filter for All", () => {
    expect(currencyFilter("All")).toEqual({ filter: "" });
  });
});

describe("currencyFilter, applied to a data source", () => {
  it("leaves the instruments in that currency", async () => {
    const dataSource = new ArrayDataSource({
      columnDescriptors: [
        { name: "ric", serverDataType: "string" },
        { name: "currency", serverDataType: "string" },
      ],
      data: [
        ["BARC.L", "GBP"],
        ["AAPL.OQ", "USD"],
        ["VOD.L", "GBP"],
      ],
      keyColumn: "ric",
    });
    let rics: unknown[] = [];
    await dataSource.subscribe({ range: Range(0, 10) }, (message) => {
      if (message.type === "viewport-update" && message.rows) {
        rics = message.rows.map((row) => row[metadataKeys.KEY]);
      }
    });

    dataSource.filter = currencyFilter("GBP");

    await vi.waitFor(() => expect(rics).toEqual(["BARC.L", "VOD.L"]));
    expect(dataSource.size).toBe(2);
  });
});
