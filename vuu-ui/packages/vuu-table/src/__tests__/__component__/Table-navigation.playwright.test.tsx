import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../playwright/fixtures";
import { PwTable } from "@vuu-ui/vuu-playwright-helpers";

test.describe("Cell navigation with keyboard", () => {
  test.describe("navigation from outside with Tab", () => {
    test("begins navigation in first header cell", async ({
      browserName,
      mount,
      page,
    }) => {
      // The focus doesn't happen on firefox, need to investigate
      test.skip(browserName === "firefox");

      await mount("Table/Misc/TabInAndOutFixture");
      const table = new PwTable(page);
      await table.assertVisible();

      const input = page.getByTestId("input-start");
      await input.click();
      await input.press("Tab");
      const header = table.locateColumnHeader(1);
      await expect(header).toHaveClass("vuuTableHeaderCell");
      await expect(header).toBeFocused();
    });
  });

  test.describe("when columns contain column menu", () => {
    test("navigation goes from header to next header cell", async ({
      mount,
      page,
    }) => {
      await mount("Table/Misc/TabInAndOutFixture");
      const table = new PwTable(page);
      await table.assertVisible();

      let header = table.locateColumnHeader(1);
      await header.click();
      await expect(header).toBeFocused();
      await header.press("ArrowRight");
      header = table.locateColumnHeader(2);
      await expect(header).toBeFocused();
      await header.press("ArrowRight");
      await expect(table.locateColumnHeader(3)).toBeFocused();
    });

    test.describe("and shift is pressed with Arrow key", () => {
      test("then column menu is included in navigation", async ({
        mount,
        page,
      }) => {
        await mount("Table/Misc/TabInAndOutFixture");
        const table = new PwTable(page);
        await table.assertVisible();

        const header1 = table.locateColumnHeader(1);
        await header1.click();
        await expect(header1).toBeFocused();
        await header1.press("Shift+ArrowRight");
        await expect(header1.getByRole("button")).toBeFocused();
        await header1.getByRole("button").press("Shift+ArrowRight");

        const header2 = table.locateColumnHeader(2);
        await expect(header2).toBeFocused();
        await header2.press("Shift+ArrowRight");
        await expect(header2.getByRole("button")).toBeFocused();
      });
    });
  });

  test.describe("when column header cell focused", () => {
    test.describe("and UpArrow pressed", () => {
      test("does nothing", async ({ browserName, mount, page }) => {
        // The focus doesn't happen on firefox, need to investigate
        test.skip(browserName === "firefox");

        await mount("Table/Misc/TabInAndOutFixture");
        const table = new PwTable(page);
        await table.assertVisible();

        const start = page.getByTestId("input-start");
        await start.click();
        await expect(start).toBeFocused();
        await start.press("Tab");

        const header = table.locateColumnHeader(1);
        await expect(header).toBeFocused();

        await header.press("ArrowUp");
        await expect(header).toBeFocused();
      });
    });
    test.describe("and DownArrow pressed", () => {
      test("navigates to first data cell in same column", async ({
        mount,
        page,
      }) => {
        await mount("Table/Misc/TabInAndOutFixture");
        const table = new PwTable(page);
        await table.assertVisible();

        const header = table.locateColumnHeader(1);
        await header.click();
        await header.press("ArrowDown");
        await expect(table.locateCell(2, 1)).toBeFocused();
      });
    });
  });

  test.describe("when a cell in an unselected row is focused", () => {
    test("the focused cell is outlined", async ({ mount, page }) => {
      await mount("Table/Rows/TableNavigation/CellNavigation");
      const table = new PwTable(page);
      await table.assertVisible();

      await table.locateCell(2, 2).click();
      await page.keyboard.press("ArrowDown");
      const cell = table.locateCell(3, 2);
      await expect(cell).toBeFocused();
      await expect(cell.locator("xpath=..")).not.toHaveClass(
        /vuuTableRow-selected/,
      );
      await expect(cell).toHaveCSS("outline-style", "solid");
    });
  });

  test.describe("when columns overflow the viewport horizontally", () => {
    /**
     * The focused cell, the table's horizontal scroll position, and whether
     * the cell is fully visible: inside the content container and clear of
     * the pinned columns and selection decorators covering either edge.
     */
    const getFocusedCell = (page: Page) =>
      page.evaluate(() => {
        const cell = document.activeElement as HTMLElement;
        const row = cell.parentElement as HTMLElement;
        const container = document.querySelector(
          ".vuuTable-contentContainer",
        ) as HTMLElement;
        const pinned =
          cell.classList.contains("vuuPinLeft") ||
          cell.classList.contains("vuuPinRight");
        let left = container.getBoundingClientRect().left;
        let right = left + container.clientWidth;
        if (!pinned) {
          for (const el of row.querySelectorAll(
            ":scope > .vuuPinLeft, :scope > .vuuStickyLeft",
          )) {
            left = Math.max(left, el.getBoundingClientRect().right);
          }
          for (const el of row.querySelectorAll(
            ":scope > .vuuPinRight, :scope > .vuuStickyRight",
          )) {
            right = Math.min(right, el.getBoundingClientRect().left);
          }
        }
        const rect = cell.getBoundingClientRect();
        return {
          colIndex: Number(cell.getAttribute("aria-colindex")),
          fullyVisible: rect.left >= left - 0.5 && rect.right <= right + 0.5,
          pinned,
          scrollLeft: container.scrollLeft,
        };
      });

    const COLUMN_COUNT = 10;

    test("ArrowRight scrolls each focused cell fully into view", async ({
      mount,
      page,
    }) => {
      await mount("Table/Rows/TableNavigation/CellNavigation");
      const table = new PwTable(page);
      await table.assertVisible();

      await table.locateCell(2, 1).click();
      for (let colIndex = 2; colIndex <= COLUMN_COUNT; colIndex++) {
        await page.keyboard.press("ArrowRight");
        await expect
          .poll(() => getFocusedCell(page))
          .toMatchObject({ colIndex, fullyVisible: true });
      }
      const { scrollLeft } = await getFocusedCell(page);
      expect(scrollLeft).toBeGreaterThan(0);
    });

    test("ArrowLeft focuses columns that are no longer rendered", async ({
      mount,
      page,
    }) => {
      await mount("Table/Rows/TableNavigation/CellNavigation");
      const table = new PwTable(page);
      await table.assertVisible();

      await table.locateCell(2, 1).click();
      for (let i = 1; i < COLUMN_COUNT; i++) {
        await page.keyboard.press("ArrowRight");
      }
      await expect
        .poll(() => getFocusedCell(page))
        .toMatchObject({ colIndex: COLUMN_COUNT, fullyVisible: true });
      // scrolled to the end, the first column is virtualized out of the DOM
      await expect(table.locateCell(2, 1)).toHaveCount(0);

      for (let colIndex = COLUMN_COUNT - 1; colIndex >= 1; colIndex--) {
        await page.keyboard.press("ArrowLeft");
        await expect
          .poll(() => getFocusedCell(page))
          .toMatchObject({ colIndex, fullyVisible: true });
      }
      const { scrollLeft } = await getFocusedCell(page);
      expect(scrollLeft).toBe(0);
    });

    test("focused cells are never hidden by pinned columns", async ({
      mount,
      page,
    }) => {
      await mount("Table/Rows/TableNavigation/CellNavigationPinnedColumns");
      const table = new PwTable(page);
      await table.assertVisible();

      // bbg, pinned left, is the first column
      await table.locateCell(2, 1).click();
      for (let colIndex = 2; colIndex <= COLUMN_COUNT; colIndex++) {
        await page.keyboard.press("ArrowRight");
        await expect
          .poll(() => getFocusedCell(page))
          .toMatchObject({ colIndex, fullyVisible: true });
      }
      // ric, pinned right, is the last column: focusing it does not scroll
      const last = await getFocusedCell(page);
      expect(last.pinned).toBe(true);

      for (let colIndex = COLUMN_COUNT - 1; colIndex >= 1; colIndex--) {
        await page.keyboard.press("ArrowLeft");
        await expect
          .poll(() => getFocusedCell(page))
          .toMatchObject({ colIndex, fullyVisible: true });
      }
    });
  });
});
