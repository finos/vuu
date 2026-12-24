import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../../playwright/fixtures";

const EXAMPLE = "DataEditing/TraderLimits/TraderLimitsWithFilters";

/**
 * The gallery loads css as strings, for components that inject their own, so
 * the page's stylesheet isn't applied. This is the layout it gives the table.
 */
const PAGE_LAYOUT = `
  .TraderLimits { display: flex; height: 100%; }
  .TraderLimits-main {
    display: flex;
    flex: 1 1 0;
    flex-direction: column;
    min-width: 0;
  }
  .TraderLimits-table { flex: 1 1 0; min-height: 0; }
`;

const rowCount = (page: Page) =>
  page.getByRole("table").getAttribute("aria-rowcount").then(Number);

const openFilters = (page: Page) =>
  page.locator(".vuuFilterToggleButton").click();

/** Picks a value in the filter for a column, by the filter's label. */
const chooseFilterValue = async (page: Page, label: string, value: string) => {
  await page
    .locator(".saltFormField", { hasText: label })
    .getByRole("combobox")
    .click();
  await page.getByRole("option", { name: value, exact: true }).click();
};

const startEditing = async (page: Page) => {
  await page.getByRole("radio", { name: "Edit" }).click();
  await expect(page.getByRole("button", { name: "Cancel" })).toBeVisible();
};

test.describe("Trader limits, with filters", () => {
  test("starts with the seeded limits", async ({ mount, page }) => {
    await page.addStyleTag({ content: PAGE_LAYOUT });
    await mount(EXAMPLE);
    await expect(page.getByText("1,000", { exact: true })).toBeVisible();
  });

  test("the edit session, with its own columns, follows a filter on its columns", async ({
    mount,
    page,
  }) => {
    await page.addStyleTag({ content: PAGE_LAYOUT });
    await mount(EXAMPLE);
    await expect.poll(() => rowCount(page)).toBeGreaterThan(1000);
    const all = await rowCount(page);

    await openFilters(page);
    await chooseFilterValue(page, "Period", "Daily");
    await expect.poll(() => rowCount(page)).toBeLessThan(all);
    const daily = await rowCount(page);

    // Edit mode adds the inline add row
    await startEditing(page);
    await expect.poll(() => rowCount(page)).toBe(daily + 1);

    await chooseFilterValue(page, "Ccy", "GBP");
    await expect.poll(() => rowCount(page)).toBeLessThan(daily);
  });
});
