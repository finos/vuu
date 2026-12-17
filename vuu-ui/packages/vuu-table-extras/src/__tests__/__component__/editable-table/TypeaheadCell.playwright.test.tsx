import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../../playwright/fixtures";

const EXAMPLE = "DataEditing/EditableTable/TypeaheadEditors";

const cell = (page: Page, row: number, column: string) =>
  page.locator(
    `[role="row"][aria-rowindex="${row + 1}"] [data-field="${column}"]`,
  );

const input = (page: Page, row: number, column: string) =>
  cell(page, row, column).getByRole("combobox");

const startEditing = async (page: Page) => {
  await page.getByRole("radio", { name: "Edit" }).click();
  await expect(input(page, 1, "currency")).toBeVisible();
};

/** A currency other than the one in the row */
const otherCurrency = async (page: Page, row: number) =>
  (await input(page, row, "currency").inputValue()) === "USD" ? "EUR" : "USD";

test.describe("TypeaheadCell", () => {
  test.beforeEach(async ({ mount, page }) => {
    await mount(EXAMPLE);
    await startEditing(page);
  });

  test("a click focuses the cell, typing starts editing and suggests values of the column", async ({
    page,
  }) => {
    await cell(page, 1, "currency").click();
    await expect(cell(page, 1, "currency")).toBeFocused();
    await expect(page.getByRole("listbox")).toHaveCount(0);

    await page.keyboard.type("G");
    await expect(input(page, 1, "currency")).toBeFocused();
    await expect(input(page, 1, "currency")).toHaveValue("G");
    await expect(page.getByRole("option", { name: "GBP" })).toBeVisible();
    await expect(page.getByRole("option", { name: "GBX" })).toBeVisible();
  });

  test("Enter commits the highlighted suggestion and moves focus down a row", async ({
    page,
  }) => {
    const currency = await otherCurrency(page, 1);
    await cell(page, 1, "currency").click();
    await page.keyboard.type(currency);
    await expect(page.getByRole("option", { name: currency })).toBeVisible();
    await page.keyboard.press("Enter");

    await expect(input(page, 1, "currency")).toHaveValue(currency);
    await expect(cell(page, 2, "currency")).toBeFocused();
    await expect(page.getByRole("listbox")).toHaveCount(0);
  });

  test("a click on a suggestion commits it and moves focus down a row", async ({
    page,
  }) => {
    const currency = await otherCurrency(page, 1);
    await cell(page, 1, "currency").click();
    await page.keyboard.type(currency.slice(0, 1));
    await page.getByRole("option", { name: currency }).click();

    await expect(input(page, 1, "currency")).toHaveValue(currency);
    await expect(cell(page, 2, "currency")).toBeFocused();
    await expect(page.getByRole("listbox")).toHaveCount(0);
  });

  test("text that is not a value of the column is not committed, Escape restores the value", async ({
    page,
  }) => {
    const before = await input(page, 1, "currency").inputValue();
    await cell(page, 1, "currency").click();
    await page.keyboard.type("XYZ");
    await page.keyboard.press("Enter");

    await expect(input(page, 1, "currency")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(input(page, 1, "currency")).toBeFocused();
    await expect(input(page, 1, "currency")).toHaveValue("XYZ");

    await page.keyboard.press("Escape");
    await expect(input(page, 1, "currency")).toHaveValue(before);
    await expect(cell(page, 1, "currency")).toBeFocused();
  });

  test("Escape closes the list and keeps the text; text in another case is committed in the column's case", async ({
    page,
  }) => {
    const currency = await otherCurrency(page, 1);
    await cell(page, 1, "currency").click();
    await page.keyboard.type(currency.toLowerCase());
    await expect(page.getByRole("option", { name: currency })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("listbox")).toHaveCount(0);
    await expect(input(page, 1, "currency")).toBeFocused();
    await expect(input(page, 1, "currency")).toHaveValue(
      currency.toLowerCase(),
    );

    await page.keyboard.press("Enter");
    await expect(input(page, 1, "currency")).toHaveValue(currency);
    await expect(cell(page, 2, "currency")).toBeFocused();
  });

  test("with allowFreeText, text that is not a value of the column is committed", async ({
    page,
  }) => {
    await cell(page, 1, "exchange").click();
    await page.keyboard.type("ZZZ");
    await page.keyboard.press("Enter");

    await expect(input(page, 1, "exchange")).toHaveValue("ZZZ");
    await expect(cell(page, 2, "exchange")).toBeFocused();
  });

  test("ArrowDown and ArrowUp move through the suggestions, not the table", async ({
    page,
  }) => {
    await cell(page, 1, "currency").click();
    await page.keyboard.type("G");
    await expect(page.getByRole("option", { name: "GBX" })).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");

    await expect(input(page, 1, "currency")).toHaveValue("GBX");
  });
});

test.describe("TypeaheadCell with minCharacterCountToTriggerSuggestions 0", () => {
  test.beforeEach(async ({ mount, page }) => {
    await mount(EXAMPLE);
    await startEditing(page);
  });

  test("shows a caret, as a dropdown does", async ({ page }) => {
    await expect(
      cell(page, 1, "currency").locator(".vuuTableTypeaheadCell-caret"),
    ).toBeVisible();
    await expect(
      cell(page, 1, "exchange").locator(".vuuTableTypeaheadCell-caret"),
    ).toHaveCount(0);
  });

  test("Enter lists every value with the current one highlighted; Enter keeps it", async ({
    page,
  }) => {
    const before = await input(page, 1, "currency").inputValue();
    await cell(page, 1, "currency").click();
    await page.keyboard.press("Enter");

    for (const currency of ["CAD", "EUR", "GBP", "GBX", "USD"]) {
      await expect(page.getByRole("option", { name: currency })).toBeVisible();
    }
    const activeId = await input(page, 1, "currency").getAttribute(
      "aria-activedescendant",
    );
    await expect(page.locator(`[id="${activeId}"]`)).toHaveText(before);

    await page.keyboard.press("Enter");
    await expect(page.getByRole("listbox")).toHaveCount(0);
    await expect(input(page, 1, "currency")).toHaveValue(before);
    await expect(cell(page, 1, "currency")).toBeFocused();
  });

  test("a double-click lists every value; a click on one commits it", async ({
    page,
  }) => {
    const currency = await otherCurrency(page, 1);
    await cell(page, 1, "currency").dblclick();
    await expect(page.getByRole("option", { name: "CAD" })).toBeVisible();
    await page.getByRole("option", { name: currency }).click();

    await expect(input(page, 1, "currency")).toHaveValue(currency);
    await expect(cell(page, 2, "currency")).toBeFocused();
  });

  test("text typed narrows the values listed", async ({ page }) => {
    await cell(page, 1, "currency").click();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("option", { name: "CAD" })).toBeVisible();

    await page.keyboard.press("Backspace");
    await page.keyboard.type("G");
    await expect(page.getByRole("option", { name: "GBP" })).toBeVisible();
    await expect(page.getByRole("option", { name: "CAD" })).toHaveCount(0);
  });
});

test.describe("TypeaheadCell inside a FilterProvider", () => {
  test("suggests values the filter hides", async ({ mount, page }) => {
    await mount("DataEditing/EditableTable/FilterInEditMode");
    await page.getByRole("radio", { name: "GBP" }).click();
    await expect(cell(page, 1, "currency")).toHaveText("GBP");
    await startEditing(page);
    await expect(input(page, 1, "currency")).toHaveValue("GBP");

    await cell(page, 1, "currency").click();
    await page.keyboard.type("U");
    await expect(page.getByRole("option", { name: "USD" })).toBeVisible();
  });
});
