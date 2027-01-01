import type { Locator, Page } from "@playwright/test";
import { PwTable } from "@vuu-ui/vuu-playwright-helpers";
import { expect, test } from "../../../../../playwright/fixtures";

const boxOf = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (box === null) {
    throw Error("element is not visible");
  }
  return box;
};

const BUSY_TABLE = "Table/Layout/BusyState/BusyTable";

// dispatchEvent clicks the buttons without taking focus from the table. The
// table renders its busy state after the data source reports it, so each
// helper waits for that before the test goes on. An empty table that is no
// longer busy shows its EmptyDisplay in place of the table element.
const busyTable = (page: Page) => page.locator('[aria-busy="true"]');
const start = async (page: Page) => {
  await page.getByRole("button", { name: "Start" }).dispatchEvent("click");
  await expect(busyTable(page)).toHaveCount(1);
};
const finish = async (page: Page) => {
  await page.getByRole("button", { name: "Finish" }).dispatchEvent("click");
  await expect(busyTable(page)).toHaveCount(0);
};

test.describe("WHEN the data source is busy", () => {
  test("THEN the default Spinner shows below the column headers until it is no longer busy", async ({
    mount,
    page,
  }) => {
    await mount(BUSY_TABLE);
    const table = page.getByRole("table");
    await expect(table).not.toHaveAttribute("aria-busy");

    await start(page);
    await expect(table).toHaveAttribute("aria-busy", "true");
    const spinner = page.locator(".vuuTable-busyDisplay .saltSpinner");
    await expect(spinner).toBeVisible();

    const headerBox = await boxOf(page.locator(".vuuTableHeader"));
    const displayBox = await boxOf(page.locator(".vuuTable-busyDisplay"));
    expect(Math.round(displayBox.y)).toBe(
      Math.round(headerBox.y + headerBox.height),
    );

    await finish(page);
    await expect(table).not.toHaveAttribute("aria-busy");
    await expect(page.locator(".vuuTable-busyOverlay")).toHaveCount(0);
  });

  test("THEN the BusyDisplay covers the whole table when column headers are not shown", async ({
    mount,
    page,
  }) => {
    await mount(BUSY_TABLE, { showColumnHeaders: false });
    await start(page);

    const tableBox = await boxOf(page.getByTestId("busy-table"));
    const displayBox = await boxOf(page.locator(".vuuTable-busyDisplay"));
    expect(Math.round(displayBox.y)).toBe(Math.round(tableBox.y));
    expect(Math.round(displayBox.height)).toBe(Math.round(tableBox.height));
  });

  test("THEN a BusyDisplay replaces the default Spinner", async ({
    mount,
    page,
  }) => {
    await mount("Table/Layout/BusyState/BusyTableWithBusyDisplay");
    await start(page);
    await expect(page.getByTestId("custom-busy")).toBeVisible();
    await expect(
      page.locator(".vuuTable-busyDisplay .saltSpinner"),
    ).toHaveCount(0);
  });

  test("THEN EmptyDisplay is not shown until it is no longer busy", async ({
    mount,
    page,
  }) => {
    await mount(BUSY_TABLE, { empty: true });
    await expect(page.getByText("No rows")).toBeVisible();

    await start(page);
    await expect(page.getByText("No rows")).toHaveCount(0);

    await finish(page);
    await expect(page.getByText("No rows")).toBeVisible();
  });

  test("THEN a click on a column header does not sort", async ({
    mount,
    page,
  }) => {
    await mount(BUSY_TABLE);
    const table = new PwTable(page);
    await table.assertVisible();
    const secondRow = page.locator('[role="row"][aria-rowindex="3"]');
    await expect(secondRow).toContainText("VOD.L");

    const headerBox = await boxOf(table.locateColumnHeader(1));
    const clickHeader = () =>
      page.mouse.click(
        headerBox.x + headerBox.width / 2,
        headerBox.y + headerBox.height / 2,
      );

    await start(page);
    await clickHeader();
    await finish(page);
    await expect(secondRow).toContainText("VOD.L");

    await clickHeader();
    await expect(secondRow).toContainText("SAP.DE");
  });

  test("THEN keys do not move focus within the table", async ({
    mount,
    page,
  }) => {
    await mount(BUSY_TABLE);
    const table = new PwTable(page);
    await table.assertVisible();
    const header1 = table.locateColumnHeader(1);
    await header1.click();
    await expect(header1).toBeFocused();

    await start(page);
    await page.keyboard.press("ArrowRight");
    await expect(header1).toBeFocused();

    await finish(page);
    await page.keyboard.press("ArrowRight");
    await expect(table.locateColumnHeader(2)).toBeFocused();
  });
});

test.describe("WHEN grouping takes a while to apply", () => {
  const SLOW_GROUPING = "Table/Layout/BusyState/SlowGrouping";
  const columnHeaderLabels = (page: Page) =>
    page.locator(".vuuTableHeaderCell, .vuuTableGroupHeaderCell");

  test("THEN the table is busy until the grouping is applied, and ungrouping restores the columns", async ({
    mount,
    page,
  }) => {
    await mount(SLOW_GROUPING);
    const table = page.getByRole("table");
    const toggle = page.getByRole("button", {
      name: "Toggle currency grouping",
    });
    await expect(columnHeaderLabels(page)).toHaveText([
      "ric",
      "currency",
      "price",
    ]);

    await toggle.click();
    await expect(table).toHaveAttribute("aria-busy", "true");
    await expect(table).not.toHaveAttribute("aria-busy", { timeout: 5000 });
    await expect(page.locator(".vuuTableGroupHeaderCell")).toBeVisible();
    await expect(columnHeaderLabels(page)).toHaveCount(3);

    await toggle.click();
    await expect(table).toHaveAttribute("aria-busy", "true");
    await expect(table).not.toHaveAttribute("aria-busy", { timeout: 5000 });
    await expect(page.locator(".vuuTableGroupHeaderCell")).toHaveCount(0);
    await expect(columnHeaderLabels(page)).toHaveCount(3);
  });

  test("THEN removing the grouping from the group header restores the columns", async ({
    mount,
    page,
  }) => {
    await mount(SLOW_GROUPING);
    const table = page.getByRole("table");
    await page
      .getByRole("button", { name: "Toggle currency grouping" })
      .click();
    await expect(table).not.toHaveAttribute("aria-busy", { timeout: 5000 });

    await page
      .locator(
        ".vuuTableGroupHeaderCell-removeAll .vuuColumnHeaderPill-removeButton",
      )
      .click();
    await expect(table).toHaveAttribute("aria-busy", "true");
    await expect(table).not.toHaveAttribute("aria-busy", { timeout: 5000 });
    await expect(page.locator(".vuuTableGroupHeaderCell")).toHaveCount(0);
    await expect(columnHeaderLabels(page)).toHaveCount(3);
  });
});
