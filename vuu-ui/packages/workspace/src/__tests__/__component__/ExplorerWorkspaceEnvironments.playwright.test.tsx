import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../playwright/fixtures";

const example = "VuuExplorer/Explorer/VuuExplorerEnvironments";

const workspaceList = (page: Page) =>
  page
    .getByRole("navigation", { name: "Explorer" })
    .getByRole("list", { name: "Workspaces" });

const showWorkspaces = (page: Page) =>
  page.getByRole("radio", { name: "Workspaces" }).click();

const newWorkspace = (page: Page) =>
  page
    .getByRole("navigation", { name: "Explorer" })
    .getByRole("button", { name: "New workspace" })
    .click();

const chooseFromRowMenu = async (page: Page, name: string, item: string) => {
  await workspaceList(page)
    .getByRole("button", { name: `${name} menu` })
    .click();
  await page.getByRole("menuitem", { name: item }).click();
};

test.describe("Vuu Explorer workspaces in several environments", () => {
  test("a new workspace is shared by every environment of the app", async ({
    mount,
    page,
  }) => {
    await mount(example, { environment: "uat" });
    await showWorkspaces(page);
    await newWorkspace(page);
    await expect(workspaceList(page)).toContainText("Untitled");
    await expect(workspaceList(page)).not.toContainText("uat only");

    await mount(example, { environment: "prod" });
    await showWorkspaces(page);
    await expect(workspaceList(page)).toContainText("Untitled");
    // The first visit to prod adds no workspace of its own to the shared ones.
    await expect(
      workspaceList(page).getByRole("button", {
        exact: true,
        name: "Workspace",
      }),
    ).toHaveCount(1);
  });

  test("a workspace kept to one environment isn't seen in another", async ({
    mount,
    page,
  }) => {
    await mount(example, { environment: "uat" });
    await showWorkspaces(page);
    await newWorkspace(page);
    await chooseFromRowMenu(page, "Untitled", "Only in uat");
    await expect(workspaceList(page)).toContainText("uat only");

    await mount(example, { environment: "prod" });
    await showWorkspaces(page);
    await expect(workspaceList(page)).not.toContainText("Untitled");

    await mount(example, { environment: "uat" });
    await showWorkspaces(page);
    await chooseFromRowMenu(
      page,
      "Untitled",
      "Share with all showcase environments",
    );
    await expect(workspaceList(page)).not.toContainText("uat only");

    await mount(example, { environment: "prod" });
    await showWorkspaces(page);
    await expect(workspaceList(page)).toContainText("Untitled");
  });
});
