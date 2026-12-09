import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../playwright/fixtures";

const example = "VuuExplorer/Explorer/VuuExplorer";

const savedStateDialog = (page: Page) =>
  page.getByRole("dialog", { name: "Saved state" });

const openTable = async (page: Page, name: string) => {
  await page.getByRole("radio", { name: "Tables" }).click();
  await page.getByRole("button", { exact: true, name: `Open ${name}` }).click();
  await expect(
    page
      .locator(".vuuWorkspaceHost-workspace:not([hidden])")
      .getByRole("row")
      .nth(1),
  ).toBeVisible();
};

const saveLayout = async (page: Page, name: string) => {
  await page.getByRole("button", { name: "Save layout" }).click();
  const dialog = page.getByRole("dialog", { name: "Save layout" });
  await dialog.getByRole("textbox", { name: "Name" }).fill(name);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
};

const openSavedState = async (page: Page) => {
  await page
    .getByRole("button", { name: "showcase-user: user menu" })
    .filter({ visible: true })
    .click();
  await page.getByRole("menuitem", { name: "Saved state…" }).click();
  await expect(savedStateDialog(page)).toBeVisible();
};

test.describe("Vuu Explorer saved state", () => {
  test("the user menu opens the Saved state dialog", async ({
    mount,
    page,
  }) => {
    await mount(example);
    await openSavedState(page);
    await expect(savedStateDialog(page)).toContainText("No saved state");
  });

  test("clears a saved layout", async ({ mount, page }) => {
    await mount(example);
    await openTable(page, "SIMUL.instruments");
    await saveLayout(page, "Prices");

    await openSavedState(page);
    const prices = savedStateDialog(page).getByRole("treeitem", {
      name: /^Prices,/,
    });
    await expect(
      savedStateDialog(page).getByRole("treeitem", { name: /^Workspaces,/ }),
    ).toBeVisible();
    await prices.locator(".saltTreeNodeTrigger").first().click();
    await savedStateDialog(page)
      .getByRole("button", { name: "Clear selected…" })
      .click();
    const confirmation = page.getByRole("dialog", {
      name: "Clear saved state?",
    });
    await expect(confirmation).toContainText("Prices");
    await confirmation
      .getByRole("button", { name: "Clear saved state" })
      .click();
    await expect(page.getByText("Saved state cleared")).toBeVisible();
    await expect(prices).toHaveCount(0);

    await page.keyboard.press("Escape");
    await expect(savedStateDialog(page)).toBeHidden();
    await page.getByRole("radio", { name: "Layouts" }).click();
    await expect(
      page.getByRole("navigation", { name: "Explorer" }),
    ).not.toContainText("Prices");
  });
});
