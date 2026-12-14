import type { Locator } from "@playwright/test";
import { expect, test } from "../../../../../playwright/fixtures";
import { PwChart, PwComponent, PwTable } from "../../index";

// The tests shown in the showcase's Testing guide (Docs/Testing)

class PwCurrencyButtons extends PwComponent {
  protected readonly defaultCssSelector = "[aria-label='Currency']";

  button(currency: string): Locator {
    return this.locator.getByRole("radio", { name: currency });
  }

  async select(currency: string): Promise<void> {
    await this.button(currency).click();
    await expect(this.button(currency)).toBeChecked();
  }
}

test.describe("Component tests", () => {
  test("shows only instruments in the selected currency", async ({
    mount,
    page,
  }) => {
    await mount("Docs/Testing/01-ComponentTests/InstrumentsByCurrency");
    const table = new PwTable(page);
    await table.dataLoaded;

    await page.getByRole("radio", { name: "GBP" }).click();

    await expect
      .poll(async () => new Set(await table.columnValues("currency")))
      .toEqual(new Set(["GBP"]));
  });
});

test.describe("Page objects", () => {
  test("opens a sub menu from a cell", async ({ mount, page }) => {
    await mount("Table/Tools/ContextMenu/NestedContextMenu");
    const table = new PwTable(page);

    const menu = await table.showContextMenu("ric", 2);
    expect(await menu.menuItemLabels()).toEqual([
      "Copy text",
      "Filter",
      "Sort",
      "Delete row",
    ]);
    expect(await menu.menuItem("Delete row").isDisabled()).toBe(true);

    const filterMenu = await menu.menuItem("Filter").openSubMenu();
    await filterMenu.menuItem("Include value").click();
    await menu.assertNotAttached();
  });

  test("shows the value of a chart's data point", async ({ mount, page }) => {
    await mount("Charts/LineChart/SimpleLineChart");
    const chart = await new PwChart(page).isReady();

    expect(await chart.seriesNames()).toEqual(["price", "volume"]);
    const point = await chart.dataPoint("price", 3);
    expect(point.value).toBe(103);
  });

  test("filters by currency", async ({ mount, page }) => {
    await mount("Docs/Testing/01-ComponentTests/InstrumentsByCurrency");
    const currencies = new PwCurrencyButtons(page);
    const table = new PwTable(page);

    await currencies.select("EUR");

    await expect(await table.cell("currency", 2)).toHaveText("EUR");
  });
});

test.describe("Test data", () => {
  test("closes an open position", async ({ mount, page }) => {
    await mount("Docs/Testing/04-TestData/Positions");
    const table = new PwTable(page);

    await (await table.cell("ric", 2)).click();
    await page.getByRole("button", { name: "Close position" }).click();

    await expect(await table.cell("status", 2)).toHaveText("Closed");
  });

  test("says why a position can't be closed", async ({ mount, page }) => {
    await mount("Docs/Testing/04-TestData/Positions");
    const table = new PwTable(page);

    await (await table.cell("ric", 3)).click();
    await page.getByRole("button", { name: "Close position" }).click();

    await expect(page.getByRole("alert")).toContainText("SHEL.L is locked");
    await expect(await table.cell("status", 3)).toHaveText("Locked");
  });
});
