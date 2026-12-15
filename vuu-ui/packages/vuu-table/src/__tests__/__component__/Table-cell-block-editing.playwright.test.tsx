import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../playwright/fixtures";

const EXAMPLE =
  "DataEditing/BuildingBlocks/Editing/EditableInstrumentsCellBlockEditing";

/** The cell of a column in a data row; the first data row is 1. */
const cell = (page: Page, row: number, column: string) =>
  page.locator(
    `[role="row"][aria-rowindex="${row + 1}"] [data-field="${column}"]`,
  );

const cellInput = (page: Page, row: number, column: string) =>
  cell(page, row, column).getByRole("textbox");

const undoButton = (page: Page) =>
  page.getByRole("button", { name: "Undo", exact: true });

const editMode = async (page: Page) => {
  await page.getByRole("radio", { name: "Edit" }).click();
  await expect(cellInput(page, 1, "lotSize")).toBeVisible();
};

/** Selects a block of cells with the mouse, from one cell to another. */
const selectCells = async (
  page: Page,
  [fromRow, fromColumn]: [number, string],
  [toRow, toColumn]: [number, string],
) => {
  const from = await cell(page, fromRow, fromColumn).boundingBox();
  const to = await cell(page, toRow, toColumn).boundingBox();
  if (from === null || to === null) throw Error("cells not visible");
  await page.mouse.move(from.x + 10, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + 10, to.y + to.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect(page.locator(".vuuCellBlock")).toBeFocused();
};

const lotSizes = (page: Page, rows: number[]) =>
  Promise.all(rows.map((row) => cellInput(page, row, "lotSize").inputValue()));

test.describe("Table cell block editing", () => {
  test.describe("copy and paste", () => {
    test.use({ permissions: ["clipboard-read", "clipboard-write"] });
    test.skip(
      ({ browserName }) => browserName !== "chromium",
      "clipboard permissions are Chromium only",
    );

    test("copies the values of input cells", async ({ mount, page }) => {
      await mount(EXAMPLE);
      await editMode(page);
      const values = await lotSizes(page, [1, 2]);
      await selectCells(page, [1, "lotSize"], [2, "lotSize"]);
      await page.keyboard.press("ControlOrMeta+c");
      await expect
        .poll(() => page.evaluate(() => navigator.clipboard.readText()))
        .toBe(values.join("\n"));
    });

    test("shows a brief confirmation of the cells copied", async ({
      mount,
      page,
    }) => {
      await mount(EXAMPLE);
      await editMode(page);
      await selectCells(page, [1, "lotSize"], [2, "lotSize"]);
      await page.keyboard.press("ControlOrMeta+c");
      const tooltip = page.getByRole("tooltip");
      await expect(tooltip).toHaveText("Copied 2 cells");
      await expect(tooltip).toHaveCount(0);
      await expect(page.locator(".vuuCellBlock")).toBeFocused();
    });

    const pending = (page: Page) => page.locator(".vuuTableInputCell-pending");

    /** Selects lotSize of rows 1 to 3 and pastes text into the block. */
    const pasteIntoBlock = async (page: Page, text: string) => {
      await page.evaluate((text) => navigator.clipboard.writeText(text), text);
      await selectCells(page, [1, "lotSize"], [3, "lotSize"]);
      await page.keyboard.press("ControlOrMeta+v");
    };

    for (const [description, text] of [
      ["a single value", "25"],
      ["a value copied from a spreadsheet cell", "25\n"],
    ]) {
      test(`pasting ${description} puts every cell in edit state, Enter sets them`, async ({
        mount,
        page,
      }) => {
        await mount(EXAMPLE);
        await editMode(page);
        await pasteIntoBlock(page, text);
        await expect(pending(page)).toHaveCount(3);
        expect(await lotSizes(page, [1, 2, 3])).toEqual(["25", "25", "25"]);
        // nothing is committed yet
        await expect(undoButton(page)).toBeDisabled();

        await page.keyboard.press("Enter");
        await expect(pending(page)).toHaveCount(0);
        await expect(undoButton(page)).toBeEnabled();
        expect(await lotSizes(page, [1, 2, 3])).toEqual(["25", "25", "25"]);
        await expect(page.locator(".vuuCellBlock")).toBeFocused();
      });
    }

    for (const key of ["Escape", "ControlOrMeta+z"]) {
      test(`${key} discards a pasted value`, async ({ mount, page }) => {
        await mount(EXAMPLE);
        await editMode(page);
        const before = await lotSizes(page, [1, 2, 3]);
        await pasteIntoBlock(page, "25");
        await expect(pending(page)).toHaveCount(3);

        await page.keyboard.press(key);
        await expect(pending(page)).toHaveCount(0);
        expect(await lotSizes(page, [1, 2, 3])).toEqual(before);
        await expect(undoButton(page)).toBeDisabled();
      });
    }

    test("Cmd+Z undoes a pasted value once it is set", async ({
      mount,
      page,
    }) => {
      await mount(EXAMPLE);
      await editMode(page);
      const before = await lotSizes(page, [1, 2, 3]);
      await pasteIntoBlock(page, "25");
      await page.keyboard.press("Enter");
      await expect(undoButton(page)).toBeEnabled();

      await page.keyboard.press("ControlOrMeta+z");
      await expect.poll(() => lotSizes(page, [1, 2, 3])).toEqual(before);
    });

    test("an arrow key moves away from the block and sets a pasted value", async ({
      mount,
      page,
    }) => {
      await mount(EXAMPLE);
      await editMode(page);
      await pasteIntoBlock(page, "25");
      await page.keyboard.press("ArrowDown");
      await expect(page.locator(".vuuCellBlock")).toHaveCount(0);
      await expect(pending(page)).toHaveCount(0);
      await expect(undoButton(page)).toBeEnabled();
      await expect
        .poll(() => lotSizes(page, [1, 2, 3]))
        .toEqual(["25", "25", "25"]);
    });

    test("a pasted value that is rejected opens the editor with the value", async ({
      mount,
      page,
    }) => {
      await mount(EXAMPLE);
      await editMode(page);
      await pasteIntoBlock(page, "abc");
      await page.keyboard.press("Enter");
      await expect(
        page.getByRole("textbox", { name: "Value for the selected cells" }),
      ).toHaveValue("abc");
      await expect(undoButton(page)).toBeDisabled();
    });

    test("pasting more than one value does not open the editor", async ({
      mount,
      page,
    }) => {
      await mount(EXAMPLE);
      await editMode(page);
      await page.evaluate(() => navigator.clipboard.writeText("25\t30"));
      await selectCells(page, [1, "lotSize"], [3, "lotSize"]);
      await page.keyboard.press("ControlOrMeta+v");
      await expect(page.locator(".vuuCellBlock-editor")).toHaveCount(0);
    });
  });

  test("Enter sets every cell of the block, as one change that Ctrl+Z undoes", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    await editMode(page);
    const rows = [1, 2, 3];
    const before = await lotSizes(page, rows);
    await expect(undoButton(page)).toBeDisabled();

    await selectCells(page, [1, "lotSize"], [3, "lotSize"]);
    await page.keyboard.type("25");
    await expect(
      page.getByRole("textbox", { name: "Value for the selected cells" }),
    ).toHaveValue("25");
    await page.keyboard.press("Enter");

    for (const row of rows) {
      await expect(cellInput(page, row, "lotSize")).toHaveValue("25");
    }
    await expect(cellInput(page, 4, "lotSize")).not.toHaveValue("25");
    await expect(page.locator(".vuuCellBlock")).toBeFocused();
    await expect(undoButton(page)).toBeEnabled();

    await page.keyboard.press("ControlOrMeta+z");
    for (const [i, row] of rows.entries()) {
      await expect(cellInput(page, row, "lotSize")).toHaveValue(before[i]);
    }
    await expect(undoButton(page)).toBeDisabled();
  });

  test("cells that can't be edited are left as they are", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    await editMode(page);
    const isin = await cell(page, 1, "isin").textContent();

    // isin is unique, so not edited, but text, as exchange is
    await selectCells(page, [1, "exchange"], [2, "isin"]);
    await page.keyboard.type("X");
    await page.keyboard.press("Enter");

    await expect(cellInput(page, 1, "exchange")).toHaveValue("X");
    await expect(cellInput(page, 2, "exchange")).toHaveValue("X");
    await expect(cell(page, 1, "isin")).toHaveText(isin ?? "");
  });

  test("Escape closes the editor without editing", async ({ mount, page }) => {
    await mount(EXAMPLE);
    await editMode(page);
    const before = await lotSizes(page, [1, 2]);

    await selectCells(page, [1, "lotSize"], [2, "lotSize"]);
    await page.keyboard.type("9");
    await page.keyboard.press("Escape");

    await expect(
      page.getByRole("textbox", { name: "Value for the selected cells" }),
    ).toHaveCount(0);
    expect(await lotSizes(page, [1, 2])).toEqual(before);
    await expect(undoButton(page)).toBeDisabled();
  });

  test("Undo reverts an edit of a single cell", async ({ mount, page }) => {
    await mount(EXAMPLE);
    await editMode(page);
    const [before] = await lotSizes(page, [1]);

    const input = cellInput(page, 1, "lotSize");
    await input.dblclick();
    await input.fill("42");
    await input.press("Enter");
    await expect(input).toHaveValue("42");

    await undoButton(page).click();
    await expect(input).toHaveValue(before);
    await expect(undoButton(page)).toBeDisabled();
  });

  test("an arrow key moves away from the block and clears it", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    await editMode(page);

    await selectCells(page, [1, "lotSize"], [3, "lotSize"]);
    await page.keyboard.type("25");
    await page.keyboard.press("Enter");
    await expect(page.locator(".vuuCellBlock")).toBeFocused();

    await page.keyboard.press("ArrowDown");
    await expect(page.locator(".vuuCellBlock")).toHaveCount(0);
    await expect(page.locator(".vuuTableCell:focus")).toHaveCount(1);
  });

  test("a click on a cell clears the block", async ({ mount, page }) => {
    await mount(EXAMPLE);

    await selectCells(page, [1, "lotSize"], [3, "lotSize"]);
    await cell(page, 5, "currency").click();
    await expect(page.locator(".vuuCellBlock")).toHaveCount(0);
  });

  test("Shift and the arrow keys select a block to edit", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    await editMode(page);

    await cellInput(page, 1, "lotSize").click();
    await page.keyboard.down("Shift");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.up("Shift");
    await expect(page.locator(".vuuCellBlock")).toBeFocused();

    await page.keyboard.type("30");
    await page.keyboard.press("Enter");
    for (const row of [1, 2, 3]) {
      await expect(cellInput(page, row, "lotSize")).toHaveValue("30");
    }
    await expect(cellInput(page, 4, "lotSize")).not.toHaveValue("30");
  });

  test("Shift for an uppercase letter keeps the block", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    await editMode(page);

    await cellInput(page, 1, "lotSize").click();
    await page.keyboard.down("Shift");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.up("Shift");
    const block = await page.locator(".vuuCellBlock").boundingBox();

    await page.keyboard.press("Shift+A");
    await expect(
      page.getByRole("textbox", { name: "Value for the selected cells" }),
    ).toHaveValue("A");
    expect(await page.locator(".vuuCellBlock").boundingBox()).toEqual(block);
  });

  test("ric, the key, is left as it is", async ({ mount, page }) => {
    await mount(EXAMPLE);
    await editMode(page);
    const rics = await Promise.all(
      [1, 2].map((row) => cell(page, row, "ric").textContent()),
    );

    await selectCells(page, [1, "lotSize"], [2, "ric"]);
    await page.keyboard.type("8");
    await page.keyboard.press("Enter");
    await expect(cellInput(page, 1, "lotSize")).toHaveValue("8");
    await expect(cellInput(page, 2, "lotSize")).toHaveValue("8");
    for (const [i, row] of [1, 2].entries()) {
      await expect(cell(page, row, "ric")).toHaveText(rics[i] ?? "");
    }

    await page.keyboard.press("ArrowRight");
    await page.keyboard.down("Shift");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.up("Shift");
    await page.keyboard.type("X");
    await expect(
      page.getByRole("textbox", { name: "Value for the selected cells" }),
    ).toHaveCount(0);
  });

  test("a unique column is left as it is", async ({ mount, page }) => {
    await mount(EXAMPLE);
    await editMode(page);
    const bbgs = await Promise.all(
      [1, 2].map((row) => cellInput(page, row, "bbg").inputValue()),
    );

    await selectCells(page, [1, "bbg"], [2, "currency"]);
    await page.keyboard.type("XYZ");
    await page.keyboard.press("Enter");
    await expect(cellInput(page, 1, "currency")).toHaveValue("XYZ");
    await expect(cellInput(page, 2, "currency")).toHaveValue("XYZ");
    for (const [i, row] of [1, 2].entries()) {
      await expect(cellInput(page, row, "bbg")).toHaveValue(bbgs[i]);
    }
  });

  test("without allowCellBlockEditing, a block is selected but not edited", async ({
    mount,
    page,
  }) => {
    await mount(
      "DataEditing/BuildingBlocks/Editing/EditableInstrumentsCellBlockSelection",
    );
    await editMode(page);
    const before = await lotSizes(page, [1, 2]);

    await selectCells(page, [1, "lotSize"], [2, "lotSize"]);
    await page.keyboard.type("5");
    await expect(
      page.getByRole("textbox", { name: "Value for the selected cells" }),
    ).toHaveCount(0);
    expect(await lotSizes(page, [1, 2])).toEqual(before);
  });

  test("dropdown cells show the value as it is typed", async ({
    mount,
    page,
  }) => {
    await mount("DataEditing/BuildingBlocks/TableEditing/EditableTable");
    await page.getByLabel("Cell block editing").check();

    await selectCells(page, [1, "currency"], [3, "currency"]);
    const currencies = [1, 2, 3].map((row) =>
      cell(page, row, "currency").getByRole("combobox"),
    );
    const before = await Promise.all(currencies.map((el) => el.textContent()));
    await page.keyboard.press("Enter");
    const textSelected = page.locator(".vuuTableDropdownCell-textSelected");
    await expect(textSelected).toHaveCount(3);

    await page.keyboard.type("E");
    await expect(textSelected).toHaveCount(0);
    for (const currency of currencies) await expect(currency).toHaveText("E");

    await page.keyboard.press("Escape");
    for (const [i, currency] of currencies.entries()) {
      await expect(currency).toHaveText(before[i] ?? "");
    }
  });

  test("turning off cell block editing clears the selected block", async ({
    mount,
    page,
  }) => {
    // The gallery doesn't apply the example's stylesheet, which gives the
    // table its height.
    await page.addStyleTag({
      content: `
        .EditableTableWithFilters, .EditableTableWithFilters-main {
          display: flex;
          flex-direction: column;
          height: 100%;
        }
      `,
    });
    await mount("DataEditing/EditableTable/WithFilters");
    const cellBlockEditing = page.getByLabel("Cell block editing");
    await cellBlockEditing.check();
    await editMode(page);

    await selectCells(page, [1, "lotSize"], [3, "lotSize"]);
    await cellBlockEditing.uncheck();

    await expect(page.locator(".vuuCellBlock")).toHaveCount(0);
    await expect(page.locator(".vuu-cellblock-start")).toHaveCount(0);
  });
});
