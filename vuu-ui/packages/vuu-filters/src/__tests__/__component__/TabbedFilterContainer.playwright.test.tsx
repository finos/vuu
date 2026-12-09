import { test, expect } from "../../../../../playwright/fixtures";



test.describe("Given two TabbedFilterContainers with different values for filterProvider", () => {
  test("Salt core tabs support keyboard navigation without changing another container", async ({
    mount,
    page,
  }) => {
    await mount("Filtering/FilterPanels/TabbedFilterContainer/MultipleTabbedFilterContainers");

    const firstContainer = page.getByTestId("tc-1");
    const secondContainer = page.locator(".vuuTabbedFilterContainer").nth(1);
    const adHocTab = firstContainer.getByRole("tab", { name: "Ad hoc" });
    const savedTab = firstContainer.getByRole("tab", { name: "Saved" });

    await expect(adHocTab).toHaveAttribute("aria-selected", "true");
    await adHocTab.focus();
    await adHocTab.press("ArrowRight");
    await expect(savedTab).toBeFocused();
    await savedTab.press("Enter");

    await expect(savedTab).toHaveAttribute("aria-selected", "true");
    await expect(
      firstContainer.getByRole("tabpanel", { name: "Saved" }),
    ).toBeVisible();
    await expect(
      secondContainer.getByRole("tab", { name: "Ad hoc" }),
    ).toHaveAttribute("aria-selected", "true");

    await savedTab.press("ArrowLeft");
    await expect(adHocTab).toBeFocused();
    await adHocTab.press("Enter");
    await expect(adHocTab).toHaveAttribute("aria-selected", "true");
    await expect(
      firstContainer.getByRole("tabpanel", { name: "Ad hoc" }),
    ).toBeVisible();
  });

  test(`When a filter value is entered 
      Then the local clear and save buttons are enabled
      Then when clear is pressed
      Value is cleared and buttons are disabled`, async ({ mount, page }) => {
    const component = await mount(
      "Filtering/FilterPanels/TabbedFilterContainer/MultipleTabbedFilterContainers",
    );

    const combobox = page.getByTestId("ccy-1").getByRole("combobox");
    const clearButton1 = component
      .getByRole("button", { name: "clear" })
      .nth(0);
    const saveButton1 = component.getByRole("button", { name: "save" }).nth(0);
    const clearButton2 = component
      .getByRole("button", { name: "clear" })
      .nth(1);
    const saveButton2 = component.getByRole("button", { name: "save" }).nth(1);
    await combobox.click();
    const option = page.getByRole("option").first();
    await option.click();

    await expect(combobox).toHaveValue("CAD");
    await expect(clearButton1).toBeEnabled();
    await expect(saveButton1).toBeEnabled();
    await expect(clearButton2).toBeDisabled();
    await expect(saveButton2).toBeDisabled();

    await clearButton1.click();

    await expect(combobox).toHaveValue("");

    await expect(clearButton1).toBeDisabled();
    await expect(saveButton1).toBeDisabled();
    await expect(clearButton2).toBeDisabled();
    await expect(saveButton2).toBeDisabled();
  });

  test(`When a filter value is entered 
      And Saved Filters Tab selected 
      Then no Filter pills are present`, async ({ mount, page }) => {
    await mount("Filtering/FilterPanels/TabbedFilterContainer/MultipleTabbedFilterContainers");

    const combobox = page.getByTestId("ccy-1").getByRole("combobox");
    await combobox.click();
    const option = page.getByRole("option").first();
    await option.click();
    await expect(combobox).toHaveValue("CAD");

    const tab = page.getByTestId("tc-1").getByRole("tab", { name: "Saved" });
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    await expect(
      page.getByTestId("tc-1").locator(".vuuFilterPillNext"),
    ).toHaveCount(0);
  });

  test(`When two filters are entered and save button pressed 
      Then the save dialog is displayed with focus in input
      Press Cancel, dialog is closed`, async ({ mount, page }) => {
    const component = await mount(
      "Filtering/FilterPanels/TabbedFilterContainer/MultipleTabbedFilterContainers",
    );

    await page.getByTestId("ccy-1").getByRole("combobox").click();
    await page.getByRole("option").first().click();

    await page.getByTestId("exchange-1").getByRole("combobox").click();
    await page.getByRole("option").first().click();

    await page
      .getByTestId("tc-1")
      .getByRole("button", { name: "save" })
      .click();

    await expect(page.getByRole("dialog")).toBeInViewport();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Save Filter" })).toBeVisible();
    await expect(dialog.getByPlaceholder("Please enter")).toBeFocused();

    await expect(dialog.getByRole("button", { name: "cancel" })).toBeEnabled();
    await expect(dialog.getByRole("button", { name: "save" })).toBeDisabled();

    await dialog.getByRole("button", { name: "cancel" }).click();
    await expect(page.getByRole("dialog")).not.toBeInViewport();
  });

  test(`When default time value filter is amended and committed 
      Then filter container allows to select another filter and select a value`, async ({
    mount,
    page,
  }) => {
    const component = await mount(
      "Filtering/FilterPanels/TabbedFilterContainer/MultipleTabbedFilterContainers",
    );

    const firstTabContainer = component.getByTestId("tc-1");

    const columnFilter = firstTabContainer.locator(".vuuColumnFilter");
    const inputs = columnFilter.locator("input.vuuTimeInput");
    await expect(inputs).toHaveCount(2);

    await inputs.nth(0).focus();
    await inputs.nth(0).press("Home");

    await page.waitForTimeout(60);
    await page.keyboard.press("1");

    await page.waitForTimeout(60);
    await page.keyboard.press("0");

    await page.waitForTimeout(60);
    await page.keyboard.press(":");

    await page.waitForTimeout(60);
    await page.keyboard.press("0");

    await page.waitForTimeout(60);
    await page.keyboard.press("0");

    await page.waitForTimeout(60);
    await page.keyboard.press(":");

    await page.waitForTimeout(60);
    await page.keyboard.press("0");

    await page.waitForTimeout(60);
    await page.keyboard.press("0");

    await expect(inputs.nth(0)).toHaveValue("10:00:00");
    await inputs.nth(0).press("Enter");

    const combobox = firstTabContainer
      .getByTestId("ccy-1")
      .getByRole("combobox")
      .first();
    await combobox.click();
    const option = page.getByRole("option").first();
    await option.click();
    await expect(combobox).toHaveValue("CAD");
  });

  test.describe("Filter name validation default behaviour", () => {
    test(`When a filter is saved
      Then the filter name is allowed a max length of 25 characters
      `, async ({ mount, page }) => {
      const component = await mount(
        "Filtering/FilterPanels/TabbedFilterContainer/SingleTabbedFilterContainers",
      );

      await page.getByTestId("ccy-1").getByRole("combobox").click();
      await page.getByRole("option").first().click();

      await page
        .getByTestId("tc-1")
        .getByRole("button", { name: "save" })
        .click();

      await expect(page.getByRole("dialog")).toBeInViewport();
      const dialog = page.getByRole("dialog");
      await expect(
        dialog.getByRole("heading", { name: "Save Filter" }),
      ).toBeVisible();
      await expect(dialog.getByPlaceholder("Please enter")).toBeFocused();
      await dialog.getByPlaceholder("Please enter").fill("A".repeat(30));
      await expect(dialog.getByPlaceholder("Please enter")).toHaveValue(
        "A".repeat(25),
      );
    });

    test(`When a saved filter is renamed
      Then the filter name is allowed a max length of 25 characters
      `, async ({ mount, page }) => {
      const component = await mount(
        "Filtering/SavedFilters/SavedFilterPanel/SavedFilterPanelFiveFiltersCustomStyles",
      );

      await page
        .getByRole("button", { name: "TEST FILTER 1" })
        .click({ button: "right" });

      await page.getByRole("menuitem", { name: "Rename" }).click();

      await expect(page.getByRole("dialog")).toBeInViewport();
      const dialog = page.getByRole("dialog");
      await expect(
        dialog.getByRole("heading", { name: "Rename Filter" }),
      ).toBeVisible();
      await expect(dialog.getByPlaceholder("Please enter")).toBeFocused();
      await expect(dialog.getByPlaceholder("Please enter")).toHaveValue(
        "Test Filter 1",
      );
      await dialog.getByPlaceholder("Please enter").fill("A".repeat(30));
      await expect(dialog.getByPlaceholder("Please enter")).toHaveValue(
        "A".repeat(25),
      );
    });
  });

  test.describe("Filter name validation with max length set in the FilterProvider", () => {
    test(`When a filter is saved
      Then the filter name is allowed a max length of 20 characters
      `, async ({ mount, page }) => {
      const component = await mount(
        "Filtering/FilterPanels/TabbedFilterContainer/MultipleTabbedFilterContainers",
      );

      await page.getByTestId("ccy-1").getByRole("combobox").click();
      await page.getByRole("option").first().click();

      await page
        .getByTestId("tc-1")
        .getByRole("button", { name: "save" })
        .click();

      await expect(page.getByRole("dialog")).toBeInViewport();
      const dialog = page.getByRole("dialog");
      await expect(
        dialog.getByRole("heading", { name: "Save Filter" }),
      ).toBeVisible();
      await expect(dialog.getByPlaceholder("Please enter")).toBeFocused();
      await dialog.getByPlaceholder("Please enter").fill("A".repeat(25));
      await expect(dialog.getByPlaceholder("Please enter")).toHaveValue(
        "A".repeat(20),
      );
    });

    test(`When a saved filter is renamed
      Then the filter name is allowed a max length of 20 characters
      `, async ({ mount, page }) => {
      const component = await mount(
        "Filtering/SavedFilters/SavedFilterPanel/SavedFilterPanelOneFilter",
      );

      await page
        .getByRole("button", { name: "TEST FILTER" })
        .click({ button: "right" });

      await page.getByRole("menuitem", { name: "Rename" }).click();

      await expect(page.getByRole("dialog")).toBeInViewport();
      const dialog = page.getByRole("dialog");
      await expect(
        dialog.getByRole("heading", { name: "Rename Filter" }),
      ).toBeVisible();
      await expect(dialog.getByPlaceholder("Please enter")).toBeFocused();
      await expect(dialog.getByPlaceholder("Please enter")).toHaveValue(
        "Test Filter",
      );
      await dialog.getByPlaceholder("Please enter").fill("A".repeat(25));
      await expect(dialog.getByPlaceholder("Please enter")).toHaveValue(
        "A".repeat(20),
      );
    });
  });
});

test.describe("Given a FilterProvider with a saved filter named 'Sterling'", () => {
  test(`When a new filter is saved with the name 'Sterling'
      Then it replaces the saved filter
      And onFiltersSaved reports the change`, async ({ mount, page }) => {
    await mount("Filtering/FilterPanels/TabbedFilterContainer/WithReportedSavedFilters");

    await page.getByTestId("ccy-1").getByRole("combobox").click();
    await page.getByRole("option").first().click();

    await page
      .getByTestId("tc-1")
      .getByRole("button", { name: "save" })
      .click();

    const dialog = page.getByRole("dialog");
    await dialog.getByPlaceholder("Please enter").fill("Sterling");
    await dialog.getByRole("button", { name: "save" }).click();
    await expect(dialog).not.toBeVisible();

    const reportedFilters = page.getByTestId("reported-filters");
    await expect(reportedFilters).not.toBeEmpty();
    const filterDescriptors = JSON.parse(
      (await reportedFilters.textContent()) ?? "",
    );
    const namedFilters = filterDescriptors.filter(
      ({ filter }: { filter: { name?: string } | null }) =>
        filter?.name === "Sterling",
    );
    expect(namedFilters).toHaveLength(1);
    expect(namedFilters[0].id).not.toBe("filter-1");
    expect(namedFilters[0].active).toBe(true);
  });
});
