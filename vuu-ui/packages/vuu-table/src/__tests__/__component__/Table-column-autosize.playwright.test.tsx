import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../playwright/fixtures";

const STORY = "Table/TEST/AutoSizeColumns";

const header = (page: Page, columnName: string) =>
  page.locator(`.vuuTableHeaderCell[data-column-name="${columnName}"]`);

/**
 * Auto-size measures the rendered cells, and the rows render after the
 * table, so a test waits for them before it measures or auto-sizes.
 */
const waitForRows = (page: Page) =>
  expect(page.locator(".vuuTableRow .vuuTableCell").first()).toBeVisible();

/**
 * The width of a column, and how many of its rendered cells, header
 * included, are too narrow for their content.
 */
const getColumnState = (page: Page, columnName: string) =>
  page.evaluate((columnName) => {
    const headerCell = document.querySelector(
      `.vuuTableHeaderCell[data-column-name="${columnName}"]`,
    ) as HTMLElement;
    const colIndex = headerCell.getAttribute("aria-colindex");
    const cells = Array.from(
      document.querySelectorAll<HTMLElement>(
        `.vuuTableCell[aria-colindex="${colIndex}"]`,
      ),
    );
    const label = headerCell.querySelector<HTMLElement>(
      ".vuuColumnHeaderPill, .vuuTableHeaderCell-label",
    );
    return {
      cellCount: cells.length,
      truncatedCount: [label ?? headerCell, ...cells].filter(
        (el) => el.scrollWidth > el.clientWidth,
      ).length,
      width: headerCell.getBoundingClientRect().width,
    };
  }, columnName);

const chooseFromColumnMenu = async (
  page: Page,
  columnName: string,
  menuItemName: string,
) => {
  await header(page, columnName)
    .getByRole("button", { name: "Open Column Menu" })
    .click();
  await page.getByRole("menuitem", { name: menuItemName, exact: true }).click();
};

test.describe("Table column auto-size", () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName === "webkit" || browserName === "firefox");
  });

  test("the column menu has no auto-size items unless allowColumnAutoSize is set", async ({
    mount,
    page,
  }) => {
    await mount(STORY);
    await waitForRows(page);
    await header(page, "name")
      .getByRole("button", { name: "Open Column Menu" })
      .click();
    await expect(
      page.getByRole("menuitem", { name: "Pin Column" }),
    ).toBeVisible();
    await expect(page.getByRole("menuitem", { name: /Auto-size/ })).toHaveCount(
      0,
    );
  });

  test("Auto-size column widens a column to fit its widest rendered cell", async ({
    mount,
    page,
  }) => {
    await mount(STORY, { allowColumnAutoSize: true });
    await waitForRows(page);
    const before = await getColumnState(page, "name");
    expect(before.width).toBe(60);
    expect(before.truncatedCount).toBeGreaterThan(0);

    await chooseFromColumnMenu(page, "name", "Auto-size column");

    await expect
      .poll(async () => (await getColumnState(page, "name")).width)
      .toBeGreaterThan(60);
    const after = await getColumnState(page, "name");
    expect(after.cellCount).toBeGreaterThan(0);
    expect(after.truncatedCount).toBe(0);
  });

  test("Auto-size column narrows a column wider than its content", async ({
    mount,
    page,
  }) => {
    await mount(STORY, { allowColumnAutoSize: true });
    await waitForRows(page);
    await chooseFromColumnMenu(page, "currency", "Auto-size column");

    await expect
      .poll(async () => (await getColumnState(page, "currency")).width)
      .toBeLessThan(200);
    expect((await getColumnState(page, "currency")).truncatedCount).toBe(0);
  });

  test("Auto-size column changes no other column", async ({ mount, page }) => {
    await mount(STORY, { allowColumnAutoSize: true });
    await waitForRows(page);
    const sectorBefore = await getColumnState(page, "sector");
    await chooseFromColumnMenu(page, "name", "Auto-size column");
    await expect
      .poll(async () => (await getColumnState(page, "name")).width)
      .toBeGreaterThan(60);
    expect((await getColumnState(page, "sector")).width).toBe(
      sectorBefore.width,
    );
    expect((await getColumnState(page, "currency")).width).toBe(200);
  });

  test("Auto-size all columns sizes every column to its content", async ({
    mount,
    page,
  }) => {
    await mount(STORY, { allowColumnAutoSize: true });
    await waitForRows(page);
    await chooseFromColumnMenu(page, "price", "Auto-size all columns");

    await expect
      .poll(async () => (await getColumnState(page, "currency")).width)
      .toBeLessThan(200);
    for (const columnName of ["ric", "name", "sector", "currency", "price"]) {
      const { truncatedCount } = await getColumnState(page, columnName);
      expect(truncatedCount, columnName).toBe(0);
    }
    expect((await getColumnState(page, "name")).width).toBeGreaterThan(60);
  });

  test("an auto-sized width is kept when the table scrolls", async ({
    mount,
    page,
  }) => {
    await mount(STORY, { allowColumnAutoSize: true });
    await waitForRows(page);
    await chooseFromColumnMenu(page, "name", "Auto-size column");
    await expect
      .poll(async () => (await getColumnState(page, "name")).width)
      .toBeGreaterThan(60);
    const { width } = await getColumnState(page, "name");

    await page
      .locator(".vuuTable-contentContainer")
      .evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
    await expect(page.getByRole("row", { name: /SYM000999/ })).toBeVisible();

    expect((await getColumnState(page, "name")).width).toBe(width);
  });

  test("Auto-size column can be chosen with the keyboard", async ({
    mount,
    page,
  }) => {
    await mount(STORY, { allowColumnAutoSize: true });
    await waitForRows(page);
    const nameHeader = header(page, "name");
    await nameHeader.click();
    await expect(nameHeader).toBeFocused();
    await page.keyboard.press("Shift+ArrowRight");
    await expect(nameHeader.getByRole("button")).toBeFocused();
    await page.keyboard.press("Enter");

    const menuItem = page.getByRole("menuitem", {
      name: "Auto-size column",
      exact: true,
    });
    await expect(menuItem).toBeVisible();
    for (let i = 0; i < 20; i++) {
      if (await menuItem.evaluate((el) => el === document.activeElement)) {
        break;
      }
      await page.keyboard.press("ArrowDown");
    }
    await expect(menuItem).toBeFocused();
    await page.keyboard.press("Enter");

    await expect
      .poll(async () => (await getColumnState(page, "name")).width)
      .toBeGreaterThan(60);
    expect((await getColumnState(page, "name")).truncatedCount).toBe(0);
  });

  test.describe("double-click on the resize handle", () => {
    const resizeHandle = (page: Page, columnName: string) =>
      header(page, columnName).locator(".vuuColumnResizer");

    test("auto-sizes the column", async ({ mount, page }) => {
      await mount(STORY, { allowColumnAutoSize: true });
      await waitForRows(page);
      await resizeHandle(page, "name").dblclick();

      await expect
        .poll(async () => (await getColumnState(page, "name")).width)
        .toBeGreaterThan(60);
      expect((await getColumnState(page, "name")).truncatedCount).toBe(0);
      expect((await getColumnState(page, "currency")).width).toBe(200);
    });

    test("does nothing unless allowColumnAutoSize is set", async ({
      mount,
      page,
    }) => {
      await mount(STORY);
      await waitForRows(page);
      await resizeHandle(page, "name").dblclick();
      // Give a resize that should not happen time to show
      await page.waitForTimeout(200);
      expect((await getColumnState(page, "name")).width).toBe(60);
    });
  });

  test.describe("pinned columns", () => {
    /** Pinned cells must not overlap the cells beside them */
    const getHeaderEdges = (page: Page, columnName: string) =>
      header(page, columnName).evaluate((el) => {
        const { left, right } = el.getBoundingClientRect();
        return { left, right };
      });

    test("a column pinned left is auto-sized, and the columns after it move", async ({
      mount,
      page,
    }) => {
      await mount(STORY, { allowColumnAutoSize: true });
      await waitForRows(page);
      await chooseFromColumnMenu(page, "name", "Pin Column");
      await page.getByRole("menuitem", { name: "Pin left" }).click();
      await chooseFromColumnMenu(page, "name", "Auto-size column");

      await expect
        .poll(async () => (await getColumnState(page, "name")).width)
        .toBeGreaterThan(60);
      expect((await getColumnState(page, "name")).truncatedCount).toBe(0);
      const name = await getHeaderEdges(page, "name");
      const ric = await getHeaderEdges(page, "ric");
      expect(ric.left).toBeGreaterThanOrEqual(Math.floor(name.right));
    });

    test("Auto-size all columns with two columns pinned right", async ({
      mount,
      page,
    }) => {
      const errors: string[] = [];
      page.on("pageerror", (err) => errors.push(err.message));
      await mount(STORY, { allowColumnAutoSize: true });
      await waitForRows(page);
      for (const columnName of ["name", "currency"]) {
        await chooseFromColumnMenu(page, columnName, "Pin Column");
        await page.getByRole("menuitem", { name: "Pin right" }).click();
      }
      await chooseFromColumnMenu(page, "price", "Auto-size all columns");

      await expect
        .poll(async () => (await getColumnState(page, "currency")).width)
        .toBeLessThan(200);
      expect(errors).toEqual([]);
      for (const columnName of ["name", "currency"]) {
        const { truncatedCount, width } = await getColumnState(
          page,
          columnName,
        );
        expect(truncatedCount, columnName).toBe(0);
        expect(width, columnName).toBeGreaterThan(0);
      }
      const [left, right] = [
        await getHeaderEdges(page, "name"),
        await getHeaderEdges(page, "currency"),
      ].sort((a, b) => a.left - b.left);
      expect(right.left).toBeGreaterThanOrEqual(Math.floor(left.right));
    });
  });
});
