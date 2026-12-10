import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../playwright/fixtures";

const example = "VuuExplorer/Explorer/VuuExplorer";

const nav = (page: Page) => page.getByRole("navigation", { name: "Explorer" });

const workspaceList = (page: Page) =>
  nav(page).getByRole("list", { name: "Workspaces" });

const tabs = (page: Page) =>
  page.getByRole("tablist", { name: "Workspace Tabs" }).getByRole("tab");

const visibleWorkspace = (page: Page) =>
  page.locator(".vuuWorkspaceHost-workspace:not([hidden])");

const openTable = async (page: Page, name: string) => {
  await page.getByRole("radio", { name: "Tables" }).click();
  await page.getByRole("button", { exact: true, name: `Open ${name}` }).click();
  await expect(visibleWorkspace(page).getByRole("row").nth(1)).toBeVisible();
};

const showWorkspaces = (page: Page) =>
  page.getByRole("radio", { name: "Workspaces" }).click();

const chooseFromRowMenu = async (page: Page, name: string, item: string) => {
  await workspaceList(page)
    .getByRole("button", { name: `${name} menu` })
    .click();
  await page.getByRole("menuitem", { name: item }).click();
};

test.describe("Vuu Explorer workspaces", () => {
  test("New workspace adds a workspace and its tab", async ({
    mount,
    page,
  }) => {
    await mount(example);
    await showWorkspaces(page);
    await expect(workspaceList(page)).toContainText("Workspace");

    await nav(page).getByRole("button", { name: "New workspace" }).click();
    await expect(
      workspaceList(page).getByRole("button", {
        exact: true,
        name: "Untitled",
      }),
    ).toHaveAttribute("aria-current", "true");
    await expect(tabs(page)).toHaveText(["Workspace", "Untitled"]);
  });

  test("selecting a closed workspace opens it again", async ({
    mount,
    page,
  }) => {
    await mount(example);
    await openTable(page, "SIMUL.instruments");
    await showWorkspaces(page);
    await nav(page).getByRole("button", { name: "New workspace" }).click();
    await page
      .getByRole("tablist", { name: "Workspace Tabs" })
      .getByRole("button", { name: "Workspace menu" })
      .click();
    await page.getByRole("menuitem", { name: "Close" }).click();
    await expect(tabs(page)).toHaveText(["Untitled"]);

    await workspaceList(page)
      .getByRole("button", { exact: true, name: "Workspace" })
      .click();
    await expect(tabs(page)).toHaveText(["Untitled", "Workspace"]);
    await expect(visibleWorkspace(page).getByRole("row").nth(1)).toBeVisible();
  });

  test("Duplicate copies a workspace with its tables", async ({
    mount,
    page,
  }) => {
    await mount(example);
    await openTable(page, "SIMUL.instruments");
    await showWorkspaces(page);

    await chooseFromRowMenu(page, "Workspace", "Duplicate");
    await expect(tabs(page)).toHaveText(["Workspace", "Workspace copy"]);
    await expect(
      workspaceList(page).getByRole("button", {
        exact: true,
        name: "Workspace copy",
      }),
    ).toHaveAttribute("aria-current", "true");
    await expect(visibleWorkspace(page).getByRole("row").nth(1)).toBeVisible();
  });

  test("renaming in the side panel or on the tab renames both", async ({
    mount,
    page,
  }) => {
    await mount(example);
    await showWorkspaces(page);

    await chooseFromRowMenu(page, "Workspace", "Rename");
    const dialog = page.getByRole("dialog", { name: "Rename workspace" });
    await dialog.getByRole("textbox", { name: "Name" }).fill("Prices");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toBeHidden();
    await expect(tabs(page)).toHaveText(["Prices"]);

    await page
      .getByRole("tablist", { name: "Workspace Tabs" })
      .getByRole("button", { name: "Prices menu" })
      .click();
    await page.getByRole("menuitem", { name: "Rename" }).click();
    await page
      .getByRole("dialog", { name: "Rename Tab" })
      .getByRole("textbox")
      .fill("Orders");
    await page.getByRole("button", { name: "Confirm" }).click();
    await expect(tabs(page)).toHaveText(["Orders"]);
    await expect(workspaceList(page)).toHaveText("Orders");
  });

  test("Delete removes a workspace after confirmation", async ({
    mount,
    page,
  }) => {
    await mount(example);
    await nav(page).getByRole("radio", { name: "Workspaces" }).click();
    await nav(page).getByRole("button", { name: "New workspace" }).click();

    await chooseFromRowMenu(page, "Untitled", "Delete");
    const dialog = page.getByRole("dialog", { name: "Delete workspace" });
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(tabs(page)).toHaveText(["Workspace", "Untitled"]);

    await chooseFromRowMenu(page, "Untitled", "Delete");
    await dialog.getByRole("button", { name: "Delete" }).click();
    await expect(tabs(page)).toHaveText(["Workspace"]);
    await expect(workspaceList(page)).toHaveText("Workspace");
  });
});
