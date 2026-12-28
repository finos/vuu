import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../../playwright/fixtures.cjs";

const story = (name: string) => `Table/Columns/TableSettings/${name}`;

const settings = (page: Page) => page.locator(".vuuTableSettings");
const table = (page: Page) => page.locator(".vuuTable");

test.describe("TableSettings", () => {
  test("shows the host's settings first", async ({ mount, page }) => {
    await mount(story("TableSettingsBesideTable"));
    await expect(
      settings(page).getByRole("region", { name: "Show" }),
    ).toBeVisible();
    await expect(
      settings(page).getByRole("switch", { name: "Footer" }),
    ).toBeChecked();
  });

  test("UPPER CASE labels apply to the table at once", async ({
    mount,
    page,
  }) => {
    await mount(story("TableSettingsBesideTable"));
    await expect(
      page.getByRole("columnheader", { name: "isin" }),
    ).toBeVisible();
    await settings(page).getByRole("radio", { name: "UPPER CASE" }).click();
    await expect(
      page.getByRole("columnheader", { name: "ISIN" }),
    ).toBeVisible();
    await settings(page).getByRole("radio", { name: "As named" }).click();
    await expect(
      page.getByRole("columnheader", { name: "isin" }),
    ).toBeVisible();
  });

  test("Fit available space sizes the columns to fill the table", async ({
    mount,
    page,
  }) => {
    await mount(story("TableSettingsBesideTable"));
    const isin = page.getByRole("columnheader", { name: "isin" });
    const before = (await isin.boundingBox())?.width ?? 0;
    const fit = settings(page).getByRole("switch", {
      name: "Fit available space",
    });
    await expect(fit).not.toBeChecked();
    await fit.click();
    await expect(fit).toBeChecked();
    // The 12 columns, 110px each, are squeezed to the table's width.
    await expect
      .poll(async () => {
        const headers = await page.getByRole("columnheader").all();
        let total = 0;
        for (const header of headers) {
          total += (await header.boundingBox())?.width ?? 0;
        }
        const tableWidth = (await table(page).boundingBox())?.width ?? 0;
        return Math.abs(total - tableWidth) < 30;
      })
      .toBe(true);
    expect((await isin.boundingBox())?.width ?? 0).toBeLessThan(before);
    await fit.click();
    await expect
      .poll(async () => Math.round((await isin.boundingBox())?.width ?? 0))
      .toBe(Math.round(before));
  });

  test("grid lines toggle", async ({ mount, page }) => {
    await mount(story("TableSettingsBesideTable"));
    const stripes = settings(page).getByRole("button", { name: "Stripes" });
    await expect(stripes).toHaveAttribute("aria-pressed", "true");
    await expect(table(page).locator(".vuuTable-zebra")).toHaveCount(1);
    await stripes.click();
    await expect(stripes).toHaveAttribute("aria-pressed", "false");
    await expect(table(page).locator(".vuuTable-zebra")).toHaveCount(0);

    const columnLines = settings(page).getByRole("button", {
      name: "Column lines",
    });
    await columnLines.click();
    await expect(table(page).locator(".vuuTable-colLines")).toHaveCount(1);

    await stripes.hover();
    await expect(page.getByRole("tooltip")).toHaveText("Stripes");
  });

  test("default column width applies on Enter", async ({ mount, page }) => {
    await mount(story("TableSettingsBesideTable"));
    const width = settings(page).getByRole("textbox");
    await expect(width).toHaveValue("110");
    await width.fill("150");
    await width.press("Enter");
    await expect(page.getByRole("columnheader", { name: "isin" })).toHaveCSS(
      "width",
      "150px",
    );
  });
});

const viewer = (page: Page) => page.locator(".vuuTableSchemaViewer");
const rows = (page: Page) => viewer(page).locator("tbody tr");

test.describe("TableSchemaViewer", () => {
  test("shows the table, key, range limits and every column", async ({
    mount,
    page,
  }) => {
    await mount(story("SchemaViewer"));
    await expect(viewer(page).getByRole("heading")).toHaveText("Bonds");
    await expect(viewer(page).locator("dl")).toContainText("Keyisin");
    await expect(viewer(page).locator("dl")).toContainText(
      "Range limitsend 1,000,000 · width 10,000",
    );
    const count = await rows(page).count();
    await expect(viewer(page).locator("dl")).toContainText(`Columns${count}`);
    await expect(rows(page).filter({ hasText: "isin" }).first()).toContainText(
      "key",
    );
    await expect(
      viewer(page).locator("tbody").getByLabel("Editable"),
    ).toHaveCount(3);
  });

  test("finds columns by name and type", async ({ mount, page }) => {
    await mount(story("SchemaViewer"));
    await viewer(page)
      .getByRole("textbox", { name: "Find column" })
      .fill("price");
    const names = await rows(page).locator("td:nth-child(2)").allInnerTexts();
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) expect(name.toLowerCase()).toContain("price");

    await viewer(page).getByRole("textbox", { name: "Find column" }).fill("");
    await viewer(page)
      .getByRole("button", { name: /^Boolean/ })
      .click();
    const types = await rows(page).locator("td:nth-child(3)").allInnerTexts();
    expect(new Set(types)).toEqual(new Set(["boolean"]));
  });

  test("shows the JSON and copies it", async ({
    browserName,
    context,
    mount,
    page,
  }) => {
    test.skip(
      browserName !== "chromium",
      "clipboard permissions are Chromium only",
    );
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await mount(story("SchemaViewer"));
    await viewer(page).getByRole("radio", { name: "JSON" }).click();
    const json = viewer(page).getByRole("region", {
      name: "Table schema JSON",
    });
    await expect(json).toContainText('"key": "isin"');
    await viewer(page).getByRole("button", { name: "Copy JSON" }).click();
    await expect(
      viewer(page).getByRole("button", { name: "Copied" }),
    ).toBeVisible();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(JSON.parse(copied).table.table).toBe("Bonds");
    expect(JSON.parse(copied).key).toBe("isin");
  });

  test("narrow, hides the position column", async ({ mount, page }) => {
    await mount(story("SchemaViewerNarrow"));
    await expect(viewer(page).locator("th").first()).toBeHidden();
  });
});

test.describe("DataFormattingDefaultsPanel", () => {
  const panel = (page: Page) => page.locator(".vuuDataFormattingDefaults");

  const couponCells = async (page: Page) => {
    const colIndex = await page
      .locator(`[role="columnheader"][data-column-name="coupon"]`)
      .getAttribute("aria-colindex");
    return page.locator(`[role="cell"][aria-colindex="${colIndex}"]`);
  };

  test("a data type's defaults apply to its columns at once", async ({
    mount,
    page,
  }) => {
    await mount(story("DefaultDataFormatting"));
    await expect(
      panel(page).getByRole("combobox", { exact: true, name: "Data type" }),
    ).toHaveText("double");

    const decimals = panel(page)
      .locator(".saltFormField", { hasText: "Number of decimals" })
      .getByRole("textbox");
    const firstCoupon = (await couponCells(page)).first();
    const before = (await firstCoupon.textContent()) ?? "";
    await decimals.fill("1");
    await decimals.press("Enter");
    await expect((await couponCells(page)).first()).toHaveText(/\.\d$/);
    await expect(panel(page).getByLabel("Preview")).toHaveText(/1,?234\.5/);

    const width = panel(page)
      .locator(".saltFormField", { hasText: "Width" })
      .getByRole("textbox");
    await width.fill("160");
    await width.press("Enter");
    await expect
      .poll(
        async () =>
          (
            await page
              .locator(`[role="columnheader"][data-column-name="coupon"]`)
              .boundingBox()
          )?.width ?? 0,
      )
      .toBeCloseTo(160, -1);

    await panel(page).getByRole("button", { name: "Reset double" }).click();
    await expect(firstCoupon).toHaveText(before);
  });

  test("locale formatting can be turned off for a numeric type", async ({
    mount,
    page,
  }) => {
    await mount(story("DefaultDataFormatting"));
    await expect(panel(page).getByLabel("Preview")).toHaveText("1,234.5");
    await panel(page)
      .getByRole("switch", { name: "Locale formatting" })
      .click();
    await expect(panel(page).getByLabel("Preview")).toHaveText("1234.5");
  });

  test("an integer type has no decimal settings", async ({ mount, page }) => {
    await mount(story("DefaultDataFormatting"));
    await panel(page).getByRole("button", { name: "Next data type" }).click();
    await expect(
      panel(page).getByRole("combobox", { exact: true, name: "Data type" }),
    ).toHaveText("long");
    await expect(panel(page).getByText("Number of decimals")).toHaveCount(0);
    await expect(panel(page).getByText("Align on decimals")).toHaveCount(0);
    await expect(panel(page).getByText("Zero pad decimals")).toHaveCount(0);
    await expect(panel(page).getByLabel("Preview")).toHaveText("1,234,500");
    await panel(page)
      .getByRole("switch", { name: "Locale formatting" })
      .click();
    await expect(panel(page).getByLabel("Preview")).toHaveText("1234500");
  });
});
