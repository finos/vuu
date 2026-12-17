import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../../playwright/fixtures.cjs";

const story = (name: string) => `Table/Columns/ColumnSetPanel/${name}`;

const PRICING = [
  "ticker",
  "issuer",
  "currency",
  "bidPrice",
  "askPrice",
  "midYield",
];

const panel = (page: Page) => page.locator(".vuuColumnSetPanel");

const footerTabs = (page: Page) =>
  page.getByRole("tablist", { name: "Column sets" });

const footerTab = (page: Page, name: string) =>
  footerTabs(page).getByRole("tab", { exact: true, name });

const button = (page: Page, name: string) =>
  panel(page).getByRole("button", { exact: true, name });

const setDropdown = (page: Page) =>
  panel(page).getByRole("combobox", { name: "Column set" });

const columnsInView = (page: Page) =>
  panel(page)
    .locator(
      ".vuuColumnPicker .vuuItemPicker-selectedList [role=option][data-name]",
    )
    .evaluateAll((options) =>
      options.map((option) => (option as HTMLElement).dataset.name),
    );

/** Clicks the add or remove button of an item: it shows on hover. */
const clickItemAction = async (page: Page, listClass: string, name: string) => {
  const option = panel(page).locator(`.${listClass} [data-name="${name}"]`);
  await option.hover();
  await option.locator(".vuuItemPickerListItem-action").click();
};

const showQuickFilters = (page: Page) =>
  panel(page)
    .getByRole("tab", { name: /Quick filters/ })
    .click();

test.describe("ColumnSetPanel", () => {
  test("with no set saved, the panel is the picker with 'Save as column set…'", async ({
    mount,
    page,
  }) => {
    await mount(story("NoColumnSets"));
    await expect(
      panel(page).getByText("Column set", { exact: true }),
    ).toHaveCount(0);
    await expect(footerTabs(page)).toHaveCount(0);
    await expect(button(page, "Revert")).toHaveCount(0);

    await button(page, "Save as column set…").click();
    const dialog = page.getByRole("dialog", { name: "Save as column set" });
    await expect(dialog).toContainText(
      "Saves the 6 columns and 3 quick filters in view.",
    );
    await dialog.getByRole("textbox").fill("Pricing");
    await dialog.getByRole("button", { name: "Save" }).click();

    await expect(
      panel(page).getByRole("status"),
    ).toHaveText("Pricing");
    await expect(footerTabs(page).getByRole("tab")).toHaveText(["Pricing"]);
    await expect(footerTab(page, "Pricing")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(button(page, "Save")).toBeDisabled();
    await expect(button(page, "Revert")).toBeDisabled();
  });

  test("an edit enables Save and Revert; Revert restores the saved set", async ({
    mount,
    page,
  }) => {
    await mount(story("OneColumnSet"));
    await expect(button(page, "Save")).toBeDisabled();
    await clickItemAction(
      page,
      "vuuColumnPicker .vuuItemPicker-availableList",
      "volume",
    );
    await expect(button(page, "Save")).toBeEnabled();
    await expect(button(page, "Revert")).toBeEnabled();
    await expect(
      panel(page).getByRole("tab", { name: "Columns · 7" }),
    ).toBeVisible();

    await button(page, "Revert").click();
    await expect.poll(() => columnsInView(page)).toEqual(PRICING);
    await expect(button(page, "Save")).toBeDisabled();
  });

  test("an edited set is kept by Save", async ({ mount, page }) => {
    await mount(story("EditedColumnSet"));
    await expect(button(page, "Save")).toBeEnabled();
    await button(page, "Save").click();
    await expect(button(page, "Save")).toBeDisabled();
    await expect(button(page, "Revert")).toBeDisabled();
    await expect
      .poll(() => columnsInView(page))
      .toEqual([...PRICING, "benchmarkSpread"]);
  });

  test("a quick filter edit enables Save; quick filters can be filter only", async ({
    mount,
    page,
  }) => {
    await mount(story("OneColumnSet"));
    await showQuickFilters(page);
    const selected = panel(page).locator(
      ".vuuQuickFilterPicker .vuuItemPicker-selectedList",
    );
    await expect(selected.getByText("filter only")).toHaveCount(2);

    const onlyInView = panel(page).getByRole("checkbox", {
      name: "Only columns in view",
    });
    await expect(onlyInView).toBeChecked();
    await expect(
      panel(page).getByRole("img", { name: "Not a visible column" }),
    ).toHaveCount(0);
    await onlyInView.uncheck();
    await expect(
      panel(page)
        .locator(
          '.vuuQuickFilterPicker .vuuItemPicker-availableList [data-name="country"]',
        )
        .getByRole("img", { name: "Not a visible column" }),
    ).toBeVisible();

    await clickItemAction(
      page,
      "vuuQuickFilterPicker .vuuItemPicker-availableList",
      "country",
    );
    await expect(
      panel(page).getByRole("tab", { name: "Quick filters · 4" }),
    ).toBeVisible();
    await expect(button(page, "Save")).toBeEnabled();
    await button(page, "Revert").click();
    await expect(
      panel(page).getByRole("tab", { name: "Quick filters · 3" }),
    ).toBeVisible();
  });

  test("New shows every column; it needs a name; Cancel goes back", async ({
    mount,
    page,
  }) => {
    await mount(story("OneColumnSet"));
    await button(page, "New").click();
    const name = panel(page).getByRole("textbox", { name: /Column set name/ });
    await expect(name).toHaveAttribute("placeholder", "New column set");
    await expect(name).toHaveAttribute("required");
    await expect(
      panel(page).getByRole("tab", { name: "Columns · 46" }),
    ).toBeVisible();
    await expect(
      panel(page).getByRole("tab", { name: "Quick filters · 0" }),
    ).toBeVisible();
    await expect(footerTab(page, "Pricing")).toHaveAttribute(
      "aria-selected",
      "false",
    );
    await expect(button(page, "Save")).toBeDisabled();
    await name.fill("pricing");
    await expect(panel(page)).toContainText(
      "A column set with this name already exists",
    );
    await expect(button(page, "Save")).toBeDisabled();

    await button(page, "Cancel").click();
    await expect(
      panel(page).getByRole("status"),
    ).toHaveText("Pricing");
    await expect.poll(() => columnsInView(page)).toEqual(PRICING);
  });

  test("a new set is saved with its name and becomes a footer tab", async ({
    mount,
    page,
  }) => {
    await mount(story("NewColumnSet"));
    await panel(page)
      .getByRole("textbox", { name: /Column set name/ })
      .fill("All columns");
    await button(page, "Save").click();
    await expect(footerTabs(page).getByRole("tab")).toHaveText([
      "Pricing",
      "All columns",
    ]);
    await expect(footerTab(page, "All columns")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(setDropdown(page)).toHaveText("All columns");
  });

  test("the dropdown and the footer tabs switch sets together", async ({
    mount,
    page,
  }) => {
    await mount(story("SeveralColumnSets"));
    await expect(setDropdown(page)).toHaveText("Pricing");
    await setDropdown(page).click();
    await page.getByRole("option", { name: "Risk" }).click();
    await expect(footerTab(page, "Risk")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect.poll(() => columnsInView(page)).toContain("dv01");

    await footerTab(page, "Trading").click();
    await expect(setDropdown(page)).toHaveText("Trading");
  });

  test("without quick filters, the panel has no Quick filters tab", async ({
    mount,
    page,
  }) => {
    await mount(story("WithoutQuickFilters"));
    await expect(setDropdown(page)).toHaveText("Pricing");
    await expect(panel(page).getByRole("tab")).toHaveText([
      "Columns · 6",
      "Column settings",
    ]);
    await expect(panel(page).locator(".vuuItemPicker")).toHaveCount(1);
  });
});

const settingsForm = (page: Page) =>
  panel(page).locator(".vuuColumnSettingsForm");

const openSettingsFor = async (page: Page, name: string) => {
  await panel(page)
    .locator(
      `.vuuItemPicker-selectedList [data-name="${name}"] .vuuItemPicker-textButton`,
    )
    .click();
  await expect(
    panel(page).getByRole("tab", { name: "Column settings" }),
  ).toHaveAttribute("aria-selected", "true");
};

const setLabel = async (page: Page, label: string) => {
  const input = settingsForm(page)
    .locator(".saltFormField", { hasText: "Label" })
    .getByRole("textbox");
  await input.fill(label);
  await input.press("Enter");
};

test.describe("ColumnSetPanel, column settings", () => {
  test("clicking a column name opens its settings", async ({ mount, page }) => {
    await mount(story("NoColumnSets"));
    await openSettingsFor(page, "issuer");
    await expect(
      settingsForm(page).getByRole("combobox", { name: "Column" }),
    ).toHaveText("Issuer");
    await expect(
      settingsForm(page).getByRole("button", { name: "Previous column" }),
    ).toBeEnabled();
    await settingsForm(page)
      .getByRole("button", { name: "Next column" })
      .click();
    await expect(
      settingsForm(page).getByRole("combobox", { name: "Column" }),
    ).toHaveText("Currency");
  });

  test("a label applies to the table at once; with no set, no Use", async ({
    mount,
    page,
  }) => {
    await mount(story("NoColumnSets"));
    await openSettingsFor(page, "issuer");
    await expect(
      settingsForm(page).getByText("Use", { exact: true }),
    ).toHaveCount(0);
    await expect(button(page, "Save as column set…")).toHaveCount(0);
    await expect(page.locator(".vuuTableHeaderCell-selected")).toHaveText(
      "Issuer",
    );
    await panel(page).getByRole("tab", { name: /^Columns/ }).click();
    await expect(page.locator(".vuuTableHeaderCell-selected")).toHaveCount(0);
    await panel(page).getByRole("tab", { name: "Column settings" }).click();
    await setLabel(page, "Issuer name");
    await expect(
      page.getByRole("columnheader", { name: "Issuer name" }),
    ).toBeVisible();
  });

  test("Always settings don't touch the set; Only in the set enables Save and Revert", async ({
    mount,
    page,
  }) => {
    await mount(story("OneColumnSet"));
    await openSettingsFor(page, "issuer");
    const always = settingsForm(page).getByRole("radio", { name: "Always" });
    const onlyInSet = settingsForm(page).getByRole("radio", {
      name: "Only in Pricing",
    });
    await expect(always).toHaveAttribute("aria-checked", "true");

    await setLabel(page, "Name");
    await expect(
      page.getByRole("columnheader", { name: "Name" }),
    ).toBeVisible();
    await expect(button(page, "Save")).toBeDisabled();

    await onlyInSet.click();
    await expect(onlyInSet).toHaveAttribute("aria-checked", "true");
    await setLabel(page, "Pricing name");
    await expect(
      page.getByRole("columnheader", { name: "Pricing name" }),
    ).toBeVisible();
    await expect(button(page, "Save")).toBeEnabled();

    await button(page, "Revert").click();
    await expect(
      page.getByRole("columnheader", { name: "Name" }),
    ).toBeVisible();
    await expect(always).toHaveAttribute("aria-checked", "true");
  });
});

const nameButton = (page: Page, name: string) =>
  panel(page).locator(
    `.vuuItemPicker-selectedList [data-name="${name}"] .vuuItemPicker-textButton`,
  );

const editSelected = async (page: Page, count: number) => {
  const bar = panel(page).locator(".vuuColumnSetPanel-selection");
  await expect(bar).toContainText(`${count} columns selected`);
  await bar.getByRole("button", { name: "Edit settings" }).click();
  await expect(
    settingsForm(page).getByText(`Columns · ${count}`),
  ).toBeVisible();
};

const setWidth = async (page: Page, width: number) => {
  const input = settingsForm(page)
    .locator(".saltFormField", { hasText: "Width" })
    .getByRole("textbox");
  await input.fill(String(width));
  await input.press("Enter");
};

const headerWidth = async (page: Page, label: string) =>
  (await page.getByRole("columnheader", { name: label }).boundingBox())?.width;

test.describe("ColumnSetPanel, settings for several columns", () => {
  test("Ctrl/Cmd click selects columns; a width applies to them all", async ({
    mount,
    page,
  }) => {
    await mount(story("NoColumnSets"));
    for (const name of ["issuer", "bidPrice", "askPrice"]) {
      await nameButton(page, name).click({ modifiers: ["ControlOrMeta"] });
    }
    await expect(
      panel(page).locator(".vuuItemPickerListItem-marked"),
    ).toHaveCount(3);
    await editSelected(page, 3);
    await expect(page.locator(".vuuTableHeaderCell-selected")).toHaveCount(3);

    await expect(
      settingsForm(page).locator(".saltFormField", { hasText: "Label" }),
    ).toHaveCount(0);
    await expect(settingsForm(page)).toContainText(
      "Formatting is set for columns of one data type. These are string and double.",
    );

    await setWidth(page, 140);
    for (const label of ["Issuer", "Bid Price", "Ask Price"]) {
      expect(await headerWidth(page, label)).toBeCloseTo(140, -1);
    }
  });

  test("Shift click selects a run; Clear drops the selection", async ({
    mount,
    page,
  }) => {
    await mount(story("NoColumnSets"));
    await nameButton(page, "ticker").click({ modifiers: ["ControlOrMeta"] });
    await nameButton(page, "currency").click({ modifiers: ["Shift"] });
    await expect(
      panel(page).locator(".vuuColumnSetPanel-selection"),
    ).toContainText("3 columns selected");
    await panel(page).getByRole("button", { name: "Clear" }).click();
    await expect(
      panel(page).locator(".vuuColumnSetPanel-selection"),
    ).toHaveCount(0);
  });

  test("columns of one type show formatting; one Revert undoes a change to them all", async ({
    mount,
    page,
  }) => {
    await mount(story("OneColumnSet"));
    await nameButton(page, "bidPrice").click({ modifiers: ["ControlOrMeta"] });
    await nameButton(page, "askPrice").click({ modifiers: ["ControlOrMeta"] });
    await editSelected(page, 2);
    await expect(settingsForm(page)).not.toContainText(
      "Formatting is set for columns of one data type",
    );
    await expect(settingsForm(page).getByText("Number of decimals")).toBeVisible();

    const before = await headerWidth(page, "Bid Price");
    await settingsForm(page)
      .getByRole("radio", { name: "Only in Pricing" })
      .click();
    await setWidth(page, 150);
    expect(await headerWidth(page, "Bid Price")).toBeCloseTo(150, -1);
    expect(await headerWidth(page, "Ask Price")).toBeCloseTo(150, -1);

    await button(page, "Revert").click();
    expect(await headerWidth(page, "Bid Price")).toBeCloseTo(before ?? 0, -1);
  });
});
