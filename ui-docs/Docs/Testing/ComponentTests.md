# Component tests

A component test opens one component in a real browser, uses it as a user would, and checks what it shows. The component gets its data from the [test modules](https://finos.github.io/vuu/ui-docs/Docs/DataSources/LocalDevelopment.md), so no Vuu server is needed.

This component filters a table by currency:

```tsx
const Instruments = () => {
  const { VuuDataSource } = useData();
  const [currency, setCurrency] = useState("All");

  const dataSource = useMemo(
    () =>
      new VuuDataSource({ columns: ["ric", "currency", "exchange"], table }),
    [VuuDataSource],
  );

  const selectCurrency = (value: string) => {
    setCurrency(value);
    dataSource.filter = currencyFilter(value);
  };

  return (
    <>
      <ToggleButtonGroup
        aria-label="Currency"
        onChange={(e) => selectCurrency(e.currentTarget.value)}
        value={currency}
      >
        {["All", "EUR", "GBP", "USD"].map((value) => (
          <ToggleButton key={value} value={value}>
            {value}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <Table config={config} dataSource={dataSource} height={240} width={420} />
    </>
  );
};

export const InstrumentsByCurrency = () => (
  <LocalDataSourceProvider>
    <Instruments />
  </LocalDataSourceProvider>
);
```

`Instruments` takes its data source from `useData()`, so it doesn't know whether the data is local. That is what makes it easy to test.

## In your application

Install Playwright and the Vuu helpers:

```bash
npm install --save-dev @playwright/test @vuu-ui/vuu-playwright-helpers @vuu-ui/vuu-data-test
```

```bash
npx playwright install
```

Add a page to your development server that shows one component, chosen by name in the URL. Give it the same provider and style sheets as your application:

```tsx
// src/test-page.tsx, loaded by test-page.html
import { SaltProviderNext } from "@salt-ds/core";
import { LocalDataSourceProvider } from "@vuu-ui/vuu-data-test";
import type { ComponentType } from "react";
import { createRoot } from "react-dom/client";
import { Instruments } from "./Instruments";
import "@vuu-ui/vuu-icons/index.css";
import "@vuu-ui/vuu-theme/index.css";

const components: Record<string, ComponentType> = { Instruments };

const name = new URLSearchParams(location.search).get("component") ?? "";
const Component = components[name];

createRoot(document.getElementById("root") as HTMLElement).render(
  <SaltProviderNext density="high" mode="light" theme="vuu-theme">
    <LocalDataSourceProvider>
      <Component />
    </LocalDataSourceProvider>
  </SaltProviderNext>,
);
```

Then tell Playwright how to start the server. Use your own command and port:

```ts
// playwright.config.ts
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  use: { baseURL: "http://localhost:5173" },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:5173/test-page.html",
    reuseExistingServer: !process.env.CI,
  },
});
```

A test opens the page, then works with the component:

```ts
import { expect, test } from "@playwright/test";
import { PwTable } from "@vuu-ui/vuu-playwright-helpers";

test("shows only instruments in the selected currency", async ({ page }) => {
  await page.goto("/test-page.html?component=Instruments");
  const table = new PwTable(page);
  await table.dataLoaded;

  await page.getByRole("radio", { name: "GBP" }).click();

  await expect
    .poll(async () => new Set(await table.columnValues("currency")))
    .toEqual(new Set(["GBP"]));
});
```

If the tests run against a production build of the page, load the test modules with `import()`. See [In a production build](https://finos.github.io/vuu/ui-docs/Docs/DataSources/LocalDevelopment.md#in-a-production-build).

## Tests that don't fail at random

- **Wait for the result, not for a time.** Rows arrive after the component is drawn, and change again after a filter or sort. `await expect(locator).toHaveText(…)` and `expect.poll(…)` try again until they pass. A plain `expect(await …)` looks once.
- **Wait for the first rows.** `await table.dataLoaded` waits until the table has some.
- **Find things as a user would**, by role and name. An `aria-label` on a control helps both the test and people who use a screen reader.
- **Expect only the rows on screen.** A `Table` draws the rows in view and a few more. Use `rowCount()` for the total, and `scrollDown()` to reach the others.
- **Give the table a size**, as the example does, so that the same rows are in view on every computer.

## In the Vuu repository

Vuu's own component tests use the showcase examples, so there is no test page to write. The `mount` fixture opens an example by its id: the path of its file under `showcase/src/examples`, without `.examples.tsx`, then the name of the export.

```tsx
import { PwTable } from "@vuu-ui/vuu-playwright-helpers";
import { expect, test } from "../../../../../playwright/fixtures";

test("shows only instruments in the selected currency", async ({
  mount,
  page,
}) => {
  await mount("Docs/Testing/01-ComponentTests/InstrumentsByCurrency");
  const table = new PwTable(page);
  await table.dataLoaded;

  await page.getByRole("radio", { name: "GBP" }).click();

  await expect
    .poll(async () => new Set(await table.columnValues("currency")))
    .toEqual(new Set(["GBP"]));
});
```

- Put the test in the component's package, in `src/__tests__/__component__/`, with a name ending `.playwright.test.tsx`.
- `mount` takes props for the example as a second argument. They must be plain data: a function can't be sent to the browser.
- The example is shown in the Vuu theme, in light mode at high density, in a space 1600 by 900 pixels.
- If you move or rename an example, change its id in the tests that use it. An unknown id fails the test.

Run the tests from the `vuu-ui` folder. Build the worker once first, in a new clone:

```bash
npm run build:worker
```

```bash
npm run test:playwright:components
```

To run some of them, add part of the file name:

```bash
npm run test:playwright:components -- Table-selection
```

This runs them in Chromium. A pull request runs them in Firefox and WebKit too, so try those if a test passes for you and fails there:

```bash
npx playwright test --project=components-webkit Table-selection
```

Playwright starts the page the tests use, on port 3100, unless something is already running there. If your changes seem to have no effect, look for one left running from another copy of the repository.
