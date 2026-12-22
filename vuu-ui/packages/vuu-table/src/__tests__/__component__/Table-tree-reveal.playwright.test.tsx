import { expect, test } from "../../../../../playwright/fixtures";

test.describe("TreeTable with revealSelected", () => {
  test("scrolls the selected row into view", async ({ mount, page }) => {
    // Short enough that the selected row, once its parents are expanded,
    // is below the rows shown first.
    await page.addStyleTag({ content: ".vuuTable { height: 150px; }" });
    await mount("Table/DataTable/TreeTable/ShowcaseTreeSelectedAutoReveal");

    const selectedRow = page.locator(".vuuTableRow[aria-selected='true']");
    await expect(selectedRow).toContainText("DefaultFilterBar");
    await expect
      .poll(async () => {
        const [table, row] = await Promise.all([
          page.locator(".vuuTable-contentContainer").boundingBox(),
          selectedRow.boundingBox(),
        ]);
        return (
          table !== null &&
          row !== null &&
          row.y >= table.y &&
          row.y + row.height <= table.y + table.height
        );
      })
      .toBe(true);
    await expect
      .poll(() =>
        page
          .locator(".vuuTable-contentContainer")
          .evaluate((el) => el.scrollTop),
      )
      .toBeGreaterThan(0);
  });
});
