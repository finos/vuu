import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../playwright/fixtures";

const example = "VuuExplorer/Explorer/VuuExplorer";

const visibleWorkspace = (page: Page) =>
  page.locator(".vuuWorkspaceHost-workspace:not([hidden])");

const openWithKeyboard = async (page: Page, name: string) => {
  await page.getByRole("tab", { name: "Vuu Tables" }).click();
  await page.getByRole("button", { exact: true, name: `Open ${name}` }).focus();
  await page.keyboard.press("Enter");
};

test.describe("Vuu Explorer: open a table without dragging", () => {
  test("Enter on a table starts a workspace with it", async ({
    mount,
    page,
  }) => {
    await mount(example);
    await openWithKeyboard(page, "SIMUL.instruments");

    await expect(page.getByRole("tab", { name: "Workspace" })).toBeVisible();
    const workspace = visibleWorkspace(page);
    await expect(workspace.getByRole("button", { name: "Close" })).toHaveCount(
      1,
    );
    await expect(workspace.getByRole("row").nth(1)).toBeVisible();
  });

  test("Enter on another table adds it beside the open one", async ({
    mount,
    page,
  }) => {
    await mount(example);
    await openWithKeyboard(page, "SIMUL.instruments");
    const workspace = visibleWorkspace(page);
    await expect(workspace.getByRole("button", { name: "Close" })).toHaveCount(
      1,
    );

    await openWithKeyboard(page, "SIMUL.prices");

    await expect(workspace.getByRole("button", { name: "Close" })).toHaveCount(
      2,
    );
    const [first, second] = await workspace
      .getByRole("table")
      .evaluateAll((tables) =>
        tables.map((table) => table.getBoundingClientRect().x),
      );
    expect(second).toBeGreaterThan(first);
  });
});
