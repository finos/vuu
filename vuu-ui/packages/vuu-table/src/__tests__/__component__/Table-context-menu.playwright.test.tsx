import { expect, test } from "../../../../../playwright/fixtures";
import { PwTable } from "@vuu-ui/vuu-playwright-helpers";

test.describe("WHEN context menu is configured on table", () => {
  test.describe("WHEN cell is right clicked", () => {
    test("THEN context menu is displayed", async ({ mount, page }) => {
      await mount("Table/Tools/ContextMenu/LocalContextMenu");

      const table = new PwTable(page);
      await table.locateCell("AAOP N").click({ button: "right" });

      const menu = page.getByRole("menu");
      await expect(menu).toBeInViewport();
      await menu.press("Escape");
      await expect(menu).not.toBeAttached();
    });

    test("THEN clicked cell has correct css classname", async ({
      mount,
      page,
    }) => {
      await mount("Table/Tools/ContextMenu/LocalContextMenu");

      const table = new PwTable(page);
      const cell = table.locateCell("AAOP N");
      await cell.click({ button: "right" });
      await expect(cell).toContainClass("ContextOpen");

      await page.getByRole("menu").press("Escape");
      await expect(cell).not.toContainClass("ContextOpen");
    });
  });
});

test.describe("WHEN no context menu is configured on table", () => {
  test.describe("WHEN cell is right clicked", () => {
    test("THEN no context menu is displayed", async ({ mount, page }) => {
      await mount("DataSources/TestModules/SIMUL/ParentOrders");

      const table = new PwTable(page);
      await table.assertNoContextMenu("ccy", 2);
    });
  });
});
