import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../../playwright/fixtures.cjs";

const STORY = "Table/Columns/ColumnSets/ColumnPickerWithColumnSets";

const header = (page: Page) => page.locator(".vuuColumnSetHeader");

const pickerColumns = (page: Page) =>
  page
    .locator(".vuuItemPicker-selectedList [role=option][data-name]")
    .evaluateAll((options) =>
      options.map((option) => (option as HTMLElement).dataset.name),
    );

/** Removes a column in view: its remove button shows on hover. */
const removeColumn = async (page: Page, name: string) => {
  const option = page.locator(
    `.vuuItemPicker-selectedList [data-name="${name}"]`,
  );
  await option.hover();
  await option.locator(".vuuItemPickerListItem-action").click();
};

test.describe("ColumnSetHeader", () => {
  test("the search input takes focus after mount when nothing else has", async ({
    mount,
    page,
  }) => {
    await page.clock.install();
    await mount(STORY);
    await page.clock.runFor(200);
    await expect(page.getByPlaceholder("Find column")).toBeFocused();
  });

  test("a control focused right after mount keeps focus", async ({
    mount,
    page,
  }) => {
    await page.clock.install();
    await mount(STORY);
    const dropdown = header(page).getByRole("combobox", { name: "Column set" });
    await dropdown.focus();
    await page.clock.runFor(200);
    await expect(dropdown).toBeFocused();
  });

  test("the dropdown switches the column set in view", async ({
    mount,
    page,
  }) => {
    await mount(STORY);
    const dropdown = header(page).getByRole("combobox", { name: "Column set" });
    await expect(dropdown).toHaveText("Watchlist");
    expect(await pickerColumns(page)).toEqual([
      "ric",
      "description",
      "currency",
      "exchange",
    ]);

    await dropdown.click();
    await page.getByRole("option", { name: "Screening" }).click();
    await expect(dropdown).toHaveText("Screening");
    await expect
      .poll(() => pickerColumns(page))
      .toEqual(["ric", "description", "price", "lotSize", "notional"]);
  });

  test("an edited set is marked Edited until saved; revert restores the save", async ({
    mount,
    page,
  }) => {
    await mount(STORY);
    const save = header(page).getByRole("button", {
      exact: true,
      name: "Save",
    });
    await expect(save).toBeHidden();

    await removeColumn(page, "currency");
    await expect(header(page)).toContainText("Edited");
    await save.click();
    await expect(save).toBeHidden();
    await expect(header(page)).not.toContainText("Edited");

    await removeColumn(page, "exchange");
    await expect(header(page)).toContainText("Edited");
    await header(page)
      .getByRole("button", { name: "Column set actions" })
      .click();
    await page.getByRole("menuitem", { name: "Revert to saved" }).click();
    await expect
      .poll(() => pickerColumns(page))
      .toEqual(["ric", "description", "exchange"]);
    await expect(header(page)).not.toContainText("Edited");
  });
});
