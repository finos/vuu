import { expect, test } from "./fixtures";

const modules = [
  { link: "Module Config Viewer", text: "Manage remote modules" },
  { link: "Users", text: "Set up an application" },
  { link: "Browse", text: "Pick a table" },
  { link: "Baskets", text: "You do not have any baskets set up" },
  { link: "Saved state demo", text: "Clicked 0 times" },
];

for (const { link, text } of modules) {
  test(`${link} loads from its own build`, async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { exact: true, name: link }).click();
    await expect(page.getByText(text).first()).toBeVisible();
  });
}

test("a module saves its layout as a workspace of the portal", async ({
  page,
}) => {
  await page.goto("/tables/browse");
  await page.getByText("modulePermissions", { exact: true }).click();
  await page.getByRole("button", { name: "Save as workspace" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Permissions");
  await page.getByRole("button", { exact: true, name: "Save" }).click();

  await expect(page).toHaveURL(/\/workspaces\//);
  await expect(page.getByRole("link", { name: "Permissions" })).toBeVisible();
  await expect(page.getByText("user-admin-access")).toBeVisible();

  await page.reload();
  await expect(page.getByText("user-admin-access")).toBeVisible();
});
