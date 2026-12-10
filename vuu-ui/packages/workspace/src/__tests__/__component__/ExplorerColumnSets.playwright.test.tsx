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

test.describe("Vuu Explorer column sets", () => {
  test("a table's column sets are shared by its panels, each showing its own", async ({
    mount,
    page,
  }) => {
    await mount(example);
    await openTable(page, "SIMUL.instruments", 1);
    await openTable(page, "SIMUL.instruments", 2);

    await panels(page)
      .nth(0)
      .getByRole("button", { name: "New column set" })
      .click();
    const dialog = page.getByRole("dialog", { name: "New column set" });
    await dialog.getByRole("textbox").fill("Reference");
    await dialog.getByRole("button", { name: "Create" }).click();

    await expect(columnSetTabs(page, 0)).toHaveText(["Reference"]);
    await expect(columnSetTabs(page, 0).first()).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(columnSetTabs(page, 1)).toHaveText(["Reference"]);
    await expect(columnSetTabs(page, 1).first()).toHaveAttribute(
      "aria-selected",
      "false",
    );

    await columnSetTabs(page, 1).first().click({ button: "right" });
    await page.getByRole("menuitem", { name: "Delete…" }).click();
    await page
      .getByRole("dialog", { name: "Delete Reference?" })
      .getByRole("button", { name: "Delete" })
      .click();
    await expect(columnSetTabs(page, 0)).toHaveCount(0);
    await expect(columnSetTabs(page, 1)).toHaveCount(0);
  });

  test("the Columns panel shows the set in view", async ({ mount, page }) => {
    await mount(example);
    await openTable(page, "SIMUL.instruments", 1);
    await panels(page).getByRole("button", { name: "New column set" }).click();
    const dialog = page.getByRole("dialog", { name: "New column set" });
    await dialog.getByRole("textbox").fill("Reference");
    await dialog.getByRole("button", { name: "Create" }).click();

    await panels(page)
      .getByRole("button", { exact: true, name: "Columns" })
      .click();
    await expect(
      page.getByRole("complementary", { name: "Table settings" }),
    ).toContainText("Reference");
  });
});
