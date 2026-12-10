import { expect, test } from "../../../../../playwright/fixtures";
import { PwTable } from "@vuu-ui/vuu-playwright-helpers";

test.describe("Table maxScrollEnd", () => {
  test("pressing End stops at row 500 and shows scroll limit notice", async ({
    browserName,
    mount,
    page,
  }) => {
    await mount("DataSources/TestModules/TEST/MaxScrollEndTable");

    const table = new PwTable(page);

    let cell = table.locateCell(2, 1);
    await cell.click();
    await expect(cell).toBeFocused();

    await cell.press("End");

    cell = table.locateCell(501, 1);
    if (browserName === "chromium") {
      await expect(cell).toBeFocused();
    }

    const outOfRangeCell = table.locateCell(502, 1);
    await expect(outOfRangeCell).not.toBeAttached();

    const notice = page.locator(".vuuScrollLimitNotice");
    await expect(notice).toBeVisible();
    await expect(notice).toContainText("There are 500 more rows");
    await expect(notice).toContainText(
      "we only allow scrolling through the first 500",
    );
  });
});
