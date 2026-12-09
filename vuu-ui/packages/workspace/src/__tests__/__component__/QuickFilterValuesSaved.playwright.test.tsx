import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../playwright/fixtures";

const example = "VuuFeatures/FilterTableFeature/FilterTableFeatureInWorkspace";

const quickFilter = (page: Page, column: string) =>
  page.locator(`.vuuQuickFilters-filter[data-field="${column}"]`);

const addQuickFilterColumn = async (page: Page, column: string) => {
  await page
    .getByRole("button", { name: "Choose quick filter columns" })
    .click();
  const item = page.locator(`.vuuItemPickerListItem[data-name="${column}"]`);
  await item.hover();
  await item.locator(".vuuItemPickerListItem-action").click();
  await page.keyboard.press("Escape");
  await expect(quickFilter(page, column)).toBeVisible();
};

test.describe("FilterTable feature quick filter values", () => {
  test("are saved with the panel and applied when the workspace is reopened", async ({
    mount,
    page,
  }) => {
    await mount(example);
    await addQuickFilterColumn(page, "currency");
    const currency = quickFilter(page, "currency").getByRole("combobox");
    await currency.focus();
    await currency.press("ArrowDown");
    const option = page.getByRole("option").first();
    const value = await option.textContent();
    await option.click();
    await expect(quickFilter(page, "currency")).toHaveAttribute("data-set");

    await page.getByRole("button", { name: "Reload workspace" }).click();

    await expect(page.getByRole("row").nth(1)).toBeVisible();
    await expect(quickFilter(page, "currency")).toHaveAttribute("data-set");
    await expect(
      quickFilter(page, "currency").getByRole("combobox"),
    ).toHaveValue(value ?? "");
    const currencies = page.locator('.vuuTableCell[data-field="currency"]');
    await expect
      .poll(async () => [...new Set(await currencies.allTextContents())])
      .toEqual([value]);
  });
});
