import { expect, test } from "../../../../../playwright/fixtures";

test.describe("Table row drag drop", () => {
  test.describe("WHEN a row is dragged from a drag-copy table onto a drop target", () => {
    test("THEN the drop target receives the row and the source row stays", async ({
      browserName,
      mount,
      page,
    }) => {
      test.skip(browserName === "webkit");

      await mount("Table/Tools/TableSearch/InstrumentSearchDragDrop");

      const sourceRow = page
        .locator("#source-table")
        .getByRole("row")
        .filter({ hasText: "AAOQ.OQ description" });
      await expect(sourceRow).toBeVisible();
      // Rows can be dragged without becoming tab stops.
      await expect(sourceRow).toHaveAttribute("tabindex", "-1");

      const dropTarget = page.getByTestId("drop-target");
      const sourceBox = await sourceRow.boundingBox();
      const targetBox = await dropTarget.boundingBox();
      if (!sourceBox || !targetBox) {
        throw new Error("Unable to resolve drag and drop bounds");
      }

      await page.mouse.move(
        sourceBox.x + 40,
        sourceBox.y + sourceBox.height / 2,
      );
      await page.mouse.down();
      await page.mouse.move(
        targetBox.x + targetBox.width / 2,
        targetBox.y + targetBox.height / 2,
        { steps: 10 },
      );
      await page.mouse.up();

      await expect(dropTarget).toHaveText("AAOQ.OQ - AAOQ.OQ description");
      await expect(sourceRow).toBeVisible();
    });
  });
});
