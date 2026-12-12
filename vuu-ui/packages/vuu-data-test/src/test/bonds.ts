import type { TableSchema } from "@vuu-ui/vuu-data-types";
import type { VuuRowDataItemType } from "@vuu-ui/vuu-protocol-types";

/**
 * A corporate bond inventory, with the many columns of a real trading
 * grid: reference data, ratings, prices, risk and position.
 */
export const bondsColumns: TableSchema["columns"] = [
  { name: "isin", serverDataType: "string" },
  { name: "ticker", serverDataType: "string" },
  { name: "issuer", serverDataType: "string" },
  { name: "description", serverDataType: "string" },
  { name: "currency", serverDataType: "string" },
  { name: "country", serverDataType: "string" },
  { name: "sector", serverDataType: "string" },
  { name: "industry", serverDataType: "string" },
  { name: "seniority", serverDataType: "string" },
  { name: "couponType", serverDataType: "string" },
  { name: "coupon", serverDataType: "double" },
  { name: "couponFrequency", serverDataType: "int" },
  { name: "issueDate", serverDataType: "string" },
  { name: "maturityDate", serverDataType: "string" },
  { name: "yearsToMaturity", serverDataType: "double" },
  { name: "amountOutstanding", serverDataType: "long" },
  { name: "minPiece", serverDataType: "int" },
  { name: "spRating", serverDataType: "string" },
  { name: "moodysRating", serverDataType: "string" },
  { name: "fitchRating", serverDataType: "string" },
  { name: "callable", serverDataType: "boolean" },
  { name: "greenBond", serverDataType: "boolean" },
  { name: "benchmark", serverDataType: "string" },
  { name: "bidPrice", serverDataType: "double" },
  { name: "askPrice", serverDataType: "double" },
  { name: "midPrice", serverDataType: "double" },
  { name: "bidYield", serverDataType: "double" },
  { name: "askYield", serverDataType: "double" },
  { name: "midYield", serverDataType: "double" },
  { name: "benchmarkSpread", serverDataType: "double" },
  { name: "zSpread", serverDataType: "double" },
  { name: "oas", serverDataType: "double" },
  { name: "modifiedDuration", serverDataType: "double" },
  { name: "convexity", serverDataType: "double" },
  { name: "dv01", serverDataType: "double" },
  { name: "accruedInterest", serverDataType: "double" },
  { name: "lastPrice", serverDataType: "double" },
  { name: "lastSize", serverDataType: "long" },
  { name: "priceChange", serverDataType: "double" },
  { name: "volume", serverDataType: "long" },
  { name: "position", serverDataType: "long" },
  { name: "marketValue", serverDataType: "double" },
  { name: "pnl", serverDataType: "double" },
  { name: "book", serverDataType: "string" },
  { name: "trader", serverDataType: "string" },
  { name: "desk", serverDataType: "string" },
];

// [issuer, ticker, country, currency, sector, industry]
const issuers: [string, string, string, string, string, string][] = [
  ["Northwind Energy", "NWE", "US", "USD", "Energy", "Oil & Gas"],
  ["Contoso Bank", "CTB", "GB", "GBP", "Financials", "Banks"],
  ["Fabrikam Motors", "FBM", "DE", "EUR", "Consumer", "Automobiles"],
  ["Tailspin Air", "TSA", "US", "USD", "Industrials", "Airlines"],
  ["Litware Telecom", "LWT", "FR", "EUR", "Communications", "Telecoms"],
  ["Adatum Pharma", "ADP", "CH", "CHF", "Health Care", "Pharmaceuticals"],
  ["Woodgrove Utilities", "WGU", "GB", "GBP", "Utilities", "Electric"],
  ["Proseware Software", "PSW", "US", "USD", "Technology", "Software"],
  ["Lucerne Insurance", "LCI", "CH", "EUR", "Financials", "Insurance"],
  ["Coho Foods", "COF", "NL", "EUR", "Consumer", "Food & Beverage"],
  ["Alpine Mining", "ALM", "AU", "AUD", "Materials", "Metals & Mining"],
  ["Margie Retail", "MGR", "US", "USD", "Consumer", "Retail"],
  ["Blue Yonder Rail", "BYR", "DE", "EUR", "Industrials", "Transport"],
  ["Trey Real Estate", "TRE", "SE", "EUR", "Real Estate", "REITs"],
  ["Wide World Chemicals", "WWC", "JP", "JPY", "Materials", "Chemicals"],
  ["Humongous Media", "HMM", "US", "USD", "Communications", "Media"],
];

const ratings = [
  ["AAA", "Aaa", "AAA"],
  ["AA+", "Aa1", "AA+"],
  ["AA", "Aa2", "AA"],
  ["A+", "A1", "A+"],
  ["A", "A2", "A"],
  ["A-", "A3", "A-"],
  ["BBB+", "Baa1", "BBB+"],
  ["BBB", "Baa2", "BBB"],
  ["BBB-", "Baa3", "BBB-"],
  ["BB+", "Ba1", "BB+"],
  ["BB", "Ba2", "BB"],
];

const seniorities = ["Senior Secured", "Senior Unsecured", "Subordinated"];
const couponTypes = ["Fixed", "Fixed", "Fixed", "Floating", "Step-up"];
const benchmarks: Record<string, string> = {
  AUD: "ACGB",
  CHF: "SWISS",
  EUR: "DBR",
  GBP: "UKT",
  JPY: "JGB",
  USD: "UST",
};
const books = ["IG-CREDIT", "HY-CREDIT", "EM-CREDIT", "FLOW-RATES"];
const traders = ["A. Novak", "B. Okafor", "C. Lindqvist", "D. Mehta"];
const desks = ["Credit Trading", "Credit Trading", "EM Desk", "Rates"];

/** A deterministic pseudo random sequence, so the rows are always the same. */
const randomSequence = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const round = (value: number, decimals: number) =>
  Math.round(value * 10 ** decimals) / 10 ** decimals;

const isoDate = (year: number, month: number, day: number) =>
  `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

/** `count` bonds, the same each time. */
export const bondsRows = (count: number): VuuRowDataItemType[][] => {
  const random = randomSequence(2026);
  const pick = <T>(items: readonly T[]) =>
    items[Math.floor(random() * items.length)];

  return Array.from({ length: count }, (_, i) => {
    const [issuer, ticker, country, currency, sector, industry] =
      issuers[i % issuers.length];
    const [spRating, moodysRating, fitchRating] = pick(ratings);
    const ratingIndex = ratings.findIndex(([sp]) => sp === spRating);
    const coupon = round(1 + random() * 6 + ratingIndex * 0.15, 3);
    const issueYear = 2014 + Math.floor(random() * 11);
    const term = pick([3, 5, 7, 10, 12, 15, 20, 30]);
    const maturityYear = issueYear + term;
    const month = 1 + Math.floor(random() * 12);
    const day = 1 + Math.floor(random() * 28);
    const yearsToMaturity = round(maturityYear - 2026 + month / 12, 2);
    const midYield = round(
      2.5 + ratingIndex * 0.3 + yearsToMaturity * 0.04 + random() * 0.5,
      3,
    );
    const midPrice = round(
      100 + (coupon - midYield) * Math.min(yearsToMaturity, 12) * 0.85,
      3,
    );
    const halfSpread = round(0.05 + random() * 0.2, 3);
    const modifiedDuration = round(
      Math.max(0.5, yearsToMaturity * (0.78 + random() * 0.12)),
      2,
    );
    const benchmarkSpread = round(40 + ratingIndex * 22 + random() * 30, 1);
    const position = Math.round((random() - 0.3) * 50) * 1_000_000;
    const lastPrice = round(midPrice + (random() - 0.5) * halfSpread, 3);
    const priceChange = round((random() - 0.5) * 0.8, 3);
    const deskIndex = Math.floor(random() * books.length);

    return [
      `${country}${String(100000000 + i * 7919).slice(0, 9)}${i % 10}`,
      `${ticker} ${coupon.toFixed(3)} ${maturityYear}`,
      issuer,
      `${issuer} ${coupon.toFixed(3)}% ${isoDate(maturityYear, month, day)}`,
      currency,
      country,
      sector,
      industry,
      pick(seniorities),
      pick(couponTypes),
      coupon,
      pick([1, 2, 2, 4]),
      isoDate(issueYear, month, day),
      isoDate(maturityYear, month, day),
      yearsToMaturity,
      Math.round(250 + random() * 2750) * 1_000_000,
      pick([1000, 100000, 200000]),
      spRating,
      moodysRating,
      fitchRating,
      random() < 0.3,
      random() < 0.15,
      `${benchmarks[currency]} ${maturityYear}`,
      round(midPrice - halfSpread, 3),
      round(midPrice + halfSpread, 3),
      midPrice,
      round(midYield + halfSpread * 0.08, 3),
      round(midYield - halfSpread * 0.08, 3),
      midYield,
      benchmarkSpread,
      round(benchmarkSpread + 5 + random() * 10, 1),
      round(benchmarkSpread - random() * 15, 1),
      modifiedDuration,
      round(modifiedDuration ** 2 / 100 + random() * 0.2, 3),
      round((modifiedDuration * midPrice) / 10000, 4),
      round(coupon * (random() * 0.5), 4),
      lastPrice,
      Math.round(1 + random() * 20) * 250_000,
      priceChange,
      Math.round(random() * 150) * 1_000_000,
      position,
      round((position * midPrice) / 100, 2),
      round(position * priceChange * 0.01, 2),
      books[deskIndex],
      traders[deskIndex],
      desks[deskIndex],
    ];
  });
};
