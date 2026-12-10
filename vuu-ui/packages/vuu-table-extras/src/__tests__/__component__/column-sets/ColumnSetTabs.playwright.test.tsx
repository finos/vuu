import type { Page } from "@playwright/test";
import { PwTable } from "@vuu-ui/vuu-playwright-helpers";
import { expect, test } from "../../../../../../playwright/fixtures.cjs";

const STORY = "Table/Columns/ColumnSets/TableWithColumnSetTabs";

const WATCHLIST = ["ric", "description", "currency", "exchange"];
const SCREENING = ["ric", "description", "price", "lotSize", "notional"];

const tabList = (page: Page) =>
  page.getByRole("tablist", { name: "Column sets" });

const tab = (page: Page, name: string) =>
  tabList(page).getByRole("tab", { exact: true, name });

const mountTable = async (
  mount: (story: string) => Promise<unknown>,
  page: Page,
) => {
  await mount(STORY);
  const table = new PwTable(page);
  await table.dataLoaded;
  return table;
};

const chooseFromTabMenu = async (page: Page, name: string, item: string) => {
  await tab(page, name).click({ button: "right" });
  await page.getByRole("menuitem", { name: item }).click();
};

test.describe("ColumnSetTabs", () => {
  test("a tab for each set; selecting one shows its columns", async ({
    mount,
    page,
  }) => {
    const table = await mountTable(mount, page);
    await expect(tabList(page).getByRole("tab")).toHaveText([
      "Watchlist",
      "Screening",
    ]);
    await expect(tab(page, "Watchlist")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await table.assertColumns(WATCHLIST);

    await tab(page, "Screening").click();
    await expect(tab(page, "Screening")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await table.assertColumns(SCREENING);
  });

  test("arrow keys move between tabs, showing each set", async ({
    mount,
    page,
  }) => {
    const table = await mountTable(mount, page);
    await tab(page, "Watchlist").focus();
    await page.keyboard.press("ArrowRight");
    await expect(tab(page, "Screening")).toBeFocused();
    await table.assertColumns(SCREENING);
    await page.keyboard.press("ArrowRight");
    await expect(tab(page, "Watchlist")).toBeFocused();
    await table.assertColumns(WATCHLIST);
  });

  test("New column set saves the columns in view as a set", async ({
    mount,
    page,
  }) => {
    const table = await mountTable(mount, page);
    await page.getByRole("button", { name: "New column set" }).click();
    const dialog = page.getByRole("dialog", { name: "New column set" });
    const name = dialog.getByRole("textbox");

    await name.fill("watchlist");
    await expect(dialog).toContainText(
      "A column set with this name already exists",
    );
    await expect(dialog.getByRole("button", { name: "Create" })).toBeDisabled();

    await name.fill("Trading");
    await name.press("Enter");
    await expect(dialog).toBeHidden();
    await expect(tab(page, "Trading")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await table.assertColumns(WATCHLIST);
  });

  test("a tab's menu duplicates, renames and deletes its set", async ({
    mount,
    page,
  }) => {
    const table = await mountTable(mount, page);

    await chooseFromTabMenu(page, "Screening", "Duplicate");
    await expect(tab(page, "Screening copy")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await table.assertColumns(SCREENING);

    await tab(page, "Screening copy").focus();
    await page.keyboard.press("Shift+F10");
    await page.getByRole("menuitem", { name: "Rename…" }).click();
    const rename = page.getByRole("dialog", { name: "Rename Screening copy" });
    await rename.getByRole("textbox").fill("Valuation");
    await rename.getByRole("button", { name: "Rename" }).click();
    await expect(tabList(page).getByRole("tab")).toHaveText([
      "Watchlist",
      "Screening",
      "Valuation",
    ]);

    await chooseFromTabMenu(page, "Valuation", "Delete…");
    const confirm = page.getByRole("dialog", { name: "Delete Valuation?" });
    await confirm.getByRole("button", { name: "Delete" }).click();
    await expect(tabList(page).getByRole("tab")).toHaveText([
      "Watchlist",
      "Screening",
    ]);
    await table.assertColumns(SCREENING);
  });
});
