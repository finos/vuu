import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../../playwright/fixtures";

const EXAMPLE = "DataEditing/TraderLimits/TraderLimits";

/**
 * The gallery loads css as strings, for components that inject their own, so
 * the page's stylesheet isn't applied. This is the layout it gives the table.
 */
const PAGE_LAYOUT = `
  .TraderLimits, .TraderLimits-main {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  .TraderLimits-table { flex: 1 1 0; min-height: 0; }
`;

const CSV_HEADER =
  "entity_id,metric,scope,period,warning,soft,hard,currency,effective_from,effective_to,owner";

const mountPage = async (
  mount: (story: string, props?: Record<string, unknown>) => Promise<unknown>,
  page: Page,
) => {
  await page.addStyleTag({ content: PAGE_LAYOUT });
  await mount(EXAMPLE);
};

const importDialog = (page: Page) => page.getByRole("dialog");

/** Opens the import dialog, from the toolbar, and chooses a file. */
const chooseCsv = async (page: Page, lines: string[]) => {
  await page
    .locator(".vuuEditableTableToolbar")
    .getByRole("button", { exact: true, name: "Import" })
    .click();
  await importDialog(page)
    .locator('input[type="file"]')
    .setInputFiles({
      name: "limits.csv",
      mimeType: "text/csv",
      buffer: Buffer.from([CSV_HEADER, ...lines].join("\n")),
    });
};

/** Imports one limit for DESK-EQD and makes it Active. */
const importActiveLimit = async (page: Page) => {
  await chooseCsv(page, [
    "DESK-EQD,Max order quantity,,Per order,800,900,1000,USD,,,",
  ]);
  await expect(importDialog(page)).toContainText("Upload completed");
  await importDialog(page)
    .getByRole("button", { exact: true, name: "Import" })
    .click();
  await expect(importDialog(page)).toHaveCount(0);
  await page.getByTestId("next-business-day").click();
  await expect(limitRow(page)).toContainText("Active");
};

const limitRow = (page: Page) =>
  page
    .getByRole("row")
    .filter({ has: page.locator('[data-field="entity_id"]') })
    .filter({ hasText: "DESK-EQD" });

const cell = (page: Page, column: string) =>
  limitRow(page).locator(`[data-field="${column}"]`);

const setValue = async (page: Page, column: string, value: string) => {
  const input = cell(page, column).getByRole("textbox");
  await input.fill(value);
  await input.press("Enter");
};

test.describe("Trader limits change descriptions", () => {
  test("show column labels, values styled apart, and a tooltip per column", async ({
    mount,
    page,
  }) => {
    await mountPage(mount, page);
    await importActiveLimit(page);

    await page.getByRole("radio", { name: "Edit" }).click();
    await setValue(page, "soft", "950");
    await setValue(page, "warning", "850");

    const editChange = cell(page, "editChange");
    await expect(editChange).toHaveText(
      "Warning changed to 850, Soft changed to 950",
    );
    await expect(editChange.locator(".ChangeCell-value")).toHaveText([
      "850",
      "950",
    ]);

    await editChange.locator(".ChangeCell").hover();
    await expect(page.locator(".ChangeCell-tooltip > div")).toHaveText([
      "Warning changed to 850",
      "Soft changed to 950",
    ]);

    await page.getByRole("button", { exact: true, name: "Save" }).click();
    await expect(page.getByRole("radio", { name: "View" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(cell(page, "change")).toHaveText(
      "Warning changed to 850, Soft changed to 950",
    );
  });

  test("an imported value with a comma is rejected", async ({
    mount,
    page,
  }) => {
    await mountPage(mount, page);
    await chooseCsv(page, [
      'DESK-EQD,Max order quantity,"Per order, large",Per order,800,900,1000,USD,,,',
    ]);
    // listed once, though reported for the column and for the row
    await expect(
      importDialog(page)
        .getByRole("listitem")
        .filter({ hasText: "Scope must not contain a comma" }),
    ).toHaveCount(1);
  });

  test("a Scope with a comma is rejected as it is entered", async ({
    mount,
    page,
  }) => {
    await mountPage(mount, page);
    await page.getByRole("radio", { name: "Edit" }).click();
    const scope = page
      .locator(".vuuInlineAddRow")
      .locator('[data-field="scope"]')
      .getByRole("textbox");
    await scope.fill("Per order, large");
    await scope.press("Enter");
    await expect(scope).toHaveAttribute("aria-invalid", "true");
    await page
      .locator(".vuuInlineAddRow")
      .locator('[data-field="scope"] .vuuTableInputCell-icon')
      .hover();
    await expect(page.getByRole("tooltip")).toHaveText(
      "Scope must not contain a comma",
    );
  });
});
