import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../playwright/fixtures";

const example = "VuuExplorer/Explorer/VuuExplorer";

const saveLayout = async (page: Page, name: string, group: string) => {
  await page.getByRole("button", { name: "Save layout" }).click();
  const dialog = page.getByRole("dialog", { name: "Save layout" });
  await dialog.getByRole("textbox", { name: "Name" }).fill(name);
  await dialog.getByRole("textbox", { name: "Group" }).fill(group);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
};

const openMyLayouts = (page: Page) =>
  page.getByRole("tab", { name: "My Layouts" }).click();

const layouts = (page: Page) =>
  page.getByRole("navigation", { name: "Explorer" });

const openTileMenu = async (page: Page, name: string, item: string) => {
  await layouts(page)
    .getByRole("button", { name: `${name} menu` })
    .click();
  await page.getByRole("menuitem", { name: item }).click();
};

test.describe("Vuu Explorer saved layouts", () => {
  test("rename changes the name and group of a saved layout", async ({
    mount,
    page,
  }) => {
    await mount(example);
    await saveLayout(page, "Prices", "Equities");
    await openMyLayouts(page);
    await expect(
      layouts(page).getByRole("region", { name: "Equities" }),
    ).toContainText("Prices");

    await openTileMenu(page, "Prices", "Rename");
    const dialog = page.getByRole("dialog", { name: "Rename layout" });
    await expect(dialog.getByRole("textbox", { name: "Name" })).toHaveValue(
      "Prices",
    );
    await dialog.getByRole("textbox", { name: "Name" }).fill("Order flow");
    await dialog.getByRole("textbox", { name: "Group" }).fill("Orders");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toBeHidden();

    await expect(
      layouts(page).getByRole("region", { name: "Orders" }),
    ).toContainText("Order flow");
    await expect(
      layouts(page).getByRole("region", { name: "Equities" }),
    ).toHaveCount(0);
  });

  test("delete removes a saved layout after confirmation", async ({
    mount,
    page,
  }) => {
    await mount(example);
    await saveLayout(page, "Prices", "Equities");
    await openMyLayouts(page);

    await openTileMenu(page, "Prices", "Delete");
    const dialog = page.getByRole("dialog", { name: "Delete layout" });
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(
      layouts(page).getByRole("button", { name: "Open Prices" }),
    ).toBeVisible();

    await openTileMenu(page, "Prices", "Delete");
    await dialog.getByRole("button", { name: "Delete" }).click();
    await expect(
      layouts(page).getByRole("button", { name: "Open Prices" }),
    ).toHaveCount(0);
    await expect(layouts(page)).toContainText("No saved layouts yet");
  });
});
