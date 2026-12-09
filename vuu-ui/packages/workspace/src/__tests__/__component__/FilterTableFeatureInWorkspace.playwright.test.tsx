import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../playwright/fixtures";

const example = "VuuFeatures/FilterTableFeature/FilterTableFeatureInWorkspace";

const firstCell = (page: Page) =>
  page.getByRole("row").nth(1).getByRole("cell").first();

const sortDescendingByRic = async (page: Page) => {
  const header = page.getByRole("columnheader", { name: "ric column header" });
  // Click the label, not the centre, where the column menu button is.
  await header.click({ position: { x: 10, y: 10 } });
  await expect(firstCell(page)).toHaveText("AAOO L");
  await header.click({ position: { x: 10, y: 10 } });
  await expect(firstCell(page)).toHaveText("NNZZ AT");
};

test.describe("FilterTable feature in a workspace panel", () => {
  test("renders the table below the filter bar", async ({ mount, page }) => {
    await mount(example);
    await expect(firstCell(page)).toHaveText("AAOO L");
    await expect(
      page.getByRole("columnheader", { name: "ric column header" }),
    ).toBeVisible();
  });

  test("restores the sort when the workspace is reopened", async ({
    mount,
    page,
  }) => {
    await mount(example);
    await sortDescendingByRic(page);
    await page.getByRole("button", { name: "Reload workspace" }).click();
    await expect(firstCell(page)).toHaveText("NNZZ AT");
  });

  test("reopens unsorted when nothing was changed", async ({ mount, page }) => {
    await mount(example);
    await expect(firstCell(page)).toHaveText("AAOO L");
    await page.getByRole("button", { name: "Reload workspace" }).click();
    await expect(firstCell(page)).toHaveText("AAOO L");
  });
});
