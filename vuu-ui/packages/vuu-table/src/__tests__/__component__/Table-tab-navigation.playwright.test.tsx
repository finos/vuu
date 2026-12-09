import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../playwright/fixtures";
import { PwTable } from "@vuu-ui/vuu-playwright-helpers";

/**
 * While a cell is being edited, Tab and Shift+Tab move to the next or
 * previous editable cell, row by row, and start editing it. On a focused
 * cell, not editing, Tab and Shift+Tab leave the table.
 *
 * EditableTable columns, by aria-colindex: 1 row selection checkbox,
 * 2 bbg (text), 3 currency (dropdown), 4 description (read only),
 * 5 exchange (text), 6 isin (read only), 7 lotSize (text), 8 ric (text),
 * 9 side and 10 supported (read only), 11 wishlist (checkbox).
 */

const NOT_EDITING = false;

/** Starts editing the text cell at row, column */
const editCell = async (table: PwTable, row: number, column: number) => {
  const cell = table.locateCell(row, column);
  await cell.click();
  await cell.press("Enter");
  await table.assertCellIsFocused(cell, "textbox");
};

/**
 * The aria-rowindex of a row that is fully visible below the header, whose
 * next row is also fully visible but rendered by an element earlier in the
 * DOM. Returns -1 if there is none, or while the rendered rows do not yet
 * reach the bottom of the visible area (the new range has not arrived).
 */
const findVisibleRowRenderedAfterNextRow = (page: Page) =>
  page.locator(".vuuTable-contentContainer").evaluate((container) => {
    const header = container.querySelector(".vuuTableHeader");
    const top = (header ?? container).getBoundingClientRect().bottom;
    const bottom = container.getBoundingClientRect().bottom;
    const rows = Array.from(
      container.querySelectorAll('.vuuTable-body [role="row"]'),
    ).map((el, domIndex) => ({
      domIndex,
      rect: el.getBoundingClientRect(),
      rowIndex: Number(el.getAttribute("aria-rowindex")),
    }));
    if (!rows.some(({ rect }) => rect.bottom >= bottom)) {
      return -1;
    }
    const isVisible = ({ rect }: (typeof rows)[number]) =>
      rect.top >= top && rect.bottom <= bottom;
    const byRowIndex = new Map(rows.map((r) => [r.rowIndex, r]));
    const match = rows.find((r) => {
      const next = byRowIndex.get(r.rowIndex + 1);
      return (
        next !== undefined &&
        next.domIndex < r.domIndex &&
        isVisible(r) &&
        isVisible(next)
      );
    });
    return match?.rowIndex ?? -1;
  });

test.describe("Tab in an editable Table", () => {
  test.describe("while editing", () => {
    test("Tab moves to the next editable cell in the row, skipping read only cells", async ({
      mount,
      page,
    }) => {
      await mount("DataEditing/BuildingBlocks/TableEditing/EditableTable");
      const table = new PwTable(page);
      await editCell(table, 3, 5);

      await page.keyboard.press("Tab");
      await table.assertCellIsFocused(3, 7, "textbox");
      await table.assertCellIsEditing(3, 7);
      await table.assertCellIsEditing(3, 5, NOT_EDITING);

      await page.keyboard.press("Tab");
      await table.assertCellIsFocused(3, 8, "textbox");
    });

    test("Tab commits the edited value", async ({ mount, page }) => {
      await mount("DataEditing/BuildingBlocks/TableEditing/EditableTable");
      const table = new PwTable(page);
      await editCell(table, 3, 5);
      const textbox = table.locateCell(3, 5).getByRole("textbox");

      await textbox.fill("XTAB");
      await page.keyboard.press("Tab");
      await table.assertCellIsFocused(3, 7, "textbox");
      await table.assertCellIsEditing(3, 5, NOT_EDITING);
      await expect(textbox).toHaveValue("XTAB");

      // Escape in the next cell does not revert the committed value
      await page.keyboard.press("Escape");
      await expect(textbox).toHaveValue("XTAB");
    });

    test("Tab from a text cell to a dropdown cell focuses the dropdown, closed", async ({
      mount,
      page,
    }) => {
      await mount("DataEditing/BuildingBlocks/TableEditing/EditableTable");
      const table = new PwTable(page);
      await editCell(table, 3, 2);

      await page.keyboard.press("Tab");
      await table.assertCellIsFocused(3, 3, "combobox");
      await expect(page.getByRole("listbox")).not.toBeVisible();

      await page.keyboard.press("Tab");
      await table.assertCellIsFocused(3, 5, "textbox");
    });

    test("Tab from the last editable cell of a row moves to the first editable cell of the next row", async ({
      mount,
      page,
    }) => {
      await mount("DataEditing/BuildingBlocks/TableEditing/EditableTable");
      const table = new PwTable(page);
      await editCell(table, 3, 8);

      // wishlist, the last editable cell, is a checkbox
      await page.keyboard.press("Tab");
      await table.assertCellIsFocused(3, 11, "checkbox");

      // The row selection checkbox is not an editable cell
      await page.keyboard.press("Tab");
      await table.assertCellIsFocused(4, 2, "textbox");
      await table.assertCellIsEditing(4, 2);
    });

    test("Tab selects the value of a text cell, so typing replaces it", async ({
      mount,
      page,
    }) => {
      await mount("DataEditing/BuildingBlocks/TableEditing/EditableTable");
      const table = new PwTable(page);
      await editCell(table, 3, 5);

      await page.keyboard.press("Tab");
      await page.keyboard.type("7");
      await expect(table.locateCell(3, 7).getByRole("textbox")).toHaveValue(
        "7",
      );
    });

    test("Shift+Tab moves to the previous editable cell", async ({
      mount,
      page,
    }) => {
      await mount("DataEditing/BuildingBlocks/TableEditing/EditableTable");
      const table = new PwTable(page);
      await editCell(table, 3, 7);

      await page.keyboard.press("Shift+Tab");
      await table.assertCellIsFocused(3, 5, "textbox");
      await table.assertCellIsEditing(3, 5);
      await table.assertCellIsEditing(3, 7, NOT_EDITING);
    });

    test("Shift+Tab from the first editable cell of a row moves to the last editable cell of the previous row", async ({
      mount,
      page,
    }) => {
      await mount("DataEditing/BuildingBlocks/TableEditing/EditableTable");
      const table = new PwTable(page);
      await editCell(table, 4, 2);

      await page.keyboard.press("Shift+Tab");
      await table.assertCellIsFocused(3, 11, "checkbox");
    });

    test("after Tab and Escape, arrow keys move from the new cell", async ({
      mount,
      page,
    }) => {
      await mount("DataEditing/BuildingBlocks/TableEditing/EditableTable");
      const table = new PwTable(page);
      await editCell(table, 3, 5);

      await page.keyboard.press("Tab");
      await page.keyboard.press("Escape");
      await table.assertCellIsFocused(3, 7);
      await page.keyboard.press("ArrowDown");
      await table.assertCellIsFocused(4, 7);
    });

    test("Tab to the row below the viewport scrolls it into view, with both scroll containers in sync", async ({
      mount,
      page,
    }) => {
      await mount("DataEditing/BuildingBlocks/TableEditing/EditableTable");
      const table = new PwTable(page);
      // the last fully visible row
      await editCell(table, 32, 8);

      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      await table.assertCellIsFocused(33, 2, "textbox");
      await expect(table.row(33)).toBeInViewport();

      const contentScrollTop = await page
        .locator(".vuuTable-contentContainer")
        .evaluate((el) => el.scrollTop);
      expect((await table.scrollPosition()).scrollTop).toBe(contentScrollTop);
    });

    test("after scrolling, Tab from the last editable cell of a row moves to the next row", async ({
      mount,
      page,
    }) => {
      await mount("DataEditing/BuildingBlocks/TableEditing/EditableTable");
      const table = new PwTable(page);
      // Row elements are reused as the table scrolls, so DOM order no
      // longer matches row order.
      await table.scrollDown(100);
      await table.scrollDown(100);
      await table.scrollDown(300);
      let row = -1;
      await expect
        .poll(async () => {
          row = await findVisibleRowRenderedAfterNextRow(page);
          return row;
        })
        .toBeGreaterThan(0);
      await expect(table.row(row + 1)).toHaveCount(1);
      await expect(table.row(row)).toBeInViewport();

      await editCell(table, row, 8);
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      await table.assertCellIsFocused(row + 1, 2, "textbox");
    });

    test("Tab moves to editable cells in columns outside the viewport", async ({
      mount,
      page,
    }) => {
      await mount("DataEditing/BuildingBlocks/TableEditing/EditableTable", { width: 500 });
      const table = new PwTable(page);
      await editCell(table, 3, 5);

      // lotSize and ric are beyond the right edge
      await page.keyboard.press("Tab");
      await table.assertCellIsFocused(3, 7, "textbox");
      await expect(table.locateCell(3, 7)).toBeInViewport({ ratio: 1 });

      await page.keyboard.press("Tab");
      await table.assertCellIsFocused(3, 8, "textbox");
      await expect(table.locateCell(3, 8)).toBeInViewport({ ratio: 1 });

      await page.keyboard.press("Tab");
      await table.assertCellIsFocused(3, 11, "checkbox");

      // back to bbg, now outside the left edge
      await page.keyboard.press("Tab");
      await table.assertCellIsFocused(4, 2, "textbox");
      await expect(table.locateCell(4, 2)).toBeInViewport({ ratio: 1 });
    });
  });

  test.describe("on a focused cell", () => {
    test("Tab leaves the table for the control after it", async ({
      mount,
      page,
    }) => {
      await mount("DataEditing/BuildingBlocks/TableEditing/EditableTable");
      // With nothing after the table, Firefox would Tab to the browser UI
      await page.evaluate(() => {
        const input = document.createElement("input");
        input.setAttribute("aria-label", "After the table");
        document.body.append(input);
      });
      const table = new PwTable(page);
      const cell = table.locateCell(3, 2);
      await cell.click();
      await table.assertCellIsFocused(cell);

      await page.keyboard.press("Tab");
      await table.assertCellIsEditing(cell, NOT_EDITING);
      await expect(
        page.getByRole("textbox", { name: "After the table" }),
      ).toBeFocused();
    });

    test("Shift+Tab leaves the table for the control before it", async ({
      mount,
      page,
    }) => {
      await mount("DataEditing/BuildingBlocks/TableEditing/EditableTable");
      const table = new PwTable(page);
      const cell = table.locateCell(3, 5);
      await cell.click();
      await table.assertCellIsFocused(cell);

      await page.keyboard.press("Shift+Tab");
      await table.assertCellIsEditing(cell, NOT_EDITING);
      // the last of the example's switches, above the table
      await expect(page.getByRole("switch").last()).toBeFocused();
    });

    test("after Tab leaves the table, the cells' controls are tab stops again", async ({
      mount,
      page,
    }) => {
      await mount("DataEditing/BuildingBlocks/TableEditing/EditableTable");
      const table = new PwTable(page);
      const cell = table.locateCell(3, 2);
      await cell.click();
      await page.keyboard.press("Tab");

      // editing still moves between cells with Tab
      await editCell(table, 3, 5);
      await page.keyboard.press("Tab");
      await table.assertCellIsFocused(3, 7, "textbox");
      await table.assertCellIsEditing(3, 7);
    });
  });
});
