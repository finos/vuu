import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../playwright/fixtures";

const example = "VuuFeatures/FilterTableFeature/FilterTableFeatureInWorkspace";

const filterBar = (page: Page) => page.locator(".vuuFilterBar");
const footer = (page: Page) => page.locator(".vuuTableFooter");

const toggleSetting = async (page: Page, name: string) => {
  await page.getByRole("button", { name: "Panel settings" }).click();
  await page.getByRole("menuitemcheckbox", { name }).click();
};

test.describe("FilterTable feature panel settings", () => {
  test("shows the filter bar and footer by default", async ({
    mount,
    page,
  }) => {
    await mount(example);
    await expect(filterBar(page)).toBeVisible();
    await expect(footer(page)).toBeVisible();
    await page.getByRole("button", { name: "Panel settings" }).click();
    await expect(
      page.getByRole("menuitemcheckbox", { name: "Show filter bar" }),
    ).toHaveAttribute("aria-checked", "true");
    await expect(
      page.getByRole("menuitemcheckbox", { name: "Show footer" }),
    ).toHaveAttribute("aria-checked", "true");
  });

  test("hides the filter bar and footer, and keeps them hidden when the workspace is reopened", async ({
    mount,
    page,
  }) => {
    await mount(example);
    await toggleSetting(page, "Show filter bar");
    await toggleSetting(page, "Show footer");
    await expect(filterBar(page)).toBeHidden();
    await expect(footer(page)).toBeHidden();

    await page.getByRole("button", { name: "Reload workspace" }).click();
    await expect(page.getByRole("row").nth(1)).toBeVisible();
    await expect(filterBar(page)).toBeHidden();
    await expect(footer(page)).toBeHidden();
  });

  test("while the filter bar is hidden, a button counts the filters applied and shows the bar", async ({
    mount,
    page,
  }) => {
    await mount(example);
    const search = page.getByRole("textbox", { name: "Search" });
    await search.fill("AAOO");
    await search.press("Enter");

    await toggleSetting(page, "Show filter bar");
    const filterCount = page.getByRole("button", {
      name: "1 filter applied, show the filter bar",
    });
    await expect(filterCount).toBeVisible();

    await filterCount.click();
    await expect(filterBar(page)).toBeVisible();
    await expect(filterCount).toBeHidden();
    await expect(search).toHaveValue("AAOO");
  });

  test("shows no filter count while no filter is applied", async ({
    mount,
    page,
  }) => {
    await mount(example);
    await toggleSetting(page, "Show filter bar");
    await expect(filterBar(page)).toBeHidden();
    await expect(
      page.getByRole("button", { name: /filters? applied/ }),
    ).toHaveCount(0);
  });
});
