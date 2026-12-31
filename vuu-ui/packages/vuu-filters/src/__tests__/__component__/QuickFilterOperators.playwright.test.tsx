import { expect, type Page, test } from "../../../../../playwright/fixtures";

const EXAMPLE = "Filtering/FilterBar/QuickFilters/QuickNumericFilters";

// The operator picker takes its accessible name from the field label
const operatorPicker = (page: Page, column: string) =>
  page.getByRole("combobox", { name: column, exact: true });

test.describe("QuickFilters operator picker", () => {
  for (const column of ["lotSize", "price", "notional", "weight"]) {
    test(`numeric column ${column} has an operator picker`, async ({
      mount,
      page,
    }) => {
      await mount(EXAMPLE);
      await expect(operatorPicker(page, column)).toHaveText("=");
    });
  }

  test("a scaled decimal column offers the numeric operators", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    const picker = operatorPicker(page, "notional");
    await picker.click();
    await expect(page.getByRole("option")).toHaveText([
      "=",
      "!=",
      ">",
      ">=",
      "<",
      "<=",
    ]);
    await page.getByRole("option", { name: ">=", exact: true }).click();
    await expect(picker).toHaveText(">=");
  });
});
