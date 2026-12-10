import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../playwright/fixtures";

const example = "VuuExplorer/Explorer/VuuExplorer";

const visibleWorkspace = (page: Page) =>
  page.locator(".vuuWorkspaceHost-workspace:not([hidden])");

const openTable = async (page: Page, name: string) => {
  await page.getByRole("radio", { name: "Tables" }).click();
  await page.getByRole("button", { exact: true, name: `Open ${name}` }).click();
  await expect(visibleWorkspace(page).getByRole("row").nth(1)).toBeVisible();
};

test.describe("Vuu Explorer: start screen", () => {
  test("counts the server's tables and modules", async ({ mount, page }) => {
    await mount(example);
    await expect(page.getByText(/^\d+ tables$/)).toBeVisible();
    await expect(page.getByText(/^\d+ modules$/)).toBeVisible();
    await expect(page.getByText("1 workspace", { exact: true })).toBeVisible();
  });

  test("opens a recent workspace", async ({ mount, page }) => {
    await mount(example);
    await openTable(page, "SIMUL.instruments");

    await page.getByRole("button", { name: "Create Tab" }).click();
    const recent = page.getByRole("region", { name: "Recent workspaces" });
    await recent.getByRole("button", { name: "Open Workspace" }).click();

    await expect(recent).toBeHidden();
    await expect(visibleWorkspace(page).getByRole("row").nth(1)).toBeVisible();
  });
});

test.describe("Vuu Explorer: context panel", () => {
  test("the table footer's Columns button opens the columns beside the workspace", async ({
    mount,
    page,
  }) => {
    await mount(example);
    await openTable(page, "SIMUL.instruments");

    await visibleWorkspace(page)
      .getByRole("button", { exact: true, name: "Columns" })
      .click();
    const panel = page.getByRole("complementary", { name: "Table settings" });
    await expect(panel).toBeVisible();
    await expect(
      panel.getByRole("tab", { name: "Table columns", selected: true }),
    ).toBeVisible();

    await panel.getByRole("button", { name: "Close Table settings" }).click();
    await expect(panel).toBeHidden();
  });
});
