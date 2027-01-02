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

const expectTemplate = async (
  page: Page,
  click: () => Promise<void>,
  {
    filename = "items-template.csv",
    header = "id,description,quantity,price",
  } = {},
) => {
  const download = page.waitForEvent("download");
  await click();
  const file = await download;
  expect(file.suggestedFilename()).toBe(filename);
  const path = await file.path();
  const { readFileSync } = await import("node:fs");
  expect(readFileSync(path, "utf8").trim()).toBe(header);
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
  });

  test.describe("in edit mode", () => {
    const startEditing = (page: Page) =>
      page.getByRole("radio", { name: "Edit" }).click();

    const expectMode = (page: Page, mode: "Edit" | "View") =>
      expect(page.getByRole("radio", { name: mode })).toHaveAttribute(
        "aria-checked",
        "true",
      );

    const footerButton = (page: Page, name: string) =>
      page.getByRole("button", { exact: true, name });

    const importFile = async (page: Page, content = CSV) => {
      await page.getByTestId("import-button").click();
      await chooseFile(page, content);
      await expect(importDialog(page)).toContainText("Upload completed");
      await importDialog(page)
        .getByRole("button", { exact: true, name: "Import" })
        .click();
    };

    test("Download template downloads the template", async ({
      mount,
      page,
    }) => {
      await mount(`${EXAMPLES}/DefaultLayout`);
      await startEditing(page);
      await expectTemplate(page, () =>
        page.getByTestId("template-button").click(),
      );
    });

    test("imported rows join the edit session, and Save saves them", async ({
      mount,
      page,
    }) => {
      await mount(`${EXAMPLES}/DefaultLayout`);
      await startEditing(page);
      await importFile(page);
      await expect(importDialog(page)).toHaveCount(0);
      await expectMode(page, "Edit");
      await expect(footerButton(page, "Save")).toBeEnabled();

      await footerButton(page, "Save").click();
      await expectMode(page, "View");
      await expect(dataRows(page)).toHaveCount(2);
      await expect(dataRows(page).first()).toContainText("First item");
    });

    test("Cancel discards the imported rows", async ({ mount, page }) => {
      await mount(`${EXAMPLES}/DefaultLayout`);
      await startEditing(page);
      await importFile(page);
      await expect(importDialog(page)).toHaveCount(0);

      await footerButton(page, "Cancel").click();
      const discardPrompt = page.getByTestId("confirm-discard");
      await expect(discardPrompt).toContainText("Discard changes");
      await discardPrompt.getByRole("button", { name: "Confirm" }).click();
      await expectMode(page, "View");
      await expect(dataRows(page)).toHaveCount(0);
    });

    test("a refused row undoes the import, and the session keeps its rows", async ({
      mount,
      page,
    }) => {
      await mount(`${EXAMPLES}/DefaultLayout`);
      await startEditing(page);
      await importFile(page);
      await expect(importDialog(page)).toHaveCount(0);

      // ITEM-3 is new, ITEM-1 is already in the edit session
      await importFile(
        page,
        [
          "id,description,quantity,price",
          "ITEM-3,Third item,30,3.5",
          "ITEM-1,First item again,10,1.5",
        ].join("\n"),
      );
      await expect(importDialog(page)).toContainText("Row 2:");
      await importDialog(page).getByRole("button", { name: "Cancel" }).click();
      await expect(importDialog(page)).toHaveCount(0);

      await footerButton(page, "Save").click();
      await expectMode(page, "View");
      await expect(dataRows(page)).toHaveCount(2);
      await expect(
        page.getByRole("row").filter({ hasText: "ITEM-3" }),
      ).toHaveCount(0);
    });
  });

  test.describe("with preview", () => {
    const preview = (page: Page) => page.getByTestId("import-preview");

    const previewButton = (page: Page, name: string) =>
      preview(page).getByRole("button", { exact: true, name });

    const openPreview = async (page: Page, content = CSV) => {
      await page.getByTestId("import-button").click();
      await chooseFile(page, content);
      await expect(preview(page)).toBeVisible();
    };

    const editDescription = async (page: Page, value: string) => {
      const description = preview(page)
        .getByRole("textbox", { exact: true, name: "description" })
        .first();
      await description.fill(value);
      await description.press("Enter");
      await expect(description).toHaveValue(value);
    };

    const deleteRow = async (page: Page, id: string) => {
      const row = preview(page)
        .locator(`input[value="${id}"]`)
        .locator('xpath=ancestor::*[@role="row"]');
      await row
        .getByRole("checkbox", { name: "Press space to select row" })
        .click();
      await previewButton(page, "Delete").click();
      await expect(row).toHaveCount(0);
    };

    const startEditing = (page: Page) =>
      page.getByRole("radio", { name: "Edit" }).click();

    const expectMode = (page: Page, mode: "Edit" | "View") =>
      expect(page.getByRole("radio", { name: mode })).toHaveAttribute(
        "aria-checked",
        "true",
      );

    const footerButton = (page: Page, name: string) =>
      page.getByTestId("edit-table").getByRole("button", { exact: true, name });

    test("a file with errors stays in the import dialog", async ({
      mount,
      page,
    }) => {
      await mount(`${EXAMPLES}/PreviewBeforeImport`);
      await page.getByTestId("import-button").click();
      await chooseFile(page, "id,description,quantity\nITEM-1,First item,ten");
      await expect(importDialog(page)).toContainText("Row 1");
      await expect(
        importDialog(page).getByRole("button", { exact: true, name: "Import" }),
      ).toBeDisabled();
      await expect(preview(page)).toHaveCount(0);
    });

    test("choosing a file shows its rows in a preview", async ({
      mount,
      page,
    }) => {
      await mount(`${EXAMPLES}/PreviewBeforeImport`);
      await openPreview(page);
      await expect(importDialog(page)).toContainText("Import items");
      await expect(preview(page).locator('input[value="ITEM-1"]')).toBeVisible();
      await expect(preview(page).locator('input[value="ITEM-2"]')).toBeVisible();
    });

    test("Import saves the rows as they are in the preview", async ({
      mount,
      page,
    }) => {
      await mount(`${EXAMPLES}/PreviewBeforeImport`);
      await openPreview(page);
      await editDescription(page, "Edited item");
      await deleteRow(page, "ITEM-2");
      await previewButton(page, "Import").click();
      await expect(importDialog(page)).toHaveCount(0);
      await expect(dataRows(page)).toHaveCount(1);
      await expect(dataRows(page).first()).toContainText("Edited item");
    });

    test("Cancel discards the rows", async ({ mount, page }) => {
      await mount(`${EXAMPLES}/PreviewBeforeImport`);
      await openPreview(page);
      await previewButton(page, "Cancel").click();
      await expect(importDialog(page)).toHaveCount(0);
      await expect(dataRows(page)).toHaveCount(0);
    });

    test.describe("in edit mode", () => {
      test("Import adds the rows, with the preview's edits, to the edit session", async ({
        mount,
        page,
      }) => {
        await mount(`${EXAMPLES}/PreviewBeforeImport`);
        await startEditing(page);
        await openPreview(page);
        await editDescription(page, "Edited item");
        await deleteRow(page, "ITEM-2");
        await previewButton(page, "Import").click();
        await expect(importDialog(page)).toHaveCount(0);
        await expectMode(page, "Edit");

        await footerButton(page, "Save").click();
        await expectMode(page, "View");
        await expect(dataRows(page)).toHaveCount(1);
        await expect(dataRows(page).first()).toContainText("ITEM-1");
        await expect(dataRows(page).first()).toContainText("Edited item");
      });

      test("Cancel adds nothing to the edit session", async ({
        mount,
        page,
      }) => {
        await mount(`${EXAMPLES}/PreviewBeforeImport`);
        await startEditing(page);
        await openPreview(page);
        await previewButton(page, "Cancel").click();
        await expect(importDialog(page)).toHaveCount(0);
        await expectMode(page, "Edit");
        await expect(footerButton(page, "Save")).toBeDisabled();
      });

      test("a refused row keeps the preview open, with the error", async ({
        mount,
        page,
      }) => {
        await mount(`${EXAMPLES}/PreviewBeforeImport`);
        await startEditing(page);
        await openPreview(page);
        await previewButton(page, "Import").click();
        await expect(importDialog(page)).toHaveCount(0);

        // ITEM-1 is already in the edit session
        await openPreview(
          page,
          [
            "id,description,quantity,price",
            "ITEM-3,Third item,30,3.5",
            "ITEM-1,First item again,10,1.5",
          ].join("\n"),
        );
        await previewButton(page, "Import").click();
        await expect(preview(page).getByRole("alert")).toContainText("Row 2:");
        await previewButton(page, "Cancel").click();
        await expect(importDialog(page)).toHaveCount(0);

        await footerButton(page, "Save").click();
        await expectMode(page, "View");
        await expect(dataRows(page)).toHaveCount(2);
        await expect(
          page.getByRole("row").filter({ hasText: "ITEM-3" }),
        ).toHaveCount(0);
      });
    });
  });

  test("the Examples page imports instruments through the preview", async ({
    mount,
    page,
  }) => {
    await mount("DataEditing/EditableTable/ImportWithPreview");
    // the new row is added after the last instrument, out of view
    const grid = page.getByTestId("table").locator("[aria-rowcount]").first();
    await expect(page.getByTestId("table").getByRole("row").nth(2)).toBeVisible();
    const rowCount = Number(await grid.getAttribute("aria-rowcount"));
    await page.getByTestId("import-button").click();
    await chooseFile(
      page,
      [
        "ric,description,currency,exchange,lotSize,isin,bbg",
        "NEW1.L,New instrument one,GBP,XLON,100,GB0000000001,NEW1 LN",
      ].join("\n"),
    );
    const preview = page.getByTestId("import-preview");
    await expect(preview).toBeVisible();
    await preview.getByRole("button", { exact: true, name: "Import" }).click();
    await expect(importDialog(page)).toHaveCount(0);
    await expect(grid).toHaveAttribute("aria-rowcount", String(rowCount + 1));
  });

  test("with direct editing, Import saves the rows at once", async ({
    mount,
    page,
  }) => {
    await mount(`${EXAMPLES}/DirectEditing`);
    await page.getByTestId("import-button").click();
    await chooseFile(page);
    await expect(importDialog(page)).toContainText("Upload completed");
    await importDialog(page)
      .getByRole("button", { exact: true, name: "Import" })
      .click();
    await expect(importDialog(page)).toHaveCount(0);
    await expect(dataRows(page)).toHaveCount(2);
  });

  test.describe("a headerMapping shared by the template and the import", () => {
    const HEADER = "Item Id,Item Description,Qty,Unit Price";

    test("the template has the mapped headers", async ({ mount, page }) => {
      await mount(`${EXAMPLES}/MappedHeaders`);
      await expectTemplate(
        page,
        () => page.getByTestId("template-button").click(),
        { header: HEADER },
      );
    });

    test("a file with the mapped headers is imported", async ({
      mount,
      page,
    }) => {
      await mount(`${EXAMPLES}/MappedHeaders`);
      await page.getByTestId("import-button").click();
      await chooseFile(page, `${HEADER}\nITEM-1,First item,10,1.5`);
      await expect(importDialog(page)).toContainText("Upload completed");
      await importDialog(page)
        .getByRole("button", { exact: true, name: "Import" })
        .click();
      await expect(dataRows(page)).toHaveCount(1);
      await expect(dataRows(page).first()).toContainText("ITEM-1");
      await expect(dataRows(page).first()).toContainText("First item");
    });
  });

  test.describe("a key generated by the server", () => {
    const HEADER = "description,quantity,price";

    test("the template leaves out the key", async ({ mount, page }) => {
      await mount(`${EXAMPLES}/GeneratedKeys`);
      await expectTemplate(
        page,
        () => page.getByTestId("template-button").click(),
        {
          filename: "template.csv",
          header: `${HEADER},enabled,externalId`,
        },
      );
    });

    test("a file without the key is imported", async ({ mount, page }) => {
      await mount(`${EXAMPLES}/GeneratedKeys`);
      await page.getByTestId("import-button").click();
      await chooseFile(
        page,
        `${HEADER}\nFirst item,10,1.5\nSecond item,20,2.5`,
      );
      await expect(importDialog(page)).toContainText("Upload completed");
      await importDialog(page)
        .getByRole("button", { exact: true, name: "Import" })
        .click();
      await expect(dataRows(page)).toHaveCount(2);
      await expect(dataRows(page).first()).toContainText("First item");
    });

    test("a second file is added to the first", async ({ mount, page }) => {
      await mount(`${EXAMPLES}/GeneratedKeys`);
      for (const [description, count] of [
        ["First file", 1],
        ["Second file", 2],
      ] as const) {
        await page.getByTestId("import-button").click();
        await chooseFile(page, `${HEADER}\n${description},10,1.5`);
        await expect(importDialog(page)).toContainText("Upload completed");
        await importDialog(page)
          .getByRole("button", { exact: true, name: "Import" })
          .click();
        await expect(dataRows(page)).toHaveCount(count);
      }
    });
  });

  test("a file without the key is rejected by default", async ({
    mount,
    page,
  }) => {
    await mount(`${EXAMPLES}/DefaultLayout`);
    await page.getByTestId("import-button").click();
    await chooseFile(page, "description,quantity\nFirst item,10");
    await expect(importDialog(page)).toContainText(
      "CSV must include key column 'id'",
    );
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
