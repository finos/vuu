import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../../playwright/fixtures";

const EXAMPLE = "DataEditing/TraderLimits/TraderLimitsActionsMenu";

/**
 * The gallery loads css as strings, for components that inject their own, so
 * the page's stylesheet isn't applied. This is the layout it gives the table.
 */
const PAGE_LAYOUT = `
  .TraderLimits, .TraderLimits-main {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  .TraderLimits-table { flex: 1 1 0; min-height: 0; }
`;

const CSV = [
  "entity_id,metric,scope,period,warning,soft,hard,currency,effective_from,effective_to,owner",
  "DESK-EQD,Max order quantity,,Per order,800,900,1000,USD,,,",
].join("\n");

const mountPage = async (
  mount: (story: string) => Promise<unknown>,
  page: Page,
) => {
  await page.addStyleTag({ content: PAGE_LAYOUT });
  await mount(EXAMPLE);
};

const importDialog = (page: Page) => page.getByRole("dialog");

const openActions = (page: Page) => page.getByTestId("limits-actions").click();

const expectDownload = async (
  page: Page,
  click: () => Promise<void>,
  filename: string,
) => {
  const download = page.waitForEvent("download");
  await click();
  expect((await download).suggestedFilename()).toBe(filename);
};

test.describe("Trader limits, actions menu", () => {
  test("the empty state imports a limit", async ({ mount, page }) => {
    await mountPage(mount, page);
    await page
      .getByTestId("empty-status")
      .getByRole("button", { name: "Import limits" })
      .click();
    await importDialog(page)
      .locator('input[type="file"]')
      .setInputFiles({
        buffer: Buffer.from(CSV),
        mimeType: "text/csv",
        name: "limits.csv",
      });
    await expect(importDialog(page)).toContainText("Upload completed");
    await importDialog(page)
      .getByRole("button", { exact: true, name: "Import" })
      .click();
    await expect(importDialog(page)).toHaveCount(0);
    await expect(page.getByTestId("empty-status")).toHaveCount(0);
    await expect(
      page.getByRole("row").filter({ hasText: "DESK-EQD" }),
    ).toHaveCount(1);
  });

  test("the empty state downloads the template", async ({ mount, page }) => {
    await mountPage(mount, page);
    await expectDownload(
      page,
      () =>
        page
          .getByTestId("empty-status")
          .getByRole("button", { name: "Download template" })
          .click(),
      "limits-template.csv",
    );
  });

  test("Import limits, from the menu, opens the import dialog", async ({
    mount,
    page,
  }) => {
    await mountPage(mount, page);
    await openActions(page);
    await page.getByRole("menuitem", { name: "Import limits" }).click();
    await expect(importDialog(page)).toContainText("Import limits");
  });

  test("Download template, from the menu, downloads the template", async ({
    mount,
    page,
  }) => {
    await mountPage(mount, page);
    await openActions(page);
    await expectDownload(
      page,
      () => page.getByRole("menuitem", { name: "Download template" }).click(),
      "limits-template.csv",
    );
  });

  test("Export limits, from the menu, downloads the limits", async ({
    mount,
    page,
  }) => {
    await mountPage(mount, page);
    await openActions(page);
    await expectDownload(
      page,
      () => page.getByRole("menuitem", { name: "Export limits" }).click(),
      "limits.csv",
    );
  });

  test("the menu is available while editing", async ({ mount, page }) => {
    await mountPage(mount, page);
    await page.getByRole("radio", { name: "Edit" }).click();
    await openActions(page);
    await expectDownload(
      page,
      () => page.getByRole("menuitem", { name: "Download template" }).click(),
      "limits-template.csv",
    );
  });
});
