import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { parse } from "csv-parse/sync";

const sourceDirectory = new URL(
  "../../example/main/src/main/resources/static/",
  import.meta.url,
);
const output = new URL(
  "../packages/vuu-data-test/src/basket/reference-data/constituent-data.json",
  import.meta.url,
);

const baskets = [
  ["ftse100", ".FTSE100", "Last Trade", "Change"],
  ["hsi", ".HSI", "Last", "Change"],
  ["nasdaq100", ".NASDAQ100", "Last Trade", "Chg"],
  ["sp500", ".SP500", "Price", "Change"],
] as const;

/**
 * Prices over 1,000 are split in two by an unquoted thousands separator, and
 * some have lost the zeros after it: `0.307126,3,86.26,3.6,(0.12%)` is a
 * weighting, a price of 3086.26, a change and a change %.
 */
const joinSplitPrices = (csv: string) =>
  csv.replace(
    /(,\d+\.\d+,\d{1,3}),(\d{1,3})(\.\d+)(?=,-?[\d.]+,\([^)]*\)\r?$)/gm,
    (_, start: string, units: string, decimals: string) =>
      `${start}${units.padStart(3, "0")}${decimals}`,
  );

const constituents = baskets.flatMap(([file, basketId, priceColumn, changeColumn]) => {
  const records: Record<string, string>[] = parse(
    joinSplitPrices(
      readFileSync(new URL(`${file}.csv`, sourceDirectory), "utf8"),
    ),
    {
      columns: (headers: string[]) => headers.map((header) => header.trim()),
      // rows may leave out the empty last column
      relax_column_count_less: true,
      skip_empty_lines: true,
      trim: true,
    },
  );
  const keys = new Set<string>();
  return records.map((record, index) => {
    for (const column of ["Symbol", "Name", "Weighting", priceColumn, changeColumn]) {
      if (!(column in record)) {
        throw Error(`${file}.csv: missing column ${column}`);
      }
    }
    const ric = record.Symbol;
    const weighting = Number(record.Weighting);
    const price = record[priceColumn].replaceAll(",", "");
    if (!ric || !record.Name || !record.Weighting || !Number.isFinite(weighting) ||
      !Number.isFinite(parseFloat(price)) || keys.has(ric)) {
      throw Error(`${file}.csv: invalid or duplicate constituent at row ${index + 2}`);
    }
    keys.add(ric);
    return {
      basketId,
      change: record[changeColumn],
      description: record.Name,
      lastTrade: price,
      ric,
      ricBasketId: `${ric}-${basketId}`,
      side: "BUY",
      volume: record.Volume ?? "",
      weighting,
    };
  });
});

const { values } = parseArgs({ options: { check: { type: "boolean" } } });
// One row per line keeps the file short and its diffs readable
const rows = constituents.map(
  (row) =>
    `  {${Object.entries(row)
      .map(([name, value]) => `${JSON.stringify(name)}: ${JSON.stringify(value)}`)
      .join(", ")}}`,
);
const json = `[\n${rows.join(",\n")}\n]\n`;
if (values.check) {
  if (readFileSync(output, "utf8") !== json) {
    throw Error("Basket JSON is stale. Run npm run generate:basket-data");
  }
  console.log("Basket JSON matches server CSVs");
} else {
  writeFileSync(output, json);
  console.log(`Generated ${constituents.length} basket constituents from server CSVs`);
}
