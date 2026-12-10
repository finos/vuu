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

const openSavedState = async (page: Page) => {
  await page
    .getByRole("button", { name: "showcase-user: user menu" })
    .filter({ visible: true })
    .click();
  await page
    .getByRole("dialog", { name: "User menu" })
    .getByRole("button", { name: /^Saved state/ })
    .click();
  await expect(savedStateDialog(page)).toBeVisible();
};

test.describe("Vuu Explorer saved state", () => {
  test("the user menu opens the Saved state dialog", async ({
    mount,
    page,
  }) => {
    await mount(example);
    await openSavedState(page);
    await expect(
      savedStateDialog(page).getByRole("treeitem", { name: /^Workspace,/ }),
    ).toBeVisible();
  });

  test("clears a workspace", async ({ mount, page }) => {
    await mount(example);
    await openTable(page, "SIMUL.instruments");

    await openSavedState(page);
    const workspace = savedStateDialog(page).getByRole("treeitem", {
      name: /^Workspace,/,
    });
    await expect(
      savedStateDialog(page).getByRole("treeitem", { name: /^Workspaces,/ }),
    ).toBeVisible();
    await workspace.locator(".saltTreeNodeTrigger").first().click();
    await savedStateDialog(page)
      .getByRole("button", { name: "Clear selected…" })
      .click();
    const confirmation = page.getByRole("dialog", {
      name: "Clear saved state?",
    });
    await expect(confirmation).toContainText("Workspace");
    await confirmation
      .getByRole("button", { name: "Clear saved state" })
      .click();
    await expect(page.getByText("Saved state cleared")).toBeVisible();
    await expect(workspace).toHaveCount(0);

    await page.keyboard.press("Escape");
    await expect(savedStateDialog(page)).toBeHidden();
    await page.getByRole("radio", { name: "Workspaces" }).click();
    await expect(
      page.getByRole("navigation", { name: "Explorer" }),
    ).toContainText("No workspaces yet.");
  });
});
