import { expect, test } from "../../../../../playwright/fixtures";

const example = "Layout/Workspace/Workspace/WorkspaceDragSource";

test.describe("Workspace drag source", () => {
  test("dragging a palette item into an empty workspace adds it", async ({
    mount,
    page,
  }) => {
    await mount(example);
    const placeholder = page
      .locator(".vuuWorkspaceHost-workspace")
      .first()
      .locator(".vuuGridPlaceholder");
    await expect(placeholder).toBeVisible();
    await expect(page.getByTestId("note")).toHaveCount(0);

    await page.getByTestId("note-palette-item").dragTo(placeholder);

    await expect(page.getByTestId("note")).toHaveText("A note");
  });
});
