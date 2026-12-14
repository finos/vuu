import type { DataSourceFilter } from "@vuu-ui/vuu-data-types";

/** The data source filter for a currency, or no filter for "All". */
export const currencyFilter = (currency: string): DataSourceFilter => ({
  filter: currency === "All" ? "" : `currency = "${currency}"`,
});
