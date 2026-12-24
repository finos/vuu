import { expect, test } from "../../../../../../playwright/fixtures";

test.describe("useLostConnection", () => {
  test("shows a notification until the connection returns", async ({
    mount,
  }) => {
    const component = await mount(
      "MenusAndNotifications/Notifications/LostConnection/LostConnection",
    );
    const indicator = component.page().locator(".vuuLostConnectionIndicator");

    await component.getByRole("button", { name: "Lose connection" }).click();
    await expect(indicator).toContainText("CONNECTION LOST");
    await expect(indicator).toHaveCount(0);
  });

  test("stops listening when unmounted", async ({ mount }) => {
    const component = await mount(
      "MenusAndNotifications/Notifications/LostConnection/LostConnection",
    );
    const page = component.page();

    await component.getByRole("button", { name: "Stop monitoring" }).click();
    await component.getByRole("button", { name: "Lose connection" }).click();
    await page.waitForTimeout(500);
    await expect(page.locator(".vuuLostConnectionIndicator")).toHaveCount(0);
  });
});
