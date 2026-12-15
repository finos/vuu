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

const cellBlock = (page: Page) => page.locator(".vuuCellBlock");
const selectedCells = (page: Page) => page.locator(".vuuTableCell-selected");
const editor = (page: Page) =>
  page.getByRole("textbox", { name: "Value for the selected cells" });
const undoButton = (page: Page) =>
  page.getByRole("button", { name: "Undo", exact: true });

const editMode = async (page: Page) => {
  await page.getByRole("radio", { name: "Edit" }).click();
  await expect(cellInput(page, 1, "lotSize")).toBeVisible();
};

/** A click with Ctrl, or Cmd on a Mac, where the pointer is. */
const addCell = async (page: Page, row: number, column: string) => {
  const box = await cell(page, row, column).boundingBox();
  if (box === null) throw Error("cell not visible");
  await page.keyboard.down("ControlOrMeta");
  await page.mouse.click(box.x + 10, box.y + box.height / 2);
  await page.keyboard.up("ControlOrMeta");
};

const drag = async (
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
  await expect(cellBlock(page)).toBeFocused();
};

const lotSizes = (page: Page, rows: number[]) =>
  Promise.all(rows.map((row) => cellInput(page, row, "lotSize").inputValue()));

const setValue = async (page: Page, value: string) => {
  await expect(cellBlock(page)).toBeFocused();
  await page.keyboard.type(value);
  await expect(editor(page)).toHaveValue(value);
  await page.keyboard.press("Enter");
  await expect(editor(page)).toHaveCount(0);
};

const scrollTo = async (page: Page, scrollTop: number) => {
  await page
    .locator(".vuuTable-scrollbarContainer")
    .evaluate((el, top) => el.scrollTo({ top }), scrollTop);
  // The table measures its position again shortly after its scrollbar is
  // scrolled
  await page.waitForTimeout(100);
};

test.describe("Editing several cells of a table", () => {
  test("Ctrl+click adds cells, starting from the focused cell, and Enter sets them all as one change", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    await editMode(page);
    const before = await lotSizes(page, [1, 2, 3, 4, 5]);

    await cell(page, 1, "lotSize").click();
    await addCell(page, 3, "lotSize");
    await addCell(page, 5, "lotSize");
    await expect(selectedCells(page)).toHaveCount(3);

    await setValue(page, "25");
    await expect
      .poll(() => lotSizes(page, [1, 2, 3, 4, 5]))
      .toEqual(["25", before[1], "25", before[3], "25"]);

    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(() => lotSizes(page, [1, 2, 3, 4, 5])).toEqual(before);
    await expect(undoButton(page)).toBeDisabled();
  });

  test("Ctrl+click removes a selected cell, also one within a block", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    await editMode(page);
    const before = await lotSizes(page, [1, 2, 3]);

    await drag(page, [1, "lotSize"], [3, "lotSize"]);
    await addCell(page, 2, "lotSize");
    await expect(selectedCells(page)).toHaveCount(2);

    await setValue(page, "25");
    await expect
      .poll(() => lotSizes(page, [1, 2, 3]))
      .toEqual(["25", before[1], "25"]);
  });

  test("removing the last cell clears the selection", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    await editMode(page);

    await addCell(page, 2, "lotSize");
    await expect(selectedCells(page)).toHaveCount(1);
    await addCell(page, 2, "lotSize");
    await expect(selectedCells(page)).toHaveCount(0);
    await expect(cellBlock(page)).toHaveCount(0);
    await expect(cell(page, 2, "lotSize")).toBeFocused();
  });

  test("Ctrl+drag adds a block", async ({ mount, page }) => {
    await mount(EXAMPLE);
    await editMode(page);
    const before = await lotSizes(page, [3]);

    await drag(page, [1, "lotSize"], [2, "lotSize"]);
    await page.keyboard.down("ControlOrMeta");
    await drag(page, [4, "lotSize"], [6, "lotSize"]);
    await page.keyboard.up("ControlOrMeta");
    await expect(selectedCells(page)).toHaveCount(5);

    await setValue(page, "25");
    await expect
      .poll(() => lotSizes(page, [1, 2, 3, 4, 5, 6]))
      .toEqual(["25", "25", before[0], "25", "25", "25"]);
  });

  test("Ctrl+Enter adds the focused cell, the arrow keys keep the selection", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    await editMode(page);
    const before = await lotSizes(page, [2]);

    await cell(page, 1, "lotSize").click();
    await page.keyboard.press("ControlOrMeta+Enter");
    await expect(cellBlock(page)).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(cell(page, 2, "lotSize")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ControlOrMeta+Enter");
    await expect(selectedCells(page)).toHaveCount(2);

    await setValue(page, "25");
    await expect
      .poll(() => lotSizes(page, [1, 2, 3]))
      .toEqual(["25", before[0], "25"]);
  });

  test("Ctrl+Enter removes a selected cell", async ({ mount, page }) => {
    await mount(EXAMPLE);
    await editMode(page);

    await cell(page, 1, "lotSize").click();
    await page.keyboard.press("ControlOrMeta+Enter");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ControlOrMeta+Enter");
    await page.keyboard.press("ArrowUp");
    await expect(cellBlock(page)).toBeFocused();
    await page.keyboard.press("ControlOrMeta+Enter");
    await expect(selectedCells(page)).toHaveCount(1);
    await expect(cell(page, 2, "lotSize")).toHaveClass(/vuuTableCell-selected/);
  });

  test("Ctrl+Enter at the end of a block keeps it, to add more cells", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    await editMode(page);

    await cell(page, 1, "lotSize").click();
    await page.keyboard.down("Shift");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.up("Shift");
    await page.keyboard.press("ControlOrMeta+Enter");
    await expect(selectedCells(page)).toHaveCount(3);

    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ControlOrMeta+Enter");
    await expect(selectedCells(page)).toHaveCount(4);
    for (const row of [1, 2, 3, 5]) {
      await expect(cell(page, row, "lotSize")).toHaveClass(
        /vuuTableCell-selected/,
      );
    }
  });

  test("typing in a cell that is not selected edits that cell only", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    await editMode(page);
    const before = await lotSizes(page, [1]);

    await cell(page, 1, "lotSize").click();
    await page.keyboard.press("ControlOrMeta+Enter");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("F2");
    await expect(selectedCells(page)).toHaveCount(0);
    await cellInput(page, 2, "lotSize").fill("25");
    await page.keyboard.press("Enter");
    await expect.poll(() => lotSizes(page, [1, 2])).toEqual([before[0], "25"]);
  });

  for (const focus of ["a selected cell", "another cell"]) {
    test(`Escape with focus on ${focus} clears the selection`, async ({
      mount,
      page,
    }) => {
      await mount(EXAMPLE);
      await editMode(page);

      await cell(page, 1, "lotSize").click();
      await addCell(page, 3, "lotSize");
      if (focus === "another cell") await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Escape");
      await expect(selectedCells(page)).toHaveCount(0);
      await expect(cellBlock(page)).toHaveCount(0);
      await expect(page.locator(".vuuTableCell:focus")).toHaveCount(1);
    });
  }

  test("a click clears the selection", async ({ mount, page }) => {
    await mount(EXAMPLE);
    await editMode(page);

    await cell(page, 1, "lotSize").click();
    await addCell(page, 3, "lotSize");
    await cell(page, 5, "lotSize").click();
    await expect(selectedCells(page)).toHaveCount(0);
    await expect(cellBlock(page)).toHaveCount(0);
  });

  test("sorting clears the selection", async ({ mount, page }) => {
    await mount(EXAMPLE);
    await editMode(page);

    await cell(page, 1, "lotSize").click();
    await addCell(page, 3, "lotSize");
    await page
      .locator('.vuuTableHeaderCell[data-column-name="lotSize"]')
      .click();
    await expect(selectedCells(page)).toHaveCount(0);
  });

  test("an invalid value changes nothing and is shown with its error", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    await editMode(page);
    const before = await lotSizes(page, [1, 3]);

    await cell(page, 1, "lotSize").click();
    await addCell(page, 3, "lotSize");
    await page.keyboard.type("abc");
    await page.keyboard.press("Enter");
    await expect(editor(page)).toHaveValue("abc");
    await expect(editor(page)).toHaveAttribute("title", /.+/);
    // every cell, not only the one the editor covers
    const invalid = page.locator(".vuuTableInputCell-error");
    await expect(invalid).toHaveCount(2);
    await expect(undoButton(page)).toBeDisabled();
    await page.keyboard.press("Backspace");
    await expect(invalid).toHaveCount(0);
    await page.keyboard.press("Escape");
    expect(await lotSizes(page, [1, 3])).toEqual(before);
  });

  const textSelected = (page: Page) =>
    page.locator(".vuuTableInputCell-textSelected");

  for (const key of ["Enter", "F2"]) {
    test(`${key} selects the text of every cell, which typing replaces`, async ({
      mount,
      page,
    }) => {
      await mount(EXAMPLE);
      await editMode(page);
      const before = await lotSizes(page, [1, 2, 3, 4, 5]);

      await drag(page, [1, "lotSize"], [2, "lotSize"]);
      await addCell(page, 4, "lotSize");
      await page.keyboard.press(key);
      await expect(textSelected(page)).toHaveCount(3);
      expect(await lotSizes(page, [1, 2, 3, 4, 5])).toEqual(before);

      // every cell shows the value as it is typed
      for (const value of ["2", "25"]) {
        await page.keyboard.type(value.slice(-1));
        await expect(textSelected(page)).toHaveCount(0);
        await expect
          .poll(() => lotSizes(page, [1, 2, 3, 4, 5]))
          .toEqual([value, value, before[2], value, before[4]]);
        await expect(undoButton(page)).toBeDisabled();
      }
      await page.keyboard.press("Backspace");
      await expect
        .poll(() => lotSizes(page, [1, 2, 4]))
        .toEqual(["2", "2", "2"]);

      await page.keyboard.press("Enter");
      await expect(editor(page)).toHaveCount(0);
      await expect
        .poll(() => lotSizes(page, [1, 2, 4]))
        .toEqual(["2", "2", "2"]);
      await page.keyboard.press("ControlOrMeta+z");
      await expect.poll(() => lotSizes(page, [1, 2, 3, 4, 5])).toEqual(before);
      await expect(undoButton(page)).toBeDisabled();
    });
  }

  test("Escape restores the cells, then clears the selection", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    await editMode(page);
    const before = await lotSizes(page, [1, 2]);

    await drag(page, [1, "lotSize"], [2, "lotSize"]);
    await page.keyboard.press("Enter");
    await expect(textSelected(page)).toHaveCount(2);
    await page.keyboard.press("Escape");
    await expect(textSelected(page)).toHaveCount(0);
    await expect(cellBlock(page)).toBeFocused();

    await page.keyboard.press("Enter");
    await page.keyboard.type("7");
    await expect.poll(() => lotSizes(page, [1, 2])).toEqual(["7", "7"]);
    await page.keyboard.press("Escape");
    expect(await lotSizes(page, [1, 2])).toEqual(before);
    await expect(undoButton(page)).toBeDisabled();

    await page.keyboard.press("Escape");
    await expect(cellBlock(page)).toHaveCount(0);
  });

  test("Delete after Enter empties the text, without setting the cells", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    await editMode(page);

    await drag(page, [1, "lotSize"], [2, "lotSize"]);
    await page.keyboard.press("Enter");
    await page.keyboard.press("Delete");
    await expect(editor(page)).toHaveValue("");
    await expect.poll(() => lotSizes(page, [1, 2])).toEqual(["", ""]);
    await expect(undoButton(page)).toBeDisabled();
  });

  test("a cell added during an edit joins it", async ({ mount, page }) => {
    await mount(EXAMPLE);
    await editMode(page);

    await drag(page, [1, "lotSize"], [2, "lotSize"]);
    await page.keyboard.press("Enter");
    await addCell(page, 4, "lotSize");
    await expect(textSelected(page)).toHaveCount(3);
    await page.keyboard.type("2");
    await addCell(page, 5, "lotSize");
    await page.keyboard.type("5");
    await expect
      .poll(() => lotSizes(page, [1, 2, 4, 5]))
      .toEqual(["25", "25", "25", "25"]);
  });

  for (const target of ["another cell", "outside the table"]) {
    test(`a click on ${target} commits the value typed, once`, async ({
      mount,
      page,
    }) => {
      await mount(EXAMPLE);
      await editMode(page);
      const before = await lotSizes(page, [1, 2]);

      await drag(page, [1, "lotSize"], [2, "lotSize"]);
      await page.keyboard.type("25");
      if (target === "another cell") {
        await cell(page, 5, "lotSize").click();
      } else {
        await page.getByRole("radio", { name: "Edit" }).focus();
      }
      await expect(undoButton(page)).toBeEnabled();
      await expect.poll(() => lotSizes(page, [1, 2])).toEqual(["25", "25"]);
      await undoButton(page).click();
      await expect.poll(() => lotSizes(page, [1, 2])).toEqual(before);
      await expect(undoButton(page)).toBeDisabled();
    });
  }

  test("the editor covers one cell of a block", async ({ mount, page }) => {
    await mount(EXAMPLE);
    await editMode(page);

    await drag(page, [2, "currency"], [3, "currency"]);
    await page.keyboard.type("5");
    const box = await page.locator(".vuuCellBlock-editor").boundingBox();
    const target = await cell(page, 2, "currency")
      .locator(".vuuTableInputCell")
      .boundingBox();
    for (const key of ["x", "y", "width", "height"] as const) {
      expect(Math.abs((box?.[key] ?? 0) - (target?.[key] ?? -10))).toBeLessThan(
        1.5,
      );
    }
  });

  test("the outline doesn't depend on whether a key was pressed", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    await editMode(page);

    for (const key of [undefined, "Escape"]) {
      if (key) await page.keyboard.press(key);
      await drag(page, [1, "lotSize"], [2, "lotSize"]);
      await expect(cellBlock(page)).toHaveCSS("outline-style", "none");
      await addCell(page, 4, "lotSize");
      await expect(cellBlock(page)).toHaveCSS("outline-style", "solid");
    }
  });

  /** The sides of a cell that have a dashed line. */
  const dashedSides = (page: Page, row: number, column: string) =>
    cell(page, row, column).evaluate((el) => {
      const style = getComputedStyle(el, "::after");
      return ["top", "right", "bottom", "left"].filter(
        (side) => style.getPropertyValue(`border-${side}-style`) === "dashed",
      );
    });

  test("while a block is edited, one line is drawn around it", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    await editMode(page);
    const input = cell(page, 2, "lotSize").locator(".vuuTableInputCell");

    await drag(page, [1, "lotSize"], [2, "lotSize"]);
    for (const key of ["Enter", "5"]) {
      await page.keyboard.press(key);
      await expect(cellBlock(page)).toHaveCSS("outline-style", "dashed");
      await expect(input).not.toHaveCSS("outline-style", "dashed");
    }
    await page.keyboard.press("Escape");
    await expect(cellBlock(page)).toHaveCSS("outline-style", "none");
  });

  test("while scattered cells are edited, one line is drawn around each group of them", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    await editMode(page);

    await cell(page, 1, "lotSize").click();
    await addCell(page, 2, "lotSize");
    await addCell(page, 4, "lotSize");
    expect(await dashedSides(page, 1, "lotSize")).toEqual([]);
    await page.keyboard.press("Enter");
    await expect
      .poll(() => dashedSides(page, 1, "lotSize"))
      .toEqual(["top", "right", "left"]);
    expect(await dashedSides(page, 2, "lotSize")).toEqual([
      "right",
      "bottom",
      "left",
    ]);
    expect(await dashedSides(page, 4, "lotSize")).toHaveLength(4);
  });

  for (const start of ["a drag", "Shift and the arrow keys", "Ctrl+Enter"]) {
    test(`Shift and the arrow keys extend and reduce a selection started with ${start}`, async ({
      mount,
      page,
    }) => {
      await mount(EXAMPLE);
      await editMode(page);
      const before = await lotSizes(page, [1, 2, 3, 4, 5]);
      const shiftArrows = async (...keys: string[]) => {
        await page.keyboard.down("Shift");
        for (const key of keys) await page.keyboard.press(key);
        await page.keyboard.up("Shift");
        await expect(cellBlock(page)).toBeFocused();
      };

      if (start === "a drag") {
        await drag(page, [1, "lotSize"], [2, "lotSize"]);
      } else {
        await cell(page, 1, "lotSize").click();
        if (start === "Ctrl+Enter") {
          await page.keyboard.press("ControlOrMeta+Enter");
        }
        await shiftArrows("ArrowDown");
      }
      await shiftArrows("ArrowDown");
      await page.keyboard.press("Enter");
      await expect(textSelected(page)).toHaveCount(3);

      // the edit goes on
      await shiftArrows("ArrowDown", "ArrowDown");
      await expect(textSelected(page)).toHaveCount(5);
      await shiftArrows("ArrowUp");
      await expect(textSelected(page)).toHaveCount(4);

      await page.keyboard.type("25");
      await page.keyboard.press("Enter");
      await expect(editor(page)).toHaveCount(0);
      await expect
        .poll(() => lotSizes(page, [1, 2, 3, 4, 5]))
        .toEqual(["25", "25", "25", "25", before[4]]);
    });
  }

  test("Shift and the arrow keys extend a block past the rows in view", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    await editMode(page);

    await drag(page, [1, "lotSize"], [2, "lotSize"]);
    await page.keyboard.down("Shift");
    for (let row = 3; row <= 45; row++) {
      await page.keyboard.press("ArrowDown");
      await expect(cell(page, row, "lotSize")).toBeVisible();
    }
    await page.keyboard.up("Shift");
    await page.keyboard.type("25");
    await page.keyboard.press("Enter");
    await expect(editor(page)).toHaveCount(0);
    await expect.poll(() => lotSizes(page, [1, 2])).toEqual(["25", "25"]);
    await scrollTo(page, 700);
    await expect(cellInput(page, 45, "lotSize")).toHaveValue("25");
    await expect(cellInput(page, 46, "lotSize")).not.toHaveValue("25");
  });

  test("cells scrolled out of view stay selected and are edited", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    await editMode(page);
    const [before] = await lotSizes(page, [1]);

    await cell(page, 1, "lotSize").click();
    await page.keyboard.press("ControlOrMeta+Enter");
    await scrollTo(page, 2000);
    await expect(cell(page, 1, "lotSize")).toHaveCount(0);
    await expect(selectedCells(page)).toHaveCount(0);

    const row = await page
      .locator(".vuuTable-body [role='row']")
      .evaluateAll((rows) => {
        const { top } = rows[0]
          .closest(".vuuTable-contentContainer")!
          .getBoundingClientRect();
        const visible = rows
          .map((el) => ({
            index: Number(el.getAttribute("aria-rowindex")) - 1,
            top: el.getBoundingClientRect().top,
          }))
          .filter((r) => r.top > top + 40)
          .sort((a, b) => a.top - b.top);
        return visible[1].index;
      });
    await addCell(page, row, "lotSize");
    await expect(selectedCells(page)).toHaveCount(1);
    for (const value of ["25", "30"]) {
      await setValue(page, value);
      await expect(cellInput(page, row, "lotSize")).toHaveValue(value);
    }

    // one Undo for each change
    await page.keyboard.press("ControlOrMeta+z");
    await expect(cellInput(page, row, "lotSize")).toHaveValue("25");
    await scrollTo(page, 0);
    await expect(cellInput(page, 1, "lotSize")).toHaveValue("25");
    await expect(cell(page, 1, "lotSize")).toHaveClass(/vuuTableCell-selected/);
    await undoButton(page).click();
    await expect(cellInput(page, 1, "lotSize")).toHaveValue(before);
  });

  test("a block stays on its rows as the table scrolls, typing scrolls back to it", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    await editMode(page);

    await drag(page, [2, "lotSize"], [3, "lotSize"]);
    await scrollTo(page, 2000);
    await expect(cell(page, 2, "lotSize")).toHaveCount(0);
    await expect(cellBlock(page)).toHaveClass(/outOfView/);

    await page.keyboard.type("25");
    await expect(cellInput(page, 2, "lotSize")).toBeVisible();
    await expect(cellBlock(page)).not.toHaveClass(/outOfView/);
    await page.keyboard.press("Enter");
    await expect.poll(() => lotSizes(page, [2, 3])).toEqual(["25", "25"]);
    const block = await cellBlock(page).boundingBox();
    const first = await cell(page, 2, "lotSize").boundingBox();
    expect(Math.abs((block?.y ?? 0) - (first?.y ?? -10))).toBeLessThan(2);
  });

  test("an arrow key returns to the focused cell when it is scrolled out of view", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    await editMode(page);

    await drag(page, [2, "lotSize"], [3, "lotSize"]);
    await scrollTo(page, 2000);
    await expect(cell(page, 2, "lotSize")).toHaveCount(0);
    await page.keyboard.press("ArrowDown");
    await expect(cellBlock(page)).toHaveCount(0);
    await expect(cell(page, 2, "lotSize")).toBeFocused();
  });

  test("Ctrl+click on a row selection checkbox selects the row", async ({
    mount,
    page,
  }) => {
    await mount(EXAMPLE);
    await editMode(page);

    const checkbox = page.locator(
      '[role="row"][aria-rowindex="3"] .vuuCheckboxRowSelector',
    );
    await checkbox.click({ modifiers: ["ControlOrMeta"] });
    await expect(selectedCells(page)).toHaveCount(0);
    await expect(
      page.locator('[role="row"][aria-rowindex="3"]'),
    ).toHaveAttribute("aria-selected", "true");
  });

  test("in View mode, cells are not added", async ({ mount, page }) => {
    await mount(EXAMPLE);
    await expect(cell(page, 1, "lotSize")).toBeVisible();
    await addCell(page, 1, "lotSize");
    await addCell(page, 3, "lotSize");
    await expect(selectedCells(page)).toHaveCount(0);
  });

  test.describe("clipboard", () => {
    test.use({ permissions: ["clipboard-read", "clipboard-write"] });
    test.skip(
      ({ browserName }) => browserName !== "chromium",
      "clipboard permissions are Chromium only",
    );

    test("several cells are not copied", async ({ mount, page }) => {
      await mount(EXAMPLE);
      await editMode(page);
      await page.evaluate(() => navigator.clipboard.writeText("unchanged"));
      await cell(page, 1, "lotSize").click();
      await addCell(page, 3, "lotSize");
      await expect(cellBlock(page)).toBeFocused();
      await page.keyboard.press("ControlOrMeta+c");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ControlOrMeta+c");
      await expect(page.getByRole("tooltip")).toHaveCount(0);
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
        "unchanged",
      );
    });

    test("a pasted value is pending in every cell, Enter sets it", async ({
      mount,
      page,
    }) => {
      await mount(EXAMPLE);
      await editMode(page);
      await page.evaluate(() => navigator.clipboard.writeText("25"));
      await cell(page, 1, "lotSize").click();
      await addCell(page, 3, "lotSize");
      await expect(cellBlock(page)).toBeFocused();
      await page.keyboard.press("ControlOrMeta+v");
      await expect(page.locator(".vuuTableInputCell-pending")).toHaveCount(2);
      await expect(undoButton(page)).toBeDisabled();
      await page.keyboard.press("Enter");
      await expect(undoButton(page)).toBeEnabled();
      expect(await lotSizes(page, [1, 3])).toEqual(["25", "25"]);
    });

    test("a block scrolled out of view is copied whole", async ({
      mount,
      page,
    }) => {
      await mount(EXAMPLE);
      await editMode(page);
      const values = await lotSizes(page, [2, 3]);
      await drag(page, [2, "lotSize"], [3, "lotSize"]);
      await scrollTo(page, 2000);
      await expect(cell(page, 2, "lotSize")).toHaveCount(0);
      await page.keyboard.press("ControlOrMeta+c");
      await expect
        .poll(() => page.evaluate(() => navigator.clipboard.readText()))
        .toBe(values.join("\n"));
    });
  });

  /** The columns selected in a row, by whether typing shows in their cells. */
  const editedColumns = async (page: Page, row: number) => {
    await page.keyboard.press("Enter");
    const fields = await page
      .locator(
        `[role="row"][aria-rowindex="${row + 1}"] [data-field]:has(.vuuTableInputCell-pending)`,
      )
      .evaluateAll((els) => els.map((el) => el.getAttribute("data-field")));
    await page.keyboard.press("Escape");
    return fields;
  };

  test.describe("a selection started in an editable cell", () => {
    test("a drag keeps to its column", async ({ mount, page }) => {
      await mount(EXAMPLE);
      await editMode(page);

      await drag(page, [1, "currency"], [2, "lotSize"]);
      expect(await editedColumns(page, 2)).toEqual(["currency"]);
      const block = await cellBlock(page).boundingBox();
      const last = await cell(page, 1, "currency").boundingBox();
      expect(
        Math.abs(
          (block?.x ?? 0) +
            (block?.width ?? 0) -
            ((last?.x ?? 0) + (last?.width ?? 0)),
        ),
      ).toBeLessThan(2);

      // the rows are not limited
      await drag(page, [1, "lotSize"], [4, "currency"]);
      expect(await editedColumns(page, 4)).toEqual(["lotSize"]);
    });

    test("the cursor shows that a drag goes no further", async ({
      mount,
      page,
    }) => {
      await mount(EXAMPLE);
      await editMode(page);
      const from = await cell(page, 1, "lotSize").boundingBox();
      const to = await cell(page, 2, "exchange").boundingBox();
      if (from === null || to === null) throw Error("cells not visible");
      const notAllowed = page.locator(".vuuTable-cellNotAllowed");

      await page.mouse.move(from.x + 10, from.y + 10);
      await page.mouse.down();
      await page.mouse.move(to.x + 10, to.y + 10, { steps: 10 });
      await expect(notAllowed).toHaveCount(1);
      await page.mouse.move(from.x + 10, to.y + 10, { steps: 10 });
      await expect(notAllowed).toHaveCount(0);
      await page.mouse.move(to.x + 10, to.y + 10, { steps: 10 });
      await page.mouse.up();
      await expect(notAllowed).toHaveCount(0);
    });

    test("Shift and the arrow keys keep to its column", async ({
      mount,
      page,
    }) => {
      await mount(EXAMPLE);
      await editMode(page);

      await cell(page, 1, "description").click();
      for (let i = 0; i < 2; i++) {
        // first from the cell, then from the block
        await page.keyboard.down("Shift");
        for (const key of ["ArrowDown", "ArrowRight", "ArrowRight"]) {
          await page.keyboard.press(key);
        }
        await page.keyboard.up("Shift");
        await expect(cellBlock(page)).toBeFocused();
      }
      expect(await editedColumns(page, 3)).toEqual(["description"]);
    });

    test("Ctrl+click and Ctrl+Enter add cells of its column only", async ({
      mount,
      page,
    }) => {
      await mount(EXAMPLE);
      await editMode(page);

      await cell(page, 1, "lotSize").click();
      await addCell(page, 3, "lotSize");
      for (const column of ["exchange", "ric"]) {
        await addCell(page, 2, column);
        await expect(selectedCells(page)).toHaveCount(2);
      }
      await expect(cellBlock(page)).toBeFocused();

      await page.keyboard.down("ControlOrMeta");
      await cell(page, 2, "exchange").hover();
      await expect(page.locator(".vuuTable-cellNotAllowed")).toHaveCount(1);
      await page.keyboard.up("ControlOrMeta");
      await expect(page.locator(".vuuTable-cellNotAllowed")).toHaveCount(0);

      await page.keyboard.press("ArrowLeft");
      await page.keyboard.press("ArrowLeft");
      await page.keyboard.press("ControlOrMeta+Enter");
      await expect(selectedCells(page)).toHaveCount(2);

      await addCell(page, 4, "lotSize");
      await expect(selectedCells(page)).toHaveCount(3);
      // read-only text
      await addCell(page, 2, "isin");
      await expect(selectedCells(page)).toHaveCount(3);
    });

    test("Ctrl+click starts from the cell clicked if the focused cell is in another column", async ({
      mount,
      page,
    }) => {
      await mount(EXAMPLE);
      await editMode(page);

      await cell(page, 1, "currency").click();
      await addCell(page, 2, "lotSize");
      await expect(selectedCells(page)).toHaveCount(1);
      await expect(cell(page, 2, "lotSize")).toHaveClass(
        /vuuTableCell-selected/,
      );
    });

    const blockEdges = async (page: Page) => {
      const box = await cellBlock(page).boundingBox();
      return [Math.round(box?.x ?? 0), Math.round(box?.width ?? 0)];
    };
    const cellEdges = async (page: Page, from: string, to: string) => {
      const first = await cell(page, 1, from).boundingBox();
      const last = await cell(page, 1, to).boundingBox();
      return [
        Math.round(first?.x ?? 0),
        Math.round((last?.x ?? 0) + (last?.width ?? 0) - (first?.x ?? 0)),
      ];
    };

    // ric, the key, is after lotSize
    for (const [from, to, first, last, edited] of [
      ["lotSize", "ric", "lotSize", "lotSize", ["lotSize"]],
      // from a read-only cell, not limited, but not edited either
      ["ric", "lotSize", "lotSize", "ric", []],
      ["ric", "exchange", "exchange", "ric", []],
    ] as const) {
      test(`a drag from ${from} to ${to}`, async ({ mount, page }) => {
        await mount(EXAMPLE);
        await editMode(page);
        await drag(page, [1, from], [2, to]);
        const expected = await cellEdges(page, first, last);
        const actual = await blockEdges(page);
        expect(Math.abs(actual[0] - expected[0])).toBeLessThan(2);
        expect(Math.abs(actual[1] - expected[1])).toBeLessThan(3);
        expect(await editedColumns(page, 2)).toEqual(edited);
      });
    }

    test("Ctrl+click adds any cell to a selection with a read-only cell", async ({
      mount,
      page,
    }) => {
      await mount(EXAMPLE);
      await editMode(page);

      await cell(page, 1, "ric").click();
      await addCell(page, 2, "lotSize");
      await addCell(page, 3, "currency");
      await expect(selectedCells(page)).toHaveCount(3);
      await page.keyboard.type("5");
      await expect(editor(page)).toHaveCount(0);
    });

    test("in View mode, a block is not limited", async ({ mount, page }) => {
      await mount(EXAMPLE);
      await drag(page, [1, "currency"], [2, "lotSize"]);
      const block = await cellBlock(page).boundingBox();
      const last = await cell(page, 1, "lotSize").boundingBox();
      expect(
        Math.abs(
          (block?.x ?? 0) +
            (block?.width ?? 0) -
            ((last?.x ?? 0) + (last?.width ?? 0)),
        ),
      ).toBeLessThan(2);
    });
  });
});
