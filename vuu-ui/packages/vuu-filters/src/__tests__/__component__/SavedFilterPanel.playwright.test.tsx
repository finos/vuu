import { expect, test } from "../../../../../playwright/fixtures";

test.describe("SavedFilterPanel", () => {
  test("pill menu offers Rename and Delete by default", async ({
    mount,
    page,
  }) => {
    await mount(
      "Filtering/SavedFilters/SavedFilterPanel/SavedFilterPanelOneFilter",
    );
    await page
      .getByRole("button", { name: "Test Filter" })
      .click({ button: "right" });

    await expect(page.getByRole("menuitem")).toHaveText(["Rename", "Delete"]);
  });

  test("a filter can be deleted where renaming is not allowed", async ({
    mount,
    page,
  }) => {
    await mount(
      "Filtering/SavedFilters/SavedFilterPanel/SavedFilterPanelWithoutRename",
    );
    const pill = page.getByRole("button", { name: "Test Filter" });
    await pill.click({ button: "right" });

    await expect(page.getByRole("menuitem")).toHaveText(["Delete"]);

    await page.getByRole("menuitem", { name: "Delete" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator(".vuuFilterDisplay-value")).toHaveText("> 500");
    await dialog.getByRole("button", { name: "Confirm" }).click();
    await expect(pill).toHaveCount(0);
  });

  test("pill tooltip shows the operator of each clause, except =", async ({
    mount,
    page,
  }) => {
    await mount(
      "Filtering/SavedFilters/SavedFilterPanel/SavedFilterPanelFiveFiltersCustomStyles",
    );
    const values = page.locator(".vuuFilterDisplay-value");

    await page.getByRole("button", { name: "Test Filter 4" }).hover();
    await expect(values).toHaveText(["> 2000", "> 1000"]);

    await page.getByRole("button", { name: "Test Filter 3" }).hover();
    await expect(values).toHaveText(["GBP", "NASDAQ"]);
  });
});

test.describe("FilterToggleButton", () => {
  test("popup shows the operator of each clause, except =", async ({
    mount,
    page,
  }) => {
    await mount(
      "Filtering/FilterPanels/FilterToggleButton/WithMultipleFilterClauses",
    );
    await page.locator(".vuuFilterToggleButton").first().hover();

    const values = page.locator(".vuuFilterDisplay-value");
    await expect(values.nth(0)).toHaveText("GBP");
    await expect(values.nth(1)).toHaveText("XLON");
    await expect(values.nth(2)).toHaveText("> 1000");
  });
});
