import { expect, test } from "../../../../../playwright/fixtures";
import { PwTable } from "@vuu-ui/vuu-playwright-helpers";

// With openDepth 2, rows by aria row index:
// 2 Firm, 3 Legal entity A, 4 Equities desk (collapsed), 5 Rates desk (leaf),
// 6 Legal entity B, 7 Book B-1
const FIRM = 2;
const LEGAL_ENTITY_A = 3;
const EQUITIES_DESK = 4;
const RATES_DESK = 5;
const OPEN_TO_DEPTH_2 = [
  "Firm",
  "Legal entity A",
  "Equities desk",
  "Rates desk",
  "Legal entity B",
  "Book B-1",
];

test.describe("Table with a parent-key tree", () => {
  test("shows the first column as the tree, expanded to openDepth", async ({
    mount,
    page,
  }) => {
    await mount("Table/Rows/Tree/EditableTree");
    const table = new PwTable(page);
    await expect
      .poll(() => table.columnValues("name"))
      .toEqual(OPEN_TO_DEPTH_2);
    await expect(table.row(FIRM)).toHaveAttribute("aria-expanded", "true");
    await expect(table.row(FIRM)).toHaveAttribute("aria-level", "1");
    await expect(table.row(EQUITIES_DESK)).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await expect(table.row(RATES_DESK)).not.toHaveAttribute("aria-expanded");
    await expect(table.row(RATES_DESK)).toHaveAttribute("aria-level", "3");
    const ratesDesk = await table.cell("name", RATES_DESK);
    await expect(ratesDesk.locator(".vuuToggleIconButton")).toHaveCount(0);
  });

  test("starts collapsed by default", async ({ mount, page }) => {
    await mount("Table/Rows/Tree/EditableTree", { openDepth: 0 });
    const table = new PwTable(page);
    await expect.poll(() => table.columnValues("name")).toEqual(["Firm"]);
  });

  test("collapses and expands a row from its toggle", async ({
    mount,
    page,
  }) => {
    await mount("Table/Rows/Tree/EditableTree");
    const table = new PwTable(page);
    const legalEntityA = await table.cell("name", LEGAL_ENTITY_A);
    await legalEntityA.locator(".vuuToggleIconButton").click();
    await expect
      .poll(() => table.columnValues("name"))
      .toEqual(["Firm", "Legal entity A", "Legal entity B", "Book B-1"]);
    await expect(table.row(LEGAL_ENTITY_A)).toHaveAttribute(
      "aria-expanded",
      "false",
    );

    await legalEntityA.locator(".vuuToggleIconButton").click();
    await expect
      .poll(() => table.columnValues("name"))
      .toEqual(OPEN_TO_DEPTH_2);
  });

  test("collapsing a row collapses the rows below it", async ({
    mount,
    page,
  }) => {
    await mount("Table/Rows/Tree/EditableTree");
    const table = new PwTable(page);
    await (await table.cell("name", FIRM))
      .locator(".vuuToggleIconButton")
      .click();
    await expect.poll(() => table.columnValues("name")).toEqual(["Firm"]);
    await (await table.cell("name", FIRM))
      .locator(".vuuToggleIconButton")
      .click();
    await expect
      .poll(() => table.columnValues("name"))
      .toEqual(["Firm", "Legal entity A", "Legal entity B"]);
  });

  test("Shift+ArrowLeft and Shift+ArrowRight collapse and expand the focused row", async ({
    mount,
    page,
  }) => {
    await mount("Table/Rows/Tree/EditableTree");
    const table = new PwTable(page);
    await (await table.cell("name", RATES_DESK)).click();
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    await expect(await table.cell("name", LEGAL_ENTITY_A)).toBeFocused();

    await page.keyboard.press("Shift+ArrowLeft");
    await expect
      .poll(() => table.columnValues("name"))
      .toEqual(["Firm", "Legal entity A", "Legal entity B", "Book B-1"]);

    await page.keyboard.press("Shift+ArrowRight");
    await expect
      .poll(() => table.columnValues("name"))
      .toEqual(OPEN_TO_DEPTH_2);
  });

  test("edits a value in a parent row", async ({ mount, page }) => {
    await mount("Table/Rows/Tree/EditableTree");
    const table = new PwTable(page);
    await table.editCell("maxQuantity", LEGAL_ENTITY_A, "9000");
    await table.assertCellValue(
      await table.cell("maxQuantity", LEGAL_ENTITY_A),
      "9000",
      "textbox",
    );
    // the edited row keeps its place in the tree
    await expect(table.row(LEGAL_ENTITY_A)).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await expect
      .poll(() => table.columnValues("name"))
      .toEqual(OPEN_TO_DEPTH_2);
  });
});
