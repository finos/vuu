import {
  expect,
  test,
  type Locator,
  type Page,
} from "../../../../../playwright/fixtures";

const assertComboboxReady = async (page: Page) => {
  await expect(page.getByRole("combobox")).toBeFocused();
  await expect(page.getByRole("listbox")).toBeVisible();
};

// An option is highlighted a frame after the list opens, until then Enter
// selects nothing.
const selectHighlightedOption = async (combobox: Locator) => {
  await expect(combobox).toBeFocused();
  await expect(combobox).toHaveAttribute("aria-activedescendant", /.+/);
  await combobox.press("Enter");
};

// Complete the first clause with the first column, operator and value
const acceptDefaultValues = async (page: Page) => {
  for (const index of [0, 1, 2]) {
    await selectHighlightedOption(page.getByRole("combobox").nth(index));
  }
};

const selectMenuOption = async (page: Page, name: "AND" | "OR") => {
  const button = page.getByRole("button", { name: "Save" });
  await expect(button).toBeFocused();
  await button.press("ArrowDown");
  await expect(page.getByRole("menu")).toBeVisible();
  await page.getByRole("menuitem", { name }).press("Enter");
};

const selectListItem = async (page: Page, name: string) => {
  const option = page.getByRole("option", { name, exact: true });
  await option.hover();
  await option.click();
};

test.describe("FilterEditor", () => {
  test.describe("WHEN rendered with new FilterClauseModel", () => {
    test("THEN it renders with a single clause, with column field only", async ({
      mount,
      page,
    }) => {
      await mount("Filtering/FilterBar/FilterEditor/NewFilter");
      await expect(page.getByRole("combobox")).toHaveCount(1);
    });

    test("THEN save button is disabled as Clause is invalid", async ({
      mount,
      page,
    }) => {
      await mount("Filtering/FilterBar/FilterEditor/NewFilter");
      await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
    });

    test("THEN it renders with first field focused, ready to select", async ({
      mount,
      page,
    }) => {
      await mount("Filtering/FilterBar/FilterEditor/NewFilter");
      await expect(page.getByRole("combobox")).toBeFocused();
      await expect(page.getByRole("listbox")).toBeVisible();
    });

    test.describe("WHEN rendered with new FilterClauseModel", () => {
      test.describe("WHEN Enter is pressed on default selection", () => {
        test("THEN first column is selected and operator focused", async ({
          mount,
          page,
        }) => {
          await mount("Filtering/FilterBar/FilterEditor/NewFilter");
          await assertComboboxReady(page);
          await selectHighlightedOption(page.getByRole("combobox"));
          await expect(page.getByRole("listbox")).toBeVisible();
          await expect(page.getByRole("combobox")).toHaveCount(2);
          await expect(page.getByRole("combobox").nth(1)).toBeFocused();
        });
      });
    });
  });

  test.describe("Value entry and cancellation", () => {
    test("starts suggestions are illustrative and Save tracks whether text is present", async ({
      mount,
      page,
    }) => {
      await mount("Filtering/FilterBar/FilterEditor/NewFilter");
      await assertComboboxReady(page);
      await selectListItem(page, "description");
      await selectListItem(page, "starts");

      await expect(
        page.getByRole("option", { name: "AAOO.L description" }),
      ).toHaveAttribute("aria-disabled", "true");
      const save = page.getByRole("button", { name: "Save" });
      const value = page.getByRole("combobox").nth(2);
      await expect(save).toBeDisabled();
      await expect(value).toBeFocused();
      await value.fill("A");
      await expect(save).toBeEnabled();
      await value.press("Backspace");
      await expect(save).toBeDisabled();
    });

    for (const key of ["Enter", "Tab"]) {
      test(`typing a starts value then pressing ${key} focuses Save`, async ({
        mount,
        page,
      }) => {
        await mount("Filtering/FilterBar/FilterEditor/NewFilter");
        await selectListItem(page, "description");
        await selectListItem(page, "starts");
        const value = page.getByRole("combobox").nth(2);
        await value.fill("A");
        await value.press(key);

        await expect(page.getByRole("button", { name: "Save" })).toBeFocused();
      });
    }

    test("numeric columns offer only numeric operators", async ({
      mount,
      page,
    }) => {
      await mount("Filtering/FilterBar/FilterEditor/NewFilter");
      await selectListItem(page, "lotSize");

      for (const operator of ["=", "!=", ">", ">=", "<", "<="]) {
        await expect(
          page.getByRole("option", { name: operator, exact: true }),
        ).toBeVisible();
      }
      await expect(
        page.getByRole("option", { name: "starts", exact: true }),
      ).toHaveCount(0);
    });

    for (const key of ["Enter", "Tab"]) {
      test(`typing a numeric value then pressing ${key} enables and focuses Save`, async ({
        mount,
        page,
      }) => {
        await mount("Filtering/FilterBar/FilterEditor/NewFilter");
        await selectListItem(page, "lotSize");
        await selectListItem(page, ">");
        const value = page.getByRole("textbox");
        await value.fill("1000");
        await value.press(key);

        const save = page.getByRole("button", { name: "Save" });
        await expect(save).toBeFocused();
        await expect(save).toBeEnabled();
      });
    }

    test("backspacing past an empty numeric value removes it and returns to operator", async ({
      mount,
      page,
    }) => {
      await mount("Filtering/FilterBar/FilterEditor/NewFilter");
      await selectListItem(page, "lotSize");
      await selectListItem(page, ">");
      const value = page.getByRole("textbox");
      await value.fill("1000");
      for (let i = 0; i < 5; i++) {
        await value.press("Backspace");
      }

      await expect(page.getByRole("combobox")).toHaveCount(2);
      await expect(page.getByRole("combobox").nth(1)).toBeFocused();
      await expect(page.getByRole("listbox")).toBeVisible();
    });

    test("Escape first closes the edit dropdown without closing the editor", async ({
      mount,
      page,
    }) => {
      await mount("Filtering/FilterBar/FilterBar/FilterBarOneSimpleFilter");
      await page
        .locator('.vuuFilterPill[data-index="0"] .vuuSplitButton-trigger')
        .click();
      await page.getByRole("menuitem", { name: "Edit" }).click();
      await expect(page.locator(".vuuFilterEditor")).toBeVisible();
      await expect(page.getByRole("listbox")).toBeVisible();

      await page.keyboard.press("Escape");

      await expect(page.locator(".vuuFilterEditor")).toBeVisible();
      await expect(page.getByRole("listbox")).not.toBeAttached();
    });

    test("Escape from Save closes the editor and restores pill focus", async ({
      mount,
      page,
    }) => {
      await mount("Filtering/FilterBar/FilterBar/FilterBarOneSimpleFilter");
      await page
        .locator('.vuuFilterPill[data-index="0"] .vuuSplitButton-trigger')
        .click();
      await page.getByRole("menuitem", { name: "Edit" }).click();
      await expect(page.getByRole("combobox").first()).toBeFocused();
      const save = page.getByRole("button", { name: "Save" });
      await save.focus();
      await expect(save).toBeFocused();

      await save.press("Escape");

      await expect(page.locator(".vuuFilterEditor")).not.toBeAttached();
      await expect(
        page.getByRole("button", { name: "Filter One" }),
      ).toBeFocused();
    });
  });

  test.describe("WHEN rendered with new FilterClauseModel", () => {
    test.describe("WHEN rendered with new FilterClauseModel", () => {
      test.describe("WHEN Enter is pressed twice to accept default selections", () => {
        test("THEN filter clause value is focused", async ({ mount, page }) => {
          await mount("Filtering/FilterBar/FilterEditor/NewFilter");
          await assertComboboxReady(page);
          await selectHighlightedOption(page.getByRole("combobox"));
          await expect(page.getByRole("listbox")).toBeVisible();
          await selectHighlightedOption(page.getByRole("combobox").nth(1));
          await expect(page.getByRole("listbox")).toBeVisible();
          await expect(page.getByRole("combobox")).toHaveCount(3);
          await expect(page.getByRole("combobox").nth(2)).toBeFocused();
        });
      });
      test.describe("WHEN Enter is pressed three times to accept default selections", () => {
        test("THEN filterClause is valid and Save button is enabled", async ({
          mount,
          page,
        }) => {
          await mount("Filtering/FilterBar/FilterEditor/NewFilter");
          await assertComboboxReady(page);

          await acceptDefaultValues(page);
          await expect(page.getByRole("listbox")).not.toBeAttached();

          await expect(page.getByRole("combobox")).toHaveCount(3);
          await expect(
            page.getByRole("button", { name: "Save" }),
          ).toBeEnabled();
          await expect(
            page.getByRole("button", { name: "Save" }),
          ).toBeFocused();
        });
      });
      test.describe("WHEN Enter is pressed until clause complete, then save pressed", () => {
        test("THEN save button is focused and save callback invoked", async ({
          mount,
          page,
        }) => {
          await mount("Filtering/FilterBar/FilterEditor/NewFilter");
          await assertComboboxReady(page);

          await acceptDefaultValues(page);
          await expect(
            page.getByRole("button", { name: "Save" }),
          ).toBeFocused();
          await page.getByRole("button", { name: "Save" }).press("Enter");
          await expect(
            page.getByRole("button", { name: "Save" }),
          ).toBeFocused();
          await expect(page.getByTestId("save-records")).toHaveValue(
            JSON.stringify([
              {
                column: "bbg",
                op: "=",
                value: "AAOO L",
              },
            ]),
          );
        });
      });
    });
  });

  test.describe("Multi clause filters", () => {
    test.describe("WHEN Enter is pressed until clause complete, then AND pressed", () => {
      test("THEN filter combinator (AND) is rendered", async ({
        mount,
        page,
      }) => {
        await mount("Filtering/FilterBar/FilterEditor/NewFilter");
        await assertComboboxReady(page);

        // accept all the default values
        await acceptDefaultValues(page);

        await selectMenuOption(page, "AND");
        await expect(page.getByRole("button", { name: "and" })).toBeVisible();
        await expect(page.getByRole("button", { name: "and" })).toHaveCount(1);
      });
      test("THEN second clause is created and column focused", async ({
        mount,
        page,
      }) => {
        await mount("Filtering/FilterBar/FilterEditor/NewFilter");
        await assertComboboxReady(page);

        // accept all the default values
        await acceptDefaultValues(page);

        await selectMenuOption(page, "AND");

        await expect(page.getByRole("combobox")).toHaveCount(4);
        await expect(page.getByRole("listbox")).toBeVisible();
        await expect(page.getByRole("combobox").nth(3)).toBeFocused();
        await expect(
          page.getByRole("button", { name: "Save" }),
        ).not.toBeEnabled();
      });
    });

    test.describe("WHEN second clause is completed and SAVE pressed", () => {
      test("THEN two clause filter is saved", async ({ mount, page }) => {
        await mount("Filtering/FilterBar/FilterEditor/NewFilter");
        await assertComboboxReady(page);

        // accept all the default values
        await acceptDefaultValues(page);

        await selectMenuOption(page, "AND");

        const bbg = page.getByRole("option", { name: "bbg" });
        const ccy = page.getByRole("option", { name: "currency" });
        const combobox = page.getByRole("combobox").nth(3);
        await expect(bbg).toBeVisible();
        await expect(bbg).toContainClass("saltOption-active");
        await expect(ccy).toBeVisible();
        await combobox.press("ArrowDown");
        await expect(ccy).toContainClass("saltOption-active");
        await combobox.press("Enter");
        await expect(page.getByRole("combobox")).toHaveCount(5);
        await expect(page.getByRole("listbox")).toBeVisible();

        await selectHighlightedOption(page.getByRole("combobox").nth(4));
        await expect(page.getByRole("listbox")).toBeVisible();
        await selectHighlightedOption(page.getByRole("combobox").nth(5));
        const saveButton = page.getByRole("button", { name: "Save" });
        await expect(saveButton).toBeFocused();
        await expect(saveButton).toBeFocused();
        await saveButton.press("Enter");

        await expect(page.getByTestId("save-records")).toHaveValue(
          JSON.stringify([
            {
              op: "and",
              filters: [
                { column: "bbg", op: "=", value: "AAOO L" },
                { column: "currency", op: "=", value: "CAD" },
              ],
            },
          ]),
        );
      });
    });
  });

  test.describe("Arrow key navigation", () => {
    test.describe("within a single clause filter", () => {
      test.describe("WHEN clause complete and Save button focused, then Shift+Tab pressed", () => {
        test("THEN focus returns to last clause and last value is selected", async ({
          mount,
          page,
        }) => {
          await mount("Filtering/FilterBar/FilterEditor/NewFilter");
          await assertComboboxReady(page);

          // accept all the default values
          await acceptDefaultValues(page);

          const saveButton = page.getByRole("button", { name: "Save" });

          await expect(saveButton).toBeFocused();
          await saveButton.press("Shift+Tab");

          const combo = page.getByRole("combobox").nth(2);
          await expect(combo).toBeFocused();
          await expect(page.getByRole("listbox")).toBeVisible();
          // we can't directly test selected text,  but if we use backspace
          // input text is cleared, indicating that text was selected
          await combo.press("Backspace");
          await expect(combo).toHaveAttribute("value", "");
          await expect(combo).toBeFocused();
        });

        test.describe("AND THEN ArrowLeft is pressed", () => {
          test("THEN focus moves from value to operator and text is selected", async ({
            mount,
            page,
          }) => {
            await mount("Filtering/FilterBar/FilterEditor/NewFilter");
            await assertComboboxReady(page);

            await acceptDefaultValues(page);

            const saveButton = page.getByRole("button", { name: "Save" });

            await expect(saveButton).toBeFocused();
            await saveButton.press("Shift+Tab");

            const combo2 = page.getByRole("combobox").nth(2);
            await expect(combo2).toBeFocused();
            await expect(page.getByRole("listbox")).toBeVisible();
            await combo2.press("ArrowLeft");

            const combo1 = page.getByRole("combobox").nth(1);
            await expect(combo1).toBeFocused();
            await expect(page.getByRole("listbox")).toBeVisible();

            // we can't directly test selected text,  but if we use backspace
            // input text is cleared, indicating that text was selected
            await combo1.press("Backspace");
            await expect(combo1).toHaveAttribute("value", "");
            await expect(combo1).toBeFocused();
          });
        });

        test.describe("AND THEN ArrowLeft is pressed once more", () => {
          test("THEN focus moves from operator to column and text is selected", async ({
            mount,
            page,
          }) => {
            await mount("Filtering/FilterBar/FilterEditor/NewFilter");
            await assertComboboxReady(page);

            await acceptDefaultValues(page);

            const saveButton = page.getByRole("button", { name: "Save" });

            await expect(saveButton).toBeFocused();
            await saveButton.press("Shift+Tab");

            const combo2 = page.getByRole("combobox").nth(2);
            await expect(combo2).toHaveSelection(0, 6);
            await expect(combo2).toBeFocused();
            await expect(page.getByRole("listbox")).toBeVisible();
            await combo2.press("ArrowLeft");

            const combo1 = page.getByRole("combobox").nth(1);
            await expect(combo1).toHaveSelection(0, 1);
            await expect(combo1).toBeFocused();
            await expect(page.getByRole("listbox")).toBeVisible();

            await combo1.press("ArrowLeft");

            const combo0 = page.getByRole("combobox").nth(0);
            await expect(combo0).toHaveSelection(0, 3);
            await expect(combo0).toBeFocused();
            // for some reason this check is flaky in chromium only
            // await expect(page.getByRole("listbox")).toBeVisible();

            await combo0.press("Backspace");
            await expect(combo0).toBeFocused();
            await expect(combo0).toHaveAttribute("value", "");
          });
        });
      });
    });
    test.describe("within a multi clause filter", () => {
      test.describe("WHEN right arrow is repeatedly pressed", () => {
        test("THEN focus moves from field to field, first selecting then deselecting, then across combinators and clauses", async ({
          mount,
          page,
        }) => {
          await mount("Filtering/FilterBar/FilterEditor/EditMultiClauseOrFilter");

          await expect(page.getByRole("combobox")).toHaveCount(6);

          const combo0 = page.getByRole("combobox").nth(0);
          await expect(combo0).toBeFocused();
          await expect(combo0).toHaveSelection(0, 8);

          // One keypress selects text, next deselects, leaving cursor at end
          await combo0.press("ArrowRight");
          await expect(combo0).toHaveSelection(8, 8);
          await combo0.press("ArrowRight");

          const combo1 = page.getByRole("combobox").nth(1);
          await expect(combo1).toBeFocused();
          await expect(combo1).toHaveSelection(0, 1);
          await combo1.press("ArrowRight");
          await expect(combo1).toHaveSelection(1, 1);
          await combo1.press("ArrowRight");

          const combo2 = page.getByRole("combobox").nth(2);
          await expect(combo2).toBeFocused();
          await expect(combo2).toHaveSelection(0, 3);
          await combo2.press("ArrowRight");
          await expect(combo2).toHaveSelection(3, 3);
          await combo2.press("ArrowRight");

          const button = page.getByRole("button", { name: "or" });
          await expect(button).toBeFocused();
          await button.press("ArrowRight");

          const combo3 = page.getByRole("combobox").nth(3);
          await expect(combo3).toBeFocused();
          await expect(combo3).toHaveSelection(0, 8);
          await combo3.press("ArrowRight");
          await expect(combo3).toHaveSelection(8, 8);
          await combo3.press("ArrowRight");

          const combo4 = page.getByRole("combobox").nth(4);
          await expect(combo4).toBeFocused();
          await expect(combo4).toHaveSelection(0, 1);
          await combo4.press("ArrowRight");
          await expect(combo4).toHaveSelection(1, 1);
          await combo4.press("ArrowRight");

          const combo5 = page.getByRole("combobox").nth(5);
          await expect(combo5).toBeFocused();
          await expect(combo5).toHaveSelection(0, 13);
          await combo5.press("ArrowRight");
          await expect(combo5).toHaveSelection(13, 13);

          // // once at the end, we don't go any further without Tabbing
          await combo5.press("ArrowRight");
          await expect(combo5).toBeFocused();
          await expect(combo5).toHaveSelection(13, 13);
        });
      });

      test.describe("WHEN left arrow is repeatedly pressed from end of FilterEditor", () => {
        // this test is flaky. Works 100% with manual interaction. Fails at differernt places in different browsers
        test.skip("THEN focus moves from field to field, first selecting then deselecting, then across combinators and clauses", async ({
          mount,
          page,
        }) => {
          await mount("Filtering/FilterBar/FilterEditor/EditMultiClauseOrFilter");

          await expect(page.getByRole("combobox")).toHaveCount(6);

          const combo = page.getByRole("combobox").nth(0);
          await expect(combo).toBeFocused();
          await expect(combo).toHaveSelection(0, 8);

          const saveButton = page.getByRole("button", { name: "Save" });

          await saveButton.click();
          await expect(saveButton).toBeFocused();
          await saveButton.press("Shift+Tab");

          const combo5 = page.getByRole("combobox").nth(5);
          await expect(combo5).toHaveSelection(0, 13);
          await expect(combo5).toBeFocused();
          await combo5.press("ArrowLeft");

          const combo4 = page.getByRole("combobox").nth(4);
          await expect(combo4).toHaveSelection(0, 1);
          await expect(combo4).toBeFocused();
          await combo4.press("ArrowLeft");

          const combo3 = page.getByRole("combobox").nth(3);
          await expect(combo3).toHaveSelection(0, 8);
          await expect(combo3).toBeFocused();
          await combo3.press("ArrowLeft");

          const button = page.getByRole("button", { name: "or" });
          await expect(button).toBeFocused();
          await button.press("ArrowLeft");

          const combo2 = page.getByRole("combobox").nth(2);
          await expect(combo2).toHaveSelection(0, 3);
          await expect(combo2).toBeFocused();
          await combo2.press("ArrowLeft");

          const combo1 = page.getByRole("combobox").nth(1);
          await expect(combo1).toHaveSelection(0, 1);
          await expect(combo1).toBeFocused();
          await combo1.press("ArrowLeft");

          const combo0 = page.getByRole("combobox").nth(0);
          await expect(combo0).toHaveSelection(0, 8);
          await expect(combo0).toBeFocused();

          // once at the end, we don't go any further without Tabbing
          await combo0.press("ArrowLeft");
          await expect(combo0).toBeFocused();
          await expect(combo0).toHaveSelection(0, 0);
        });
      });
    });
  });

  test.describe("Numeric values", () => {
    test("editing a numeric filter shows the existing value", async ({
      mount,
      page,
    }) => {
      await mount("Filtering/FilterBar/FilterEditor/EditNumericFilter");
      // shown as the shortest exact shorthand
      await expect(page.getByRole("textbox")).toHaveValue("1k");
      await expect(page.getByRole("button", { name: "Save" })).toBeEnabled();
    });

    test("a typed numeric value is saved without pressing Enter", async ({
      mount,
      page,
    }) => {
      await mount("Filtering/FilterBar/FilterEditor/NewFilter");
      await selectListItem(page, "lotSize");
      await selectListItem(page, ">");
      await page.getByRole("textbox").fill("1000");
      const save = page.getByRole("button", { name: "Save" });
      await expect(save).toBeEnabled();
      await save.click();

      await expect(page.getByTestId("save-records")).toHaveValue(
        JSON.stringify([{ column: "lotSize", op: ">", value: 1000 }]),
      );
    });

    for (const text of ["12abc", "10.5"]) {
      test(`'${text}' is not a valid value for an int column`, async ({
        mount,
        page,
      }) => {
        await mount("Filtering/FilterBar/FilterEditor/NewFilter");
        await selectListItem(page, "lotSize");
        await selectListItem(page, ">");
        const value = page.getByRole("textbox");
        await value.fill(text);
        await value.press("Enter");

        await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
        await expect(page.locator(".vuuExpandoInput-error")).toBeVisible();
      });
    }
  });

  test.describe("Scaled decimal values", () => {
    test("scaled decimal columns offer numeric operators", async ({
      mount,
      page,
    }) => {
      await mount("Filtering/FilterBar/FilterEditor/NewFilterAllColumnTypes");
      await selectListItem(page, "notional");
      for (const op of ["=", "!=", ">", ">=", "<", "<="]) {
        await expect(
          page.getByRole("option", { name: op, exact: true }),
        ).toBeVisible();
      }
      await expect(
        page.getByRole("option", { name: "starts", exact: true }),
      ).toHaveCount(0);
    });

    test("a typed value is saved as a decimal string, with the column scale", async ({
      mount,
      page,
    }) => {
      await mount("Filtering/FilterBar/FilterEditor/NewFilterAllColumnTypes");
      await selectListItem(page, "notional");
      await selectListItem(page, ">");
      await page.getByRole("textbox").fill("1,234.56");
      const save = page.getByRole("button", { name: "Save" });
      await expect(save).toBeEnabled();
      await save.click();

      await expect(page.getByTestId("save-records")).toHaveValue(
        JSON.stringify([
          {
            column: "notional",
            op: ">",
            value: "1234.56",
            extendedOptions: { type: "ScaledDecimal", scale: 2 },
          },
        ]),
      );
    });

    test("digits beyond the precision of a double are kept", async ({
      mount,
      page,
    }) => {
      await mount("Filtering/FilterBar/FilterEditor/NewFilterAllColumnTypes");
      await selectListItem(page, "weight");
      await selectListItem(page, "=");
      await page.getByRole("textbox").fill("123456789.12345678");
      await page.getByRole("button", { name: "Save" }).click();

      await expect(page.getByTestId("save-records")).toHaveValue(
        JSON.stringify([
          {
            column: "weight",
            op: "=",
            value: "123456789.12345678",
            extendedOptions: { type: "ScaledDecimal", scale: 8 },
          },
        ]),
      );
    });

    for (const text of ["12abc", "1e3", "1.2.3"]) {
      test(`'${text}' is not a valid scaled decimal value`, async ({
        mount,
        page,
      }) => {
        await mount("Filtering/FilterBar/FilterEditor/NewFilterAllColumnTypes");
        await selectListItem(page, "notional");
        await selectListItem(page, ">");
        const value = page.getByRole("textbox");
        await value.fill(text);
        await value.press("Enter");

        await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
        await expect(page.locator(".vuuExpandoInput-error")).toBeVisible();
      });
    }

    test("editing a scaled decimal filter shows the existing value", async ({
      mount,
      page,
    }) => {
      await mount("Filtering/FilterBar/FilterEditor/EditScaledDecimalFilter");
      await expect(page.getByRole("textbox")).toHaveValue("1234.5678");
      await expect(page.getByRole("button", { name: "Save" })).toBeEnabled();
    });
  });

  test.describe("Boolean values", () => {
    test("boolean columns offer = and != only", async ({ mount, page }) => {
      await mount("Filtering/FilterBar/FilterEditor/NewFilterAllColumnTypes");
      await selectListItem(page, "supported");
      await expect(page.getByRole("option")).toHaveText(["=", "!="]);
    });

    test("the value is a choice of true or false", async ({ mount, page }) => {
      await mount("Filtering/FilterBar/FilterEditor/NewFilterAllColumnTypes");
      await selectListItem(page, "supported");
      await selectListItem(page, "=");
      await expect(page.getByRole("option")).toHaveText(["true", "false"]);
    });

    for (const value of [true, false]) {
      test(`selecting ${value} saves a boolean value`, async ({
        mount,
        page,
      }) => {
        await mount("Filtering/FilterBar/FilterEditor/NewFilterAllColumnTypes");
        await selectListItem(page, "wishlist");
        await selectListItem(page, "!=");
        await selectListItem(page, `${value}`);
        const save = page.getByRole("button", { name: "Save" });
        await expect(save).toBeFocused();
        await save.press("Enter");

        await expect(page.getByTestId("save-records")).toHaveValue(
          JSON.stringify([{ column: "wishlist", op: "!=", value }]),
        );
      });
    }

    test("Enter accepts the default selections", async ({ mount, page }) => {
      await mount("Filtering/FilterBar/FilterEditor/NewFilterAllColumnTypes");
      await selectListItem(page, "supported");
      for (const index of [1, 2]) {
        await selectHighlightedOption(page.getByRole("combobox").nth(index));
      }
      const save = page.getByRole("button", { name: "Save" });
      await expect(save).toBeFocused();
      await save.press("Enter");

      await expect(page.getByTestId("save-records")).toHaveValue(
        JSON.stringify([{ column: "supported", op: "=", value: true }]),
      );
    });

    test("editing a boolean filter shows the existing value", async ({
      mount,
      page,
    }) => {
      await mount("Filtering/FilterBar/FilterEditor/EditBooleanFilter");
      await expect(page.getByRole("combobox").nth(2)).toHaveValue("false");
      await expect(page.getByRole("button", { name: "Save" })).toBeEnabled();
    });
  });

  test.describe("Column types", () => {
    test("columns of every type are offered", async ({ mount, page }) => {
      await mount("Filtering/FilterBar/FilterEditor/NewFilterAllColumnTypes");
      await assertComboboxReady(page);
      for (const name of [
        "side",
        "lotSize",
        "tradeId",
        "price",
        "supported",
        "wishlist",
        "notional",
        "closePrice",
        "fxRate",
        "weight",
        "tradeDate",
      ]) {
        await expect(
          page.getByRole("option", { name, exact: true }),
        ).toBeVisible();
      }
    });
  });

  test.describe("Without typeahead", () => {
    test("a text value can be entered as free text", async ({
      mount,
      page,
    }) => {
      await mount("Filtering/FilterBar/FilterEditor/NewFilterNoTypeahead");
      await selectListItem(page, "currency");
      await selectListItem(page, "=");
      const value = page.getByRole("textbox");
      await expect(value).toBeFocused();
      await value.fill("EUR");
      await value.press("Enter");

      const save = page.getByRole("button", { name: "Save" });
      await expect(save).toBeFocused();
      await save.press("Enter");
      await expect(page.getByTestId("save-records")).toHaveValue(
        JSON.stringify([{ column: "currency", op: "=", value: "EUR" }]),
      );
    });

    test("multiple text values can be entered, comma separated", async ({
      mount,
      page,
    }) => {
      await mount("Filtering/FilterBar/FilterEditor/NewFilterNoTypeahead");
      await selectListItem(page, "currency");
      await selectListItem(page, "in");
      const value = page.getByRole("textbox");
      await value.fill("EUR, GBP");
      await value.press("Enter");

      const save = page.getByRole("button", { name: "Save" });
      await expect(save).toBeFocused();
      await save.press("Enter");
      await expect(page.getByTestId("save-records")).toHaveValue(
        JSON.stringify([
          { column: "currency", op: "in", values: ["EUR", "GBP"] },
        ]),
      );
    });
  });

  test.describe("Save menu", () => {
    test("editing an AND filter offers only AND to add a clause", async ({
      mount,
      page,
    }) => {
      await mount("Filtering/FilterBar/FilterEditor/EditMultiClauseAndFilter");
      await expect(page.getByRole("combobox").first()).toBeFocused();
      const save = page.getByRole("button", { name: "Save" });
      await save.focus();
      await save.press("ArrowDown");
      await expect(page.getByRole("menuitem", { name: "OR" })).toHaveCount(0);
      await page.getByRole("menuitem", { name: "AND" }).press("Enter");

      await expect(page.locator(".vuuFilterClause")).toHaveCount(3);
      await expect(page.locator(".vuuFilterClauseCombinator")).toHaveCount(2);
    });

    test("the menu opens below the Save button, aligned to its left edge", async ({
      mount,
      page,
    }) => {
      await mount("Filtering/FilterBar/FilterEditor/EditMultiClauseAndFilter");
      await expect(page.getByRole("combobox").first()).toBeFocused();
      const save = page.getByRole("button", { name: "Save" });
      await save.focus();
      await save.press("ArrowDown");
      const menu = page.getByRole("menu");
      await expect(menu).toBeVisible();

      // The page may scroll as the menu opens, so measure until both settle.
      await expect(async () => {
        const splitButton = await page.locator(".vuuSplitButton").boundingBox();
        const menuBox = await menu.boundingBox();
        if (!splitButton || !menuBox) {
          throw new Error("Save button or menu has no bounding box");
        }
        expect(menuBox.x).toBeCloseTo(splitButton.x, 0);
        expect(menuBox.y).toBeCloseTo(splitButton.y + splitButton.height, 0);
      }).toPass({ timeout: 2000 });
    });

    test("editing an OR filter does not offer AND", async ({ mount, page }) => {
      await mount("Filtering/FilterBar/FilterEditor/EditMultiClauseOrFilter");
      await expect(page.getByRole("combobox").first()).toBeFocused();
      const save = page.getByRole("button", { name: "Save" });
      await save.focus();
      await save.press("ArrowDown");
      await expect(page.getByRole("menuitem", { name: "OR" })).toBeVisible();
      await expect(page.getByRole("menuitem", { name: "AND" })).toHaveCount(0);
    });
  });

  test.describe("Shift+Tab", () => {
    test("moves back through value, operator and column, then out of the editor", async ({
      mount,
      page,
    }) => {
      await mount("Filtering/FilterBar/FilterEditor/NewFilter");
      // Shift+Tab out of the editor needs somewhere to go: Firefox keeps
      // focus in place when Shift+Tab would leave the page.
      await page.evaluate(() => {
        const input = document.createElement("input");
        input.setAttribute("aria-label", "Before");
        document.body.prepend(input);
      });
      await assertComboboxReady(page);
      await acceptDefaultValues(page);

      const save = page.getByRole("button", { name: "Save" });
      await expect(save).toBeFocused();
      await save.press("Shift+Tab");
      const [column, operator, value] = [0, 1, 2].map((i) =>
        page.getByRole("combobox").nth(i),
      );
      await expect(value).toBeFocused();
      await value.press("Shift+Tab");
      await expect(operator).toBeFocused();
      await operator.press("Shift+Tab");
      await expect(column).toBeFocused();
      await column.press("Shift+Tab");
      await expect(page.getByRole("textbox", { name: "Before" })).toBeFocused();
    });

    test("does not take focus back when focus moves on before the field's text is selected", async ({
      mount,
      page,
    }) => {
      await mount("Filtering/FilterBar/FilterEditor/NewFilter");
      await assertComboboxReady(page);
      await selectHighlightedOption(page.getByRole("combobox"));
      const operator = page.getByRole("combobox").nth(1);
      await expect(operator).toBeFocused();

      // Both focus changes happen in one frame, text is selected in the next
      const focusedElements = await operator.evaluate(async (input) => {
        const before = document.createElement("input");
        before.setAttribute("aria-label", "Before");
        document.body.prepend(before);

        const nextFrame = () =>
          new Promise((resolve) => requestAnimationFrame(resolve));
        const focusedField = () =>
          document.activeElement
            ?.closest("[data-field]")
            ?.getAttribute("data-field") ??
          document.activeElement?.getAttribute("aria-label");

        input.dispatchEvent(
          new KeyboardEvent("keydown", {
            bubbles: true,
            cancelable: true,
            key: "Tab",
            shiftKey: true,
          }),
        );
        const afterShiftTab = focusedField();
        before.focus();
        await nextFrame();
        await nextFrame();
        return [afterShiftTab, focusedField()];
      });

      expect(focusedElements).toEqual(["column", "Before"]);
    });
  });
});

test.describe("Value suggestions", () => {
  test("editing a value suggests all values until text is typed", async ({
    mount,
    page,
  }) => {
    await mount("Filtering/FilterBar/FilterEditor/EditSimplerFilter");
    const value = page.getByRole("combobox").nth(2);
    await expect(value).toHaveValue("EUR");
    await value.click();

    await expect(
      page.getByRole("option", { name: "GBP", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("option", { name: "EUR", exact: true }),
    ).toBeVisible();

    await value.fill("G");
    await expect(
      page.getByRole("option", { name: "GBX", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("option", { name: "EUR", exact: true }),
    ).toHaveCount(0);
  });
  test.describe("WHEN Shift+Tab moves back through a complete clause", () => {
    test("THEN the clause values are unchanged", async ({ mount, page }) => {
      await mount("Filtering/FilterBar/FilterEditor/EditMultiClauseAndFilter");
      const comboboxes = page.getByRole("combobox");
      await expect(comboboxes.first()).toBeFocused();
      await comboboxes.first().press("Tab");
      const save = page.getByRole("button", { name: "Save" });
      await expect(save).toBeFocused();

      await save.press("Shift+Tab");
      await expect(comboboxes.nth(5)).toBeFocused();
      await expect(page.getByRole("listbox")).toBeVisible();
      await comboboxes.nth(5).press("Shift+Tab");
      await expect(comboboxes.nth(4)).toBeFocused();
      await expect(page.getByRole("listbox")).toBeVisible();
      await comboboxes.nth(4).press("Shift+Tab");
      await expect(comboboxes.nth(3)).toBeFocused();

      await expect(comboboxes.nth(3)).toHaveValue("exchange");
      await expect(comboboxes.nth(4)).toHaveValue("=");
      await expect(comboboxes.nth(5)).toHaveValue("XLON");
    });

    test("THEN Enter on the value keeps it", async ({ mount, page }) => {
      await mount("Filtering/FilterBar/FilterEditor/EditSimplerFilter");
      const comboboxes = page.getByRole("combobox");
      await expect(comboboxes.first()).toBeFocused();
      await comboboxes.first().press("Tab");
      const save = page.getByRole("button", { name: "Save" });
      await expect(save).toBeFocused();
      await save.press("Shift+Tab");
      const value = comboboxes.nth(2);
      await expect(value).toBeFocused();
      await expect(
        page.getByRole("option", { name: "GBP", exact: true }),
      ).toBeVisible();
      await value.press("Enter");
      await expect(save).toBeFocused();
      await expect(value).toHaveValue("EUR");
    });
  });

  test.describe("WHEN the value of the first of two clauses is re-edited", () => {
    test("THEN committing it moves focus to Save, second clause unchanged", async ({
      mount,
      page,
    }) => {
      await mount("Filtering/FilterBar/FilterEditor/EditMultiClauseAndFilter");
      const comboboxes = page.getByRole("combobox");
      await expect(comboboxes.first()).toBeFocused();
      const firstValue = comboboxes.nth(2);
      await expect(firstValue).toHaveValue("EUR");

      await firstValue.click();
      await page.getByRole("option", { name: "GBP", exact: true }).click();

      await expect(page.getByRole("button", { name: "Save" })).toBeFocused();
      await expect(firstValue).toHaveValue("GBP");
      await expect(comboboxes.nth(3)).toHaveValue("exchange");
      await expect(comboboxes.nth(5)).toHaveValue("XLON");
    });
  });

  test.describe("WHEN navigating back through a complete clause", () => {
    test("THEN every field lists all options, current value first", async ({
      mount,
      page,
    }) => {
      await mount("Filtering/FilterBar/FilterEditor/EditSimplerFilter");
      const comboboxes = page.getByRole("combobox");
      const options = page.getByRole("option");
      await expect(comboboxes.first()).toBeFocused();
      await comboboxes.first().press("Tab");
      const save = page.getByRole("button", { name: "Save" });
      await expect(save).toBeFocused();
      await save.press("Shift+Tab");

      await expect(comboboxes.nth(2)).toBeFocused();
      await expect(options.first()).toHaveText("EUR");
      await expect(options.filter({ hasText: "GBP" })).toHaveCount(1);

      await comboboxes.nth(2).press("ArrowLeft");
      await expect(comboboxes.nth(1)).toBeFocused();
      await expect(options.first()).toHaveText("=");
      await expect(options.filter({ hasText: "contains" })).toHaveCount(1);

      await comboboxes.nth(1).press("ArrowLeft");
      await expect(comboboxes.first()).toBeFocused();
      await expect(options.first()).toHaveText("currency");
      await expect(options.filter({ hasText: "exchange" })).toHaveCount(1);

      await comboboxes.first().press("Enter");
      await expect(comboboxes.first()).toHaveValue("currency");
      await expect(comboboxes.nth(1)).toHaveValue("=");
      await expect(comboboxes.nth(2)).toHaveValue("EUR");
    });

    test("THEN typing filters the options", async ({ mount, page }) => {
      await mount("Filtering/FilterBar/FilterEditor/EditSimplerFilter");
      const comboboxes = page.getByRole("combobox");
      const options = page.getByRole("option");
      await expect(comboboxes.first()).toBeFocused();
      await expect(options.filter({ hasText: "exchange" })).toHaveCount(1);
      await comboboxes.first().fill("exc");
      await expect(options).toHaveText(["exchange"]);
    });
  });
});

test.describe("Char values", () => {
  test("char columns offer = only", async ({ mount, page }) => {
    await mount("Filtering/FilterBar/FilterEditor/NewFilterAllColumnTypes");
    await selectListItem(page, "side");
    await expect(page.getByRole("option")).toHaveText(["="]);
  });
});
