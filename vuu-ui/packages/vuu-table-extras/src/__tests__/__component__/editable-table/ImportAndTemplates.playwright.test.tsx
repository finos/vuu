import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../../playwright/fixtures";

const EXAMPLES = "Docs/DataEditing/12-ImportAndTemplates";

const CSV = [
  "id,description,quantity,price",
  "ITEM-1,First item,10,1.5",
  "ITEM-2,Second item,20,2.5",
].join("\n");

const importDialog = (page: Page) => page.getByRole("dialog");

const chooseFile = (page: Page, content = CSV) =>
  importDialog(page)
    .locator('input[type="file"]')
    .setInputFiles({
      buffer: Buffer.from(content),
      mimeType: "text/csv",
      name: "items.csv",
    });

const dataRows = (page: Page) =>
  page
    .getByRole("row")
    .filter({ has: page.locator('[data-field="description"]') });

const expectTemplate = async (page: Page, click: () => Promise<void>) => {
  const download = page.waitForEvent("download");
  await click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("items-template.csv");
  const path = await file.path();
  const { readFileSync } = await import("node:fs");
  expect(readFileSync(path, "utf8").trim()).toBe(
    "id,description,quantity,price",
  );
};

test.describe("EditableTableContainer csvImport and csvTemplate", () => {
  test.describe("the default layout", () => {
    test("adds Download template and Import to the toolbar", async ({
      mount,
      page,
    }) => {
      await mount(`${EXAMPLES}/DefaultLayout`);
      await expect(page.getByTestId("template-button")).toBeVisible();
      await expect(page.getByTestId("import-button")).toBeVisible();
    });

    test("Download template downloads the template", async ({
      mount,
      page,
    }) => {
      await mount(`${EXAMPLES}/DefaultLayout`);
      await expectTemplate(page, () =>
        page.getByTestId("template-button").click(),
      );
    });

    test("Import adds the rows of a file to the table", async ({
      mount,
      page,
    }) => {
      await mount(`${EXAMPLES}/DefaultLayout`);
      await page.getByTestId("import-button").click();
      await expect(importDialog(page)).toContainText("Import items");
      await chooseFile(page);
      await expect(importDialog(page)).toContainText("Upload completed");
      await importDialog(page)
        .getByRole("button", { exact: true, name: "Import" })
        .click();
      await expect(importDialog(page)).toHaveCount(0);
      await expect(dataRows(page)).toHaveCount(2);
      await expect(dataRows(page).first()).toContainText("First item");
    });

    test("Cancel closes the import dialog and adds nothing", async ({
      mount,
      page,
    }) => {
      await mount(`${EXAMPLES}/DefaultLayout`);
      await page.getByTestId("import-button").click();
      await chooseFile(page);
      await expect(importDialog(page)).toContainText("Upload completed");
      await importDialog(page).getByRole("button", { name: "Cancel" }).click();
      await expect(importDialog(page)).toHaveCount(0);
      await expect(dataRows(page)).toHaveCount(0);
    });

    test("a file with an unknown column is rejected", async ({
      mount,
      page,
    }) => {
      await mount(`${EXAMPLES}/DefaultLayout`);
      await page.getByTestId("import-button").click();
      await chooseFile(page, "id,colour\nITEM-1,red");
      await expect(
        importDialog(page).getByRole("button", { exact: true, name: "Import" }),
      ).toBeDisabled();
      await expect(importDialog(page)).toContainText("colour");
    });

    test("Import is disabled while editing", async ({ mount, page }) => {
      await mount(`${EXAMPLES}/DefaultLayout`);
      await page.getByRole("radio", { name: "Edit" }).click();
      await expect(page.getByTestId("import-button")).toBeDisabled();
    });
  });

  test.describe("your own layout", () => {
    test("the empty state imports a file", async ({ mount, page }) => {
      await mount(`${EXAMPLES}/ActionsAndEmptyState`);
      const empty = page.getByTestId("no-items");
      await empty.getByRole("button", { name: "Import items" }).click();
      await chooseFile(page);
      await expect(importDialog(page)).toContainText("Upload completed");
      await importDialog(page)
        .getByRole("button", { exact: true, name: "Import" })
        .click();
      await expect(dataRows(page)).toHaveCount(2);
      await expect(empty).toHaveCount(0);
    });

    test("the empty state downloads the template", async ({ mount, page }) => {
      await mount(`${EXAMPLES}/ActionsAndEmptyState`);
      await expectTemplate(page, () =>
        page
          .getByTestId("no-items")
          .getByRole("button", { name: "Download template" })
          .click(),
      );
    });

    test("a menu action downloads the template", async ({ mount, page }) => {
      await mount(`${EXAMPLES}/ActionsAndEmptyState`);
      await page.getByRole("button", { name: "Actions" }).click();
      await expectTemplate(page, () =>
        page.getByRole("menuitem", { name: "Download template" }).click(),
      );
    });

    test("a menu action opens the import dialog", async ({ mount, page }) => {
      await mount(`${EXAMPLES}/ActionsAndEmptyState`);
      await page.getByRole("button", { name: "Actions" }).click();
      await page.getByRole("menuitem", { name: "Import items" }).click();
      await expect(importDialog(page)).toContainText("Import items");
    });
  });
});
