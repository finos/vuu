import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../playwright/fixtures";

const example = "Shell/SavedState/SavedStateDialog";

const dialog = (page: Page) =>
  page.getByRole("dialog", { name: "Saved state" });
const confirmation = (page: Page) =>
  page.getByRole("dialog", { name: "Clear saved state?" });
const treeItem = (page: Page, name: RegExp) =>
  dialog(page).getByRole("treeitem", { name });

const expand = (page: Page, name: RegExp) =>
  treeItem(page, name).locator(".saltTreeNodeExpansionIcon").first().click();
const toggle = (page: Page, name: RegExp) =>
  treeItem(page, name).locator(".saltTreeNodeTrigger").first().click();

const selectSortOrder = async (page: Page) => {
  await page.getByRole("button", { name: "All saved state…" }).click();
  await expand(page, /^Table,/);
  await toggle(page, /^Sort order,/);
  await expect(dialog(page)).toContainText("1 item selected in 1 application");
};

test.describe("Saved state dialog", () => {
  test("lists saved state by application, in navigation order", async ({
    mount,
    page,
  }) => {
    await mount(example);
    await page.getByRole("button", { name: "All saved state…" }).click();
    const applications = dialog(page).locator(
      '[role="tree"] > [role="treeitem"]',
    );
    await expect(applications).toHaveCount(2);
    await expect(applications.nth(0)).toHaveAttribute(
      "aria-label",
      /^Instruments, version 2/,
    );
    await expect(applications.nth(1)).toHaveAttribute(
      "aria-label",
      /^Orders, version 1/,
    );
    await expand(page, /^Table,/);
    await expect(treeItem(page, /^Sort order,/)).toBeVisible();
    await expect(dialog(page)).toContainText("Nothing selected");
    await expect(
      dialog(page).getByRole("button", { name: "Clear selected…" }),
    ).toBeDisabled();
  });

  test("opens scoped to one application", async ({ mount, page }) => {
    await mount(example);
    await page.getByRole("button", { name: "Orders saved state…" }).click();
    await expect(treeItem(page, /^Orders,/)).toBeVisible();
    await expect(treeItem(page, /^Instruments,/)).toHaveCount(0);
  });

  test("clears the selection once confirmed", async ({ mount, page }) => {
    await mount(example);
    await selectSortOrder(page);
    await dialog(page).getByRole("button", { name: "Clear selected…" }).click();
    await expect(confirmation(page)).toContainText("Instruments");
    await expect(confirmation(page)).toContainText("Sort order");
    await expect(confirmation(page)).toContainText("You can't undo this.");
    await confirmation(page)
      .getByRole("button", { name: "Clear saved state" })
      .click();
    await expect(page.getByText("Saved state cleared")).toBeVisible();
    await expect(treeItem(page, /^Sort order,/)).toHaveCount(0);
    await expect(treeItem(page, /^Column layout,/)).toBeVisible();
    await expect(dialog(page)).toContainText("Nothing selected");
  });

  test("keeps the saved state and selection when cancelled", async ({
    mount,
    page,
  }) => {
    await mount(example);
    await selectSortOrder(page);
    await dialog(page).getByRole("button", { name: "Clear selected…" }).click();
    const cancel = confirmation(page).getByRole("button", { name: "Cancel" });
    await expect(cancel).toBeFocused();
    await cancel.click();
    await expect(confirmation(page)).toHaveCount(0);
    await expect(treeItem(page, /^Sort order,/)).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(dialog(page)).toContainText(
      "1 item selected in 1 application",
    );
  });
});
