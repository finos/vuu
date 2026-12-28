import { defineConfig, devices } from "@playwright/test";

/**
 * Opens the built portal example, the files in dist_portal. There is no
 * server: see fixtures.ts. Build first, then run the project for that build:
 *
 *   npm run build:mf && npm run test:portal -- --project=sign-in
 *   npm run build:mf:local && npm run test:portal -- --project=local-data
 */
export default defineConfig({
  // The first page load runs the whole portal, which is slow on CI
  expect: { timeout: 15_000 },
  forbidOnly: !!process.env.CI,
  fullyParallel: true,
  outputDir: "../test-results/portal",
  projects: [
    { name: "sign-in", testMatch: "sign-in.playwright.test.ts" },
    { name: "local-data", testMatch: "local-data.playwright.test.ts" },
  ],
  reporter: "list",
  timeout: 60_000,
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://localhost:5001",
    serviceWorkers: "block",
    trace: "retain-on-failure",
  },
});
