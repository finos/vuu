import { expect, test } from "../../../../../playwright/fixtures";

test.describe("Table group header", () => {
  test.describe("WHEN a group column is dragged onto the next one", () => {
    test("THEN the group columns swap and the table is regrouped", async ({
      browserName,
      mount,
      page,
    }) => {
      test.skip(browserName === "webkit");

      await mount("Docs/Table/05-SortingAndGrouping/Grouping");
      await page.getByRole("radio", { name: "Currency, sector" }).click();

      const groupColumns = page.locator(".vuuTableGroupHeaderCell-item");
      await expect(groupColumns).toHaveText(["currency", "sector"]);

      const sourceBox = await groupColumns.nth(0).boundingBox();
      const targetBox = await groupColumns.nth(1).boundingBox();
      if (!sourceBox || !targetBox) {
        throw new Error("Unable to resolve group column bounds");
      }

      await page.mouse.move(
        sourceBox.x + sourceBox.width / 2,
        sourceBox.y + sourceBox.height / 2,
      );
      await page.mouse.down();
      await page.mouse.move(
        targetBox.x + targetBox.width * 0.75,
        targetBox.y + targetBox.height / 2,
        { steps: 10 },
      );
      await page.mouse.up();

      await expect(groupColumns).toHaveText(["sector", "currency"]);
      await expect(
        page.getByRole("row").filter({ hasText: "Consumer" }).first(),
      ).toBeVisible();
    });
  });
});
