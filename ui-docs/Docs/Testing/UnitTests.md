# Unit tests

A unit test calls a function and checks what it returns. It needs no browser and runs in milliseconds, so use [Vitest](https://vitest.dev) for logic, and keep [component tests](https://finos.github.io/vuu/ui-docs/Docs/Testing/ComponentTests.md) for what appears on screen.

## Move the logic out of the component

A filter, a calculation or a conversion is easiest to test as a function of its own. The currency buttons in [Component tests](https://finos.github.io/vuu/ui-docs/Docs/Testing/ComponentTests.md) use this one:

```ts
import type { DataSourceFilter } from "@vuu-ui/vuu-data-types";

export const currencyFilter = (currency: string): DataSourceFilter => ({
  filter: currency === "All" ? "" : `currency = "${currency}"`,
});
```

The unit tests cover each case:

```ts
import { describe, expect, it } from "vitest";
import { currencyFilter } from "./currency-filter";

describe("currencyFilter", () => {
  it("filters by the currency", () => {
    expect(currencyFilter("GBP")).toEqual({ filter: 'currency = "GBP"' });
  });

  it("clears the filter for All", () => {
    expect(currencyFilter("All")).toEqual({ filter: "" });
  });
});
```

The component test then only has to show that the buttons are connected to the table.

## Test with a data source

Those tests would pass even if the filter had a spelling mistake that Vuu doesn't understand. To check that a filter, sort or grouping does what you mean, give it to an `ArrayDataSource` with a few rows. It parses the filter and applies it, with no component and no server:

```ts
import { ArrayDataSource } from "@vuu-ui/vuu-data-local";
import { metadataKeys, Range } from "@vuu-ui/vuu-utils";
import { expect, it, vi } from "vitest";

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
```

- A data source sends rows to the function you pass to `subscribe`, as it does to a `Table`. The `range` says which rows you want.
- Rows are sent on the next animation frame, so `vi.waitFor` tries again until they arrive. Vitest needs `environment: "happy-dom"` (or `"jsdom"`) in its configuration for this, because Node has no animation frames.
- `metadataKeys.KEY` is the position of the key in a row. Your own columns come after the metadata. See [The data source](https://finos.github.io/vuu/ui-docs/Docs/DataSources/TheDataSource.md).

## In the Vuu repository

Put a unit test in its package's `test` folder, with a name ending `.test.ts`. Keep Vitest for logic: a test that needs to draw something belongs in a [component test](https://finos.github.io/vuu/ui-docs/Docs/Testing/ComponentTests.md#in-the-vuu-repository).

Run them all from the `vuu-ui` folder:

```bash
npm run test:vite
```

Or only those in one package, running again as you edit:

```bash
npx vitest packages/vuu-utils
```
