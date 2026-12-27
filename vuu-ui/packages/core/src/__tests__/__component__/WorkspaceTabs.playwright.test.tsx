import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../playwright/fixtures";

const example = "Layout/Workspace/Workspace/WorkspaceTabs";

const tabList = (page: Page) =>
  page.getByRole("tablist", { name: "Workspace Tabs" });
const tabs = (page: Page) => tabList(page).getByRole("tab");
const panels = (page: Page) => page.locator(".vuuWorkspaceHost-workspace");

/** Mounts the example, which opens "Workspace", and adds "Untitled". */
const mountWithTwoTabs = async (
  mount: (id: string) => Promise<unknown>,
  page: Page,
) => {
  await mount(example);
  await expect(tabs(page)).toHaveCount(1);
  await page.getByRole("button", { name: "Create Tab" }).click();
  await expect(tabs(page)).toHaveCount(2);
};

test.describe("WorkspaceHost tabs", () => {
  test("Create Tab adds and selects a new workspace", async ({
    mount,
    page,
  }) => {
    await mountWithTwoTabs(mount, page);
    const created = tabs(page).nth(1);
    await expect(created).toHaveText("Untitled");
    await expect(created).toHaveAttribute("aria-selected", "true");
    await expect(tabs(page).first()).toHaveAttribute("aria-selected", "false");
    await expect(panels(page)).toHaveCount(2);
    await expect(panels(page).nth(1)).toBeVisible();
    await expect(panels(page).first()).toBeHidden();
  });

  test("selecting a tab shows its workspace", async ({ mount, page }) => {
    await mountWithTwoTabs(mount, page);
    await tabs(page).first().click();
    await expect(tabs(page).first()).toHaveAttribute("aria-selected", "true");
    await expect(panels(page).first()).toBeVisible();
    await expect(panels(page).nth(1)).toBeHidden();
  });

  test("Rename in the tab menu renames the workspace", async ({
    mount,
    page,
  }) => {
    await mountWithTwoTabs(mount, page);
    await page.getByRole("button", { name: "Untitled menu" }).click();
    await page.getByRole("menuitem", { name: "Rename" }).click();
    const dialog = page.getByRole("dialog", { name: "Rename Tab" });
    const input = dialog.getByRole("textbox");
    await expect(input).toHaveValue("Untitled");
    await input.fill("Trades");
    await dialog.getByRole("button", { name: "Confirm" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(tabs(page).nth(1)).toHaveText("Trades");
  });

  test("cancelling Rename keeps the name", async ({ mount, page }) => {
    await mountWithTwoTabs(mount, page);
    await page.getByRole("button", { name: "Untitled menu" }).click();
    await page.getByRole("menuitem", { name: "Rename" }).click();
    const dialog = page.getByRole("dialog", { name: "Rename Tab" });
    await dialog.getByRole("textbox").fill("Trades");
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(tabs(page).nth(1)).toHaveText("Untitled");
  });

  test("Close in the tab menu closes the workspace", async ({
    mount,
    page,
  }) => {
    await mountWithTwoTabs(mount, page);
    await page.getByRole("button", { name: "Untitled menu" }).click();
    await page.getByRole("menuitem", { name: "Close" }).click();
    await expect(tabs(page)).toHaveCount(1);
    await expect(tabs(page).first()).toHaveAttribute("aria-selected", "true");
    await expect(panels(page)).toHaveCount(1);
    await expect(panels(page).first()).toBeVisible();
  });

  test("Delete on a focused tab closes the workspace", async ({
    mount,
    page,
  }) => {
    await mountWithTwoTabs(mount, page);
    await tabs(page).nth(1).focus();
    await page.keyboard.press("Delete");
    await expect(tabs(page)).toHaveCount(1);
    await expect(tabs(page)).not.toHaveText("Untitled");
  });
});
