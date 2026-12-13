import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../playwright/fixtures";

const examples = "Layout/ContextPanel/ContextPanel";

const panel = (page: Page) => page.locator(".vuuContextPanel");
const button = (page: Page, name: string) =>
  page.getByRole("button", { exact: true, name });
const closeButton = (page: Page) => button(page, "Close context panel");

const widthOf = async (page: Page) =>
  (await panel(page).boundingBox())?.width ?? 0;

test.describe("ContextPanel", () => {
  test("shows, replaces and hides content", async ({ mount, page }) => {
    await mount(`${examples}/InlineContextPanel`);
    await expect(panel(page)).toHaveAttribute("inert");
    await expect(closeButton(page)).toHaveCount(0);

    await button(page, "Show Vodafone").click();
    await expect(page.getByRole("heading", { name: "Vodafone" })).toBeVisible();
    await expect(panel(page)).toContainText("Details of VOD.L");
    await expect(closeButton(page)).toBeFocused();

    await button(page, "Show BP").click();
    await expect(page.getByRole("heading", { name: "BP" })).toBeVisible();
    await expect(panel(page)).not.toContainText("Details of VOD.L");

    await button(page, "Hide").click();
    await expect(panel(page)).toHaveAttribute("inert");
    await expect(panel(page)).not.toContainText("Details of BP.L");
  });

  test("closes with the close button, and with Escape", async ({
    mount,
    page,
  }) => {
    await mount(`${examples}/InlineContextPanel`);
    await button(page, "Show Vodafone").click();
    await closeButton(page).click();
    await expect(panel(page)).toHaveAttribute("inert");

    await button(page, "Show Vodafone").click();
    await button(page, "Edit VOD.L").focus();
    await page.keyboard.press("Escape");
    await expect(panel(page)).toHaveAttribute("inert");
  });

  test("takes its own column when inline, none as an overlay", async ({
    mount,
    page,
  }) => {
    await mount(`${examples}/InlineContextPanel`);
    await button(page, "Show Vodafone").click();
    await expect.poll(() => widthOf(page)).toBe(300);

    await mount(`${examples}/OverlayContextPanel`);
    await button(page, "Show Vodafone").click();
    await expect(page.getByText("Details of VOD.L")).toBeVisible();
    expect(await widthOf(page)).toBe(0);
  });

  test("a provider without a panel shows content in a Dialog", async ({
    mount,
    page,
  }) => {
    await mount(`${examples}/WithoutContextPanel`);
    await button(page, "Show Vodafone").click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Details of VOD.L");
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  });
});
