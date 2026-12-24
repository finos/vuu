import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../../playwright/fixtures";

const EXAMPLE = "DataEditing/TraderLimits/TraderLimitsWithMinimums";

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
  .TraderLimits-minimums { height: 300px; }
`;

const mountPage = async (
  mount: (story: string) => Promise<unknown>,
  page: Page,
) => {
  await page.addStyleTag({ content: PAGE_LAYOUT });
  await mount(EXAMPLE);
};

/**
 * The hard cell of a seeded limit for Max order quantity on BOOK-EQD-03,
 * which takes the minimum of 500 set on DESK-EQD, above it.
 */
const hardCell = (page: Page) =>
  page
    .getByRole("row")
    .filter({ has: page.locator('[data-field="entity_id"]') })
    .filter({ hasText: "BOOK-EQD-03" })
    .filter({ hasText: "Max order quantity" })
    .first()
    .locator('[data-field="hard"]');

test.describe("Trader limits, with minimums", () => {
  test("shows the minimums in the context panel", async ({ mount, page }) => {
    await mountPage(mount, page);
    await page.getByTestId("limit-minimums").click();
    const minimums = page.locator(".TraderLimits-minimums");
    await expect(minimums.getByRole("row")).toHaveCount(7);
    await expect(minimums).toContainText("DESK-EQD");
  });

  test("a hard value below the minimum is rejected as it is entered", async ({
    mount,
    page,
  }) => {
    await mountPage(mount, page);
    await page.getByRole("radio", { name: "Edit" }).click();
    const cell = hardCell(page);
    const hard = cell.getByRole("textbox");
    await hard.fill("400");
    await hard.press("Enter");
    await expect(hard).toHaveAttribute("aria-invalid", "true");
    await cell.locator(".vuuTableInputCell-icon").hover();
    await expect(page.getByRole("tooltip")).toHaveText(
      "Hard must be at least 500 for Max order quantity, set on DESK-EQD",
    );
  });
});
