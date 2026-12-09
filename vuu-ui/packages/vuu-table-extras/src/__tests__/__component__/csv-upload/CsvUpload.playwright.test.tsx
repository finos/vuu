import { test, expect } from "../../../../../../playwright/fixtures";

test.describe("Given a CsvUpload component", () => {
  test("THEN it renders the open dialog with correct initial state", async ({
    mount,
    page,
  }) => {
    await mount("Table/ImportExport/CsvUpload/DefaultCsvUpload");

    await expect(page.locator("[role='dialog']")).toBeVisible();
    await expect(page.locator("[role='dialog']")).toContainText("Import CSV");
    await expect(page.locator(".vuuCsvUpload-dropZone")).toBeVisible();
    await expect(page.locator(".vuuCsvUpload-dropZone")).toContainText(
      "Drop a file here or",
    );
    await expect(
      page.locator("button", { hasText: "BROWSE FILES" }),
    ).toBeVisible();
    await expect(page.locator("button", { hasText: "Import" })).toBeDisabled();
    await expect(page.locator("button", { hasText: "Cancel" })).toBeEnabled();
  });

  test("WHEN Cancel is clicked THEN the onCancel callback is invoked", async ({
    mount,
    page,
  }) => {
    const component = await mount(
      "Table/ImportExport/CsvUpload/CsvUploadWithCancelCallback",
    );

    await page.locator("button", { hasText: "Cancel" }).click();

    await expect(component.locator("[data-testid='cancel-result']")).toHaveText(
      "cancelled",
    );
  });

  test("WHEN open is toggled THEN dialog visibility changes accordingly", async ({
    mount,
    page,
  }) => {
    await mount("Table/ImportExport/CsvUpload/ClosedCsvUpload");

    await expect(page.locator("[role='dialog']")).not.toBeVisible();

    await page.locator("button", { hasText: "Open Upload Dialog" }).click();

    await expect(page.locator("[role='dialog']")).toBeVisible();
  });

  test("WHEN a custom dialogTitle is provided THEN it is rendered in the dialog header", async ({
    mount,
    page,
  }) => {
    await mount("Table/ImportExport/CsvUpload/CsvUploadCustomTitle");

    await expect(page.locator("[role='dialog']")).toContainText(
      "Upload Instruments CSV",
    );
  });

  test("WHEN an empty CSV file (without headers) is uploaded THEN a generic empty file error is displayed", async ({
    mount,
    page,
  }) => {
    await mount("Table/ImportExport/CsvUpload/DefaultCsvUpload");

    await page.locator('input[type="file"]').setInputFiles({
      name: "empty.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(""),
    });

    await expect(page.locator(".saltFileDropZone")).toHaveClass(
      /saltFileDropZone-error/,
      { timeout: 5000 },
    );
    await expect(page.locator(".vuuCsvUpload-dropZone")).toContainText(
      "Validation failed",
    );
    await expect(page.locator(".vuuCsvUpload-errorItem")).toHaveText(
      "CSV file is empty.",
    );
    await expect(page.locator("button", { hasText: "Import" })).toBeDisabled();
  });

  test("WHEN a CSV file with only headers and no data is uploaded THEN a generic empty file error is displayed", async ({
    mount,
    page,
  }) => {
    await mount("Table/ImportExport/CsvUpload/DefaultCsvUpload");

    await page.locator('input[type="file"]').setInputFiles({
      name: "headers-only.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("id,name,price\n"),
    });

    await expect(page.locator(".saltFileDropZone")).toHaveClass(
      /saltFileDropZone-error/,
      { timeout: 5000 },
    );
    await expect(page.locator(".vuuCsvUpload-dropZone")).toContainText(
      "Validation failed",
    );
    await expect(page.locator(".vuuCsvUpload-errorItem")).toHaveText(
      "CSV file is empty.",
    );
    await expect(page.locator("button", { hasText: "Import" })).toBeDisabled();
  });

  test("WHEN a non-CSV document is uploaded THEN a clean invalid file type error is displayed", async ({
    mount,
    page,
  }) => {
    await mount("Table/ImportExport/CsvUpload/DefaultCsvUpload");

    await page.locator('input[type="file"]').setInputFiles({
      name: "document.docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      buffer: Buffer.from('PK\x03\x04\x14\x00"binary content'),
    });

    await expect(page.locator(".saltFileDropZone")).toHaveClass(
      /saltFileDropZone-error/,
      { timeout: 5000 },
    );
    await expect(page.locator(".vuuCsvUpload-dropZone")).toContainText(
      "Validation failed",
    );
    await expect(page.locator(".vuuCsvUpload-errorItem")).toHaveText(
      "Invalid file type. Only .csv files are supported.",
    );
    await expect(page.locator("button", { hasText: "Import" })).toBeDisabled();
  });
});

test.describe("Given a CsvUpload with the instruments schema", () => {
  test("WHEN a CSV with unrecognised column names is selected THEN the drop zone shows error state and Import remains disabled", async ({
    mount,
    page,
  }) => {
    await mount("Table/ImportExport/CsvUpload/CsvUploadWithInstrumentsSchema");

    await page.locator('input[type="file"]').setInputFiles({
      name: "bad-columns.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("symbol,currency,name\nAAPL,USD,Apple\n"),
    });

    await expect(page.locator(".saltFileDropZone")).toHaveClass(
      /saltFileDropZone-error/,
      { timeout: 5000 },
    );
    await expect(page.locator(".vuuCsvUpload-dropZone")).toContainText(
      "Validation failed",
    );
    const errorItems = page.locator(".vuuCsvUpload-errorItem");
    await expect(errorItems).toHaveCount(3);
    await expect(errorItems.nth(0)).toHaveText(
      "isin: CSV must include key column 'isin'.",
    );
    await expect(errorItems.nth(1)).toHaveText(
      "symbol: Column symbol is not present in table schema.",
    );
    await expect(errorItems.nth(2)).toHaveText(
      "name: Column name is not present in table schema.",
    );
    await expect(page.locator("button", { hasText: "Import" })).toBeDisabled();
  });
});

test.describe("Given a CsvUpload with rowDefaults", () => {
  test("WHEN a CSV is imported THEN rowDefaults are merged into rows for absent columns", async ({
    mount,
    page,
  }) => {
    await mount("Table/ImportExport/CsvUpload/CsvUploadWithRowDefaults");

    await page.locator('input[type="file"]').setInputFiles({
      name: "id-only.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("id\nrow-001\n"),
    });

    await expect(page.locator("button", { hasText: "Import" })).toBeEnabled({
      timeout: 5000,
    });
    await page.locator("button", { hasText: "Import" }).click();

    await expect(page.locator('[data-testid="captured-row-0"]')).toContainText(
      '"name":"Default Name"',
      { timeout: 5000 },
    );
    await expect(page.locator('[data-testid="captured-row-0"]')).toContainText(
      '"id":"row-001"',
    );
  });

  test("WHEN a CSV column value is present THEN it takes precedence over rowDefaults", async ({
    mount,
    page,
  }) => {
    await mount("Table/ImportExport/CsvUpload/CsvUploadWithRowDefaults");

    await page.locator('input[type="file"]').setInputFiles({
      name: "both-cols.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("id,name\nrow-001,Explicit Name\n"),
    });

    await expect(page.locator("button", { hasText: "Import" })).toBeEnabled({
      timeout: 5000,
    });
    await page.locator("button", { hasText: "Import" }).click();

    await expect(page.locator('[data-testid="captured-row-0"]')).toContainText(
      '"name":"Explicit Name"',
      { timeout: 5000 },
    );
  });
});

test.describe("Given a CsvUpload where server reports session errors", () => {
  test("WHEN a CSV is uploaded and server flags key already exists THEN Import remains disabled and error is displayed", async ({
    mount,
    page,
  }) => {
    await mount("Table/ImportExport/CsvUpload/CsvUploadWithServerSessionError");

    await page.locator('input[type="file"]').setInputFiles({
      name: "valid-schema.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("id\nrow-001\n"),
    });

    await expect(page.locator(".saltFileDropZone")).toHaveClass(
      /saltFileDropZone-error/,
      { timeout: 5000 },
    );
    await expect(page.locator(".vuuCsvUpload-dropZone")).toContainText(
      "Your file contains errors",
    );
    await expect(page.locator(".vuuCsvUpload-errorItem")).toContainText(
      "Row 1: key already exists",
    );
    await expect(page.locator("button", { hasText: "Import" })).toBeDisabled();
  });
});

test.describe("Given a DataUploadPreview", () => {
  test("uploads CSV rows directly from the toolbar", async ({
    mount,
    page,
  }) => {
    await mount("DataEditing/BuildingBlocks/Editing/TestTableEmptyWithUpload");

    await expect(
      page.getByRole("button", { name: "Upload (preview)" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Upload (direct)" }).click();
    await page.locator('input[type="file"]').setInputFiles({
      name: "test-edit.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "id,description,quantity,price,enabled,externalId\nCSV-001,Direct upload,10,12.5,true,1001\n",
      ),
    });
    await page.getByRole("button", { name: "Import", exact: true }).click();

    await expect(
      page.getByRole("heading", { name: "Upload Data" }),
    ).not.toBeVisible();
    await expect(page.locator(".vuuDatasourceStats-value").last()).toHaveText(
      "1",
    );
  });

  test("allows uploaded rows to be edited and deleted before submission", async ({
    mount,
    page,
  }) => {
    await mount("DataEditing/BuildingBlocks/Editing/TestTableEmptyWithUpload");

    await page.getByRole("button", { name: "Upload (preview)" }).click();
    await page.locator('input[type="file"]').setInputFiles({
      name: "test-edit.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "id,description,quantity,price,enabled,externalId\nCSV-001,Uploaded row,10,12.5,true,1001\nCSV-002,Delete me,20,25,true,1002\n",
      ),
    });
    await page.getByRole("button", { name: "Import", exact: true }).click();

    await expect(
      page.getByRole("heading", { name: "Edit uploaded data" }),
    ).toBeVisible();
    await expect(page.locator(".vuuDataUploadPreview")).toBeVisible();
    await expect(
      page.getByRole("columnheader", { name: "Error column header" }),
    ).toBeVisible();
    await expect(page.locator('input[value="CSV-001"]')).toBeVisible();
    await expect(page.locator(".vuuInlineAddRow")).toHaveCount(0);

    const description = page
      .getByRole("textbox", {
        name: "description",
        exact: true,
      })
      .first();
    await description.fill("Edited upload");
    await description.press("Enter");
    await expect(description).toHaveValue("Edited upload");

    const deletedRow = page
      .locator('input[value="CSV-002"]')
      .locator('xpath=ancestor::*[@role="row"]');
    await deletedRow
      .getByRole("checkbox", { name: "Press space to select row" })
      .click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(deletedRow).toHaveCount(0);

    await page.getByRole("button", { name: "Submit", exact: true }).click();

    await expect(
      page.getByRole("heading", { name: "Edit uploaded data" }),
    ).not.toBeVisible();
    await expect(page.locator(".vuuDatasourceStats-value").last()).toHaveText(
      "1",
    );
  });

  test("allows uploaded rows to be edited with useDataUploadPreview hook and custom consumer table", async ({
    mount,
    page,
  }) => {
    await mount(
      "Table/ImportExport/CsvUploadRpcExample/CsvUploadUseDataUploadPreviewHookExample",
    );

    await expect(page.locator("[role='dialog']")).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles({
      name: "instruments-import.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "bbg,currency,description,exchange,isin,lotSize,ric\nHOOK1 US,USD,Hook Imported One,NASDAQ,US0000000011,100,HOOK1.O\nHOOK2 US,USD,Hook Imported Two,NASDAQ,US0000000012,200,HOOK2.O\n",
      ),
    });

    await expect(
      page.getByRole("button", { name: "Import", exact: true }),
    ).toBeEnabled({ timeout: 5000 });
    await page.getByRole("button", { name: "Import", exact: true }).click();

    await expect(page.locator("[role='dialog']")).not.toBeVisible();
    await expect(
      page.getByTestId("custom-consumer-upload-preview"),
    ).toBeVisible();
    await expect(page.locator('input[value="HOOK1.O"]')).toBeVisible();

    const description = page
      .getByRole("textbox", { name: "description", exact: true })
      .first();
    await description.fill("Edited via Hook");
    await description.press("Enter");
    await expect(description).toHaveValue("Edited via Hook");

    await page.getByRole("button", { name: "Submit", exact: true }).click();

    await expect(
      page.getByTestId("custom-consumer-upload-preview"),
    ).not.toBeVisible();
    await expect(
      page.getByRole("button", { name: "Open Upload Dialog" }),
    ).toBeVisible();
  });
});

test.describe("Given a CsvUpload with a missing key column", () => {
  test("WHEN a CSV missing the key column is selected THEN the drop zone shows error state", async ({
    mount,
    page,
  }) => {
    await mount("Table/ImportExport/CsvUpload/CsvUploadWithInstrumentsSchema");

    // omit isin to trigger a MISSING_KEY_COLUMN error
    await page.locator('input[type="file"]').setInputFiles({
      name: "missing-key.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "bbg,currency,description,exchange,lotSize,ric\nAAPL US,USD,Apple Inc,NASDAQ,120,AAPL.O\n",
      ),
    });

    await expect(page.locator(".saltFileDropZone")).toHaveClass(
      /saltFileDropZone-error/,
      { timeout: 5000 },
    );
  });
});

test.describe("Given a CsvUpload with an import table", () => {
  test("WHEN importSchema is provided THEN the CSV is validated against it and its columns drive the session", async ({
    mount,
    page,
  }) => {
    await mount("Table/ImportExport/CsvUpload/CsvUploadWithImportSchema");

    // 'quantity' is absent from the target table schema, present in the import schema
    await page.locator('input[type="file"]').setInputFiles({
      name: "import-cols.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("id,quantity\nrow-001,10\n"),
    });

    await expect(page.locator("button", { hasText: "Import" })).toBeEnabled({
      timeout: 5000,
    });
    await expect(page.locator(".vuuCsvUpload-dropZone")).not.toContainText(
      "Your file contains errors",
    );

    await page.locator("button", { hasText: "Import" }).click();

    await expect(
      page.locator('[data-testid="session-columns"]'),
    ).toHaveAttribute("data-columns", "id,quantity", { timeout: 5000 });
  });

  test("WHEN a CSV matching the target table but not the import table is selected THEN it is rejected", async ({
    mount,
    page,
  }) => {
    await mount("Table/ImportExport/CsvUpload/CsvUploadWithImportSchema");

    await page.locator('input[type="file"]').setInputFiles({
      name: "target-cols.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("id,name\nrow-001,Widget\n"),
    });

    await expect(page.locator(".saltFileDropZone")).toHaveClass(
      /saltFileDropZone-error/,
      { timeout: 5000 },
    );
    await expect(page.locator(".vuuCsvUpload-errorItem")).toContainText(
      "name: Column name is not present in table schema",
    );
  });

  test("WHEN only importTable is provided THEN the schema is fetched and used for validation", async ({
    mount,
    page,
  }) => {
    await mount("Table/ImportExport/CsvUpload/CsvUploadWithImportTableOnly");

    await page.locator('input[type="file"]').setInputFiles({
      name: "instruments.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "bbg,currency,description,exchange,isin,lotSize,ric\nAAPL US,USD,Apple Inc,NASDAQ,US0378331005,120,AAPL.O\n",
      ),
    });

    await expect(page.locator(".vuuCsvUpload-dropZone")).not.toContainText(
      "Your file contains errors",
      { timeout: 5000 },
    );
    await expect(page.locator("button", { hasText: "Import" })).toBeEnabled();
  });
});

test.describe("Given a CsvUpload with custom validators", () => {
  test("WHEN data violates custom validation THEN the drop zone displays error state and disables import", async ({
    mount,
    page,
  }) => {
    await mount("Table/ImportExport/CsvUpload/CsvUploadWithValidators");

    await page.locator('input[type="file"]').setInputFiles({
      name: "custom-validators.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("id,name,price\nspecial,Normal Name,-5.0\n"),
    });

    await expect(page.locator(".saltFileDropZone")).toHaveClass(
      /saltFileDropZone-error/,
      { timeout: 5000 },
    );
    await expect(page.locator(".vuuCsvUpload-dropZone")).toContainText(
      "Your file contains errors",
    );
    await expect(page.locator(".vuuCsvUpload-dropZone")).toContainText(
      "Please rectify and reupload",
    );
    await expect(page.locator("button", { hasText: "Import" })).toBeDisabled();
  });
});

test.describe("Given a CsvUpload with customHeaders and hasHeaderRow", () => {
  test("WHEN a headerless CSV is uploaded with customHeaders and hasHeaderRow=false THEN rows are imported correctly", async ({
    mount,
    page,
  }) => {
    await mount("Table/ImportExport/CsvUpload/CsvUploadWithCustomHeaders");

    await page.locator('input[type="file"]').setInputFiles({
      name: "headerless.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("item-1,Gadget,9.99\nitem-2,Widget,19.99\n"),
    });

    await expect(page.locator("button", { hasText: "Import" })).toBeEnabled({
      timeout: 5000,
    });
    await page.locator("button", { hasText: "Import" }).click();

    await expect(page.locator('[data-testid="captured-row-0"]')).toContainText(
      '"id":"item-1"',
      { timeout: 5000 },
    );
    await expect(page.locator('[data-testid="captured-row-0"]')).toContainText(
      '"name":"Gadget"',
    );
    await expect(page.locator('[data-testid="captured-row-0"]')).toContainText(
      '"price":9.99',
    );
    await expect(page.locator('[data-testid="captured-row-1"]')).toContainText(
      '"id":"item-2"',
    );
  });
});

test.describe("Given a CsvUpload with headerMapping", () => {
  test("WHEN a CSV with custom headers is uploaded THEN headers are mapped to schema columns and validated", async ({
    mount,
    page,
  }) => {
    await mount("Table/ImportExport/CsvUpload/CsvUploadWithHeaderMapping");

    await page.locator('input[type="file"]').setInputFiles({
      name: "mapped-headers.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("Identifier,Description,Cost\nitem-99,Super Device,49.95\n"),
    });

    await expect(page.locator("button", { hasText: "Import" })).toBeEnabled({
      timeout: 5000,
    });
    await page.locator("button", { hasText: "Import" }).click();

    await expect(page.locator('[data-testid="captured-row-0"]')).toContainText(
      '"id":"item-99"',
      { timeout: 5000 },
    );
    await expect(page.locator('[data-testid="captured-row-0"]')).toContainText(
      '"name":"Super Device"',
    );
    await expect(page.locator('[data-testid="captured-row-0"]')).toContainText(
      '"price":49.95',
    );
  });
});
