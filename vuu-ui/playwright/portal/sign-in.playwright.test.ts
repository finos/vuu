import { expect, test } from "./fixtures";

test("the portal starts, and reports that it can't sign in", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Can't reach the sign-in service" }),
  ).toBeVisible();
});
