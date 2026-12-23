import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../../playwright/fixtures";

const EXAMPLE = "DataEditing/EditableTable/FilterInEditMode";

const rowCount = (page: Page) =>
  page.getByRole("table").getAttribute("aria-rowcount").then(Number);

const chooseCurrency = (page: Page, currency: string) =>
  page.getByRole("radio", { name: currency }).click();

const startEditing = async (page: Page) => {
  await page.getByRole("radio", { name: "Edit" }).click();
  await expect(page.getByTestId("edit-table")).toContainClass(
    "vuuEditableTableContainer-edit",
  );
};

/** Row counts for All and GBP, ending with GBP chosen. */
const countRows = async (page: Page) => {
  await expect.poll(() => rowCount(page)).toBeGreaterThan(1);
  const all = await rowCount(page);
  await chooseCurrency(page, "GBP");
  await expect.poll(() => rowCount(page)).toBeLessThan(all);
  return { all, gbp: await rowCount(page) };
};

/** Opens the form for a new row, with GBP applied, and types U for currency. */
const suggestCurrencies = async (page: Page) => {
  await countRows(page);
  await page.getByRole("button", { name: "New" }).click();
  const currency = page
    .getByTestId("create-form")
    .getByRole("combobox", { name: "currency" });
  await currency.click();
  await currency.press("U");
};

test.describe("currency suggestions in the form for a new row", () => {
  test("inside a FilterProvider, include values the filter hides", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    await suggestCurrencies(page);
    await expect(page.getByRole("option", { name: "USD" })).toBeVisible();
  });

  test("inside a FilterProvider, include values a filter applied during the session hides", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    const { all } = await countRows(page);
    await chooseCurrency(page, "All");
    await expect.poll(() => rowCount(page)).toBe(all);
    await startEditing(page);
    await chooseCurrency(page, "GBP");
    await expect.poll(() => rowCount(page)).toBeLessThan(all);

    await page.getByRole("button", { name: "New" }).click();
    const currency = page
      .getByTestId("create-form")
      .getByRole("combobox", { name: "currency" });
    await currency.click();
    await currency.press("U");
    await expect(page.getByRole("option", { name: "USD" })).toBeVisible();
  });

  test("without a FilterProvider, are those of the filtered rows", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE, { filterProvider: false });
    await suggestCurrencies(page);
    // the request is answered from the GBP rows, none of which starts with U
    await page.waitForTimeout(300);
    await expect(page.getByRole("option", { name: "USD" })).toHaveCount(0);
  });
});

test.describe("filter in Edit mode", () => {
  test("inside a FilterProvider, the session holds every row and follows the filter", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    const { all, gbp } = await countRows(page);

    await startEditing(page);
    await expect.poll(() => rowCount(page)).toBe(gbp);

    await chooseCurrency(page, "All");
    await expect.poll(() => rowCount(page)).toBe(all);

    await chooseCurrency(page, "GBP");
    await expect.poll(() => rowCount(page)).toBe(gbp);
  });

  test("inside a FilterProvider, a session begun with no filter holds every row and follows the filter", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    const { all, gbp } = await countRows(page);
    await chooseCurrency(page, "All");
    await expect.poll(() => rowCount(page)).toBe(all);

    await startEditing(page);
    await expect.poll(() => rowCount(page)).toBe(all);

    await chooseCurrency(page, "GBP");
    await expect.poll(() => rowCount(page)).toBe(gbp);

    await chooseCurrency(page, "All");
    await expect.poll(() => rowCount(page)).toBe(all);
  });

  test("an edited row stays visible after the filter changes, until Cancel", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    // the data is random, so EUR and GBP can have the same number of rows
    const { all, gbp } = await countRows(page);
    await chooseCurrency(page, "All");
    await expect.poll(() => rowCount(page)).toBe(all);
    await chooseCurrency(page, "EUR");
    await expect.poll(() => rowCount(page)).toBeLessThan(all);
    const eur = await rowCount(page);
    await chooseCurrency(page, "GBP");
    await expect.poll(() => rowCount(page)).toBe(gbp);

    await startEditing(page);
    const firstRow = page.locator(".vuuTable-body").getByRole("row").first();
    const ric = (await firstRow.getByRole("cell").first().textContent()) ?? "";
    const currency = firstRow.getByRole("combobox", { name: "currency" });
    await currency.fill("USD");
    await currency.press("Enter");
    await expect(page.getByRole("button", { name: "Save" })).toBeEnabled();

    await chooseCurrency(page, "EUR");
    await expect.poll(() => rowCount(page)).toBe(eur + 1);
    const editedRic = page
      .locator(".vuuTable-body")
      .getByRole("cell", { exact: true, name: ric });
    await expect(editedRic).toHaveCount(1);

    await page.getByRole("button", { name: "Cancel" }).click();
    await page
      .getByTestId("confirm-discard")
      .getByRole("button", { name: "Confirm" })
      .click();
    await expect.poll(() => rowCount(page)).toBe(eur);
  });

  test("without a FilterProvider, the session keeps the rows it started with", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE, { filterProvider: false });
    const { gbp } = await countRows(page);

    await startEditing(page);
    await expect.poll(() => rowCount(page)).toBe(gbp);

    await chooseCurrency(page, "All");
    // the change reaches the source, not the session
    await page.waitForTimeout(200);
    expect(await rowCount(page)).toBe(gbp);
  });
});
