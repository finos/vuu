import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../playwright/fixtures";

const example = "VuuExplorer/Explorer/VuuExplorer";

const panels = (page: Page) =>
  page.locator(
    ".vuuWorkspaceHost-workspace:not([hidden]) .vuuFilterTableFeature",
  );

const columnSetTabs = (page: Page, panel: number) =>
  panels(page)
    .nth(panel)
    .getByRole("tablist", { name: "Column sets" })
    .getByRole("tab");

const openTable = async (page: Page, name: string, panelCount: number) => {
  await page.getByRole("button", { exact: true, name: `Open ${name}` }).click();
  await expect(panels(page)).toHaveCount(panelCount);
  await expect(
    panels(page)
      .nth(panelCount - 1)
      .getByRole("row")
      .nth(1),
  ).toBeVisible();
};

const columnsPanel = (page: Page) =>
  page.getByRole("complementary", { name: "Columns" });

const quickFilterFields = (page: Page, panel: number) =>
  panels(page)
    .nth(panel)
    .locator(".vuuQuickFilters-filter[data-field]")
    .evaluateAll((filters) =>
      filters.map((filter) => (filter as HTMLElement).dataset.field),
    );

/** Adds a quick filter field from the Quick filters tab of the Columns panel. */
const addQuickFilterField = async (page: Page, name: string) => {
  const panel = columnsPanel(page);
  await panel.getByRole("tab", { name: /^Quick filters/ }).click();
  const field = panel.locator(
    `.vuuQuickFilterPicker .vuuItemPicker-availableList .vuuItemPickerListItem[data-name="${name}"]`,
  );
  await field.hover();
  await field.locator(".vuuItemPickerListItem-action").click();
  await panel.getByRole("tab", { name: /^Columns/ }).click();
};

/** Saves the columns in view in a panel as a new set, from the Columns panel. */
const saveColumnSet = async (page: Page, panel: number, name: string) => {
  await panels(page)
    .nth(panel)
    .getByRole("button", { exact: true, name: "Columns" })
    .click();
  const settings = columnsPanel(page);
  await settings
    .getByRole("button", { name: /^Save as (column set|new)…$/ })
    .click();
  const dialog = page.getByRole("dialog", { name: /^Save as/ });
  await dialog.getByRole("textbox").fill(name);
  await dialog.getByRole("button", { exact: true, name: "Save" }).click();
  return settings;
};

test.describe("Vuu Explorer column sets", () => {
  test("Save as in the Columns panel makes a set, shown as a tab", async ({
    mount,
    page,
  }) => {
    await mount(example);
    await openTable(page, "SIMUL.instruments", 1);
    const settings = await saveColumnSet(page, 0, "Reference");

    await expect(settings).toContainText("Reference");
    await expect(columnSetTabs(page, 0)).toHaveText(["Reference"]);
    await expect(columnSetTabs(page, 0).first()).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  test("each panel has its own column sets, even of the same table", async ({
    mount,
    page,
  }) => {
    await mount(example);
    await openTable(page, "SIMUL.instruments", 1);
    await openTable(page, "SIMUL.instruments", 2);
    await saveColumnSet(page, 0, "Reference");

    await expect(columnSetTabs(page, 0)).toHaveText(["Reference"]);
    await expect(columnSetTabs(page, 1)).toHaveCount(0);

    await saveColumnSet(page, 1, "Trading");
    await expect(columnSetTabs(page, 1)).toHaveText(["Trading"]);
    await expect(columnSetTabs(page, 0)).toHaveText(["Reference"]);

    await columnSetTabs(page, 1).first().click({ button: "right" });
    await page.getByRole("menuitem", { name: "Delete…" }).click();
    await page
      .getByRole("dialog", { name: "Delete Trading?" })
      .getByRole("button", { name: "Delete" })
      .click();
    await expect(columnSetTabs(page, 1)).toHaveCount(0);
    await expect(columnSetTabs(page, 0)).toHaveText(["Reference"]);
  });

  test("each column set keeps its own quick filter fields", async ({
    mount,
    page,
  }) => {
    await mount(example);
    await openTable(page, "SIMUL.instruments", 1);
    await saveColumnSet(page, 0, "Reference");
    await addQuickFilterField(page, "currency");
    await expect.poll(() => quickFilterFields(page, 0)).toEqual(["currency"]);

    await saveColumnSet(page, 0, "Trading");
    await addQuickFilterField(page, "exchange");
    await expect
      .poll(() => quickFilterFields(page, 0))
      .toEqual(["currency", "exchange"]);

    await columnSetTabs(page, 0).filter({ hasText: "Reference" }).click();
    await expect.poll(() => quickFilterFields(page, 0)).toEqual(["currency"]);
    await columnSetTabs(page, 0).filter({ hasText: "Trading" }).click();
    await expect
      .poll(() => quickFilterFields(page, 0))
      .toEqual(["currency", "exchange"]);
  });
});
