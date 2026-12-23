import type { Locator, Page } from "@playwright/test";
import { expect, test } from "../../../../../playwright/fixtures";

const examples = "Layout/ContextPanel/ShellContextPanel";

const shellHost = (page: Page) => page.locator("#vuu-shell-context");
const shellPanel = (page: Page) => shellHost(page).locator("#context-panel");
const button = (page: Page, name: string) =>
  page.getByRole("button", { exact: true, name });

const expectOpen = async (panel: Locator, title: string) => {
  await expect(panel).not.toHaveAttribute("inert");
  await expect(panel.getByRole("heading", { name: title })).toBeVisible();
};
const expectClosed = (panel: Locator) => expect(panel).toHaveAttribute("inert");
const expectPlacement = async (page: Page, placement: string) => {
  await expect(shellHost(page)).toHaveAttribute("data-placement", placement);
  await expect(shellPanel(page)).toContainClass(`vuuContextPanel-${placement}`);
};

test.describe("ShellContextPanel", () => {
  test("shows a module's content with the module's own context", async ({
    mount,
    page,
  }) => {
    await mount(`${examples}/SharedShellPanel`);
    await expectClosed(shellPanel(page));
    await button(page, "Show Orders").click();
    await expectOpen(shellPanel(page), "Orders");
    await expect(shellPanel(page)).toContainText("Content of Orders");
  });

  test("returns focus to the button that opened the panel", async ({
    mount,
    page,
  }) => {
    await mount(`${examples}/SharedShellPanel`);
    await button(page, "Show Orders").click();
    await expect(button(page, "Close context panel")).toBeFocused();
    await button(page, "Close context panel").click();
    await expectClosed(shellPanel(page));
    await expect(button(page, "Show Orders")).toBeFocused();
  });

  test("content is replaced by another module, and only its owner hides it", async ({
    mount,
    page,
  }) => {
    await mount(`${examples}/SharedShellPanel`);
    await button(page, "Show Orders").click();
    await button(page, "Show Baskets").click();
    await expectOpen(shellPanel(page), "Baskets");
    await expect(shellPanel(page)).toContainText("Content of Baskets");
    await expect(shellPanel(page)).not.toContainText("Content of Orders");

    await button(page, "Hide Orders").click();
    await expectOpen(shellPanel(page), "Baskets");
    await button(page, "Hide Baskets").click();
    await expectClosed(shellPanel(page));
  });

  test("closes when the module that owns the content unmounts", async ({
    mount,
    page,
  }) => {
    await mount(`${examples}/SharedShellPanel`);
    await button(page, "Show Baskets").click();
    await button(page, "Unmount Baskets").click();
    await expectClosed(shellPanel(page));
    await expect(page.getByText("Content of Baskets")).toHaveCount(0);
  });

  test("closes on Escape from within the content", async ({ mount, page }) => {
    await mount(`${examples}/SharedShellPanel`);
    await button(page, "Show Orders").click();
    await button(page, "Edit").focus();
    await page.keyboard.press("Escape");
    await expectClosed(shellPanel(page));
  });

  test("a module can have a panel of its own, independent of the shell's", async ({
    mount,
    page,
  }) => {
    await mount(`${examples}/ModulePanel`);
    const modulePanel = page
      .getByTestId("Baskets")
      .locator(".vuuModuleContextPanel .vuuContextPanel");
    await button(page, "Show Baskets").click();
    await expectOpen(modulePanel, "Baskets");
    await expectClosed(shellPanel(page));

    await button(page, "Show Orders").click();
    await expectOpen(shellPanel(page), "Orders");
    await expect(modulePanel).toContainText("Content of Baskets");
  });

  test("overlays the content, unless its owner asks for a column", async ({
    mount,
    page,
  }) => {
    await mount(`${examples}/ClaimOptions`);
    await expectPlacement(page, "overlay");
    await button(page, "Claim inline").click();
    await expectPlacement(page, "inline");

    // it closes the way it opened
    await button(page, "Release inline").click();
    await expectClosed(shellPanel(page));
    await expectPlacement(page, "inline");

    await button(page, "Show Orders").click();
    await expectPlacement(page, "overlay");
  });

  test("the shell can make a column the default", async ({ mount, page }) => {
    await mount(`${examples}/InlineByDefault`);
    await button(page, "Show Orders").click();
    await expectPlacement(page, "inline");
    await button(page, "Claim overlay").click();
    await expectPlacement(page, "overlay");
  });

  test("closes on navigation, unless its owner keeps it", async ({
    mount,
    page,
  }) => {
    await mount(`${examples}/ClaimOptions`);
    await button(page, "Show Orders").click();
    await button(page, "Navigate").click();
    await expectClosed(shellPanel(page));

    await button(page, "Claim kept").click();
    await button(page, "Navigate").click();
    await expectOpen(shellPanel(page), "kept");
    await button(page, "Release kept").click();
    await expectClosed(shellPanel(page));
  });

  test("leaves focus in place for an owner that asks", async ({
    mount,
    page,
  }) => {
    await mount(`${examples}/ClaimOptions`);
    await button(page, "Claim quiet").click();
    await expectOpen(shellPanel(page), "quiet");
    await expect(button(page, "Claim quiet")).toBeFocused();
  });

  test("tells an owner why it lost the panel", async ({ mount, page }) => {
    await mount(`${examples}/ClaimOptions`);
    const released = page.getByTestId("plain-released");
    await button(page, "Claim plain").click();
    await button(page, "Show Orders").click();
    await expect(released).toHaveText("replaced");

    await button(page, "Claim plain").click();
    await expect(released).toHaveText("");
    await button(page, "Close context panel").click();
    await expect(released).toHaveText("close");
  });
});
