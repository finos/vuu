import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../../playwright/fixtures";

const EXAMPLE = "DataEditing/TraderLimits/EntityLimitsTree";

// mounted with openDepth 2, so every row fits the viewport
const PROPS = { openDepth: 2 };

/**
 * The gallery loads css as strings, for components that inject their own, so
 * the page's stylesheet isn't applied. This is the layout it gives the table.
 */
const PAGE_LAYOUT = `
  .TraderLimits, .TraderLimits-main {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  .TraderLimits-table { flex: 1 1 0; min-height: 0; }
`;

const mountPage = async (
  mount: (story: string, props?: Record<string, unknown>) => Promise<unknown>,
  page: Page,
) => {
  await page.addStyleTag({ content: PAGE_LAYOUT });
  await mount(EXAMPLE, PROPS);
};

const ENTITIES = [
  "Firm",
  "UK Ltd",
  "Equity derivatives",
  "Cash equities",
  "US Inc",
  "Rates",
];

const entityCells = (page: Page) => page.locator(".vuuTableTreeCell");

const entityRow = (page: Page, name: string) =>
  page
    .getByRole("row")
    .filter({ has: page.locator(".vuuTableTreeCell", { hasText: name }) });

/** The cell of a row, for a column. */
const cell = (page: Page, name: string, column: string) =>
  entityRow(page, name).locator(`[data-field="${column}"]`);

/** The input of a row's own value, in Edit mode. */
const ownValue = (page: Page, name: string, column: string) =>
  cell(page, name, column).getByRole("textbox");

const MAX_ORDER_QTY = "max_order_qty";
const ORDERS_PER_SEC = "orders_per_sec";
const VAR = "var";

const editMode = (page: Page) =>
  page.getByRole("radio", { name: "Edit" }).click();

/** Sets a row's own value, as the user types it. */
const setOwnValue = async (
  page: Page,
  name: string,
  column: string,
  value: string,
) => {
  await ownValue(page, name, column).click();
  await page.keyboard.type(value);
  await page.keyboard.press("Enter");
};

/** Selects the cells of a column, from one row to another, with the mouse. */
const selectCells = async (
  page: Page,
  column: string,
  fromName: string,
  toName: string,
) => {
  const from = await cell(page, fromName, column).boundingBox();
  const to = await cell(page, toName, column).boundingBox();
  if (from === null || to === null) throw Error("cells not visible");
  await page.mouse.move(from.x + 10, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + 10, to.y + to.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect(page.locator(".vuuCellBlock")).toBeFocused();
};

const guard = (page: Page) => page.getByRole("dialog");

test.describe("Entity limits tree", () => {
  test("shows the entity hierarchy, expanded to openDepth", async ({
    mount,
    page,
  }) => {
    await mountPage(mount, page);
    await expect(entityCells(page)).toHaveText(ENTITIES);
    await expect(entityRow(page, "Firm")).toHaveAttribute("aria-level", "1");
    await expect(entityRow(page, "Rates")).toHaveAttribute("aria-level", "3");
  });

  test("an own value set in Edit applies below, and is saved", async ({
    mount,
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await mountPage(mount, page);

    await page.getByRole("radio", { name: "Edit" }).click();
    await expect(entityCells(page)).toHaveText(ENTITIES);
    const ukMaxOrderQty = ownValue(page, "UK Ltd", MAX_ORDER_QTY);
    await ukMaxOrderQty.click();
    await page.keyboard.type("750000");
    await page.keyboard.press("Enter");
    // Equity derivatives sets its own: keep it
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Enter");
    // Cash equities sets no Max order quantity of its own, so UK Ltd's applies
    await expect(
      ownValue(page, "Cash equities", MAX_ORDER_QTY),
    ).toHaveAttribute("placeholder", "750,000");
    // Equity derivatives sets its own
    await expect(
      ownValue(page, "Equity derivatives", MAX_ORDER_QTY),
    ).toHaveValue("250000");

    await page.getByRole("button", { exact: true, name: "Save" }).click();
    await expect(page.getByRole("radio", { name: "View" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(entityCells(page)).toHaveText(ENTITIES);
    await expect(entityRow(page, "Cash equities")).toContainText("750,000");
    expect(errors).toEqual([]);
  });

  test("a value an entity inherits is shown as inherited", async ({
    mount,
    page,
  }) => {
    await mountPage(mount, page);
    const ukMaxOrderQty = cell(page, "UK Ltd", MAX_ORDER_QTY);
    await expect(ukMaxOrderQty).toHaveText("1,000,000");
    await expect(
      ukMaxOrderQty.locator(".vuuTableInheritedValueCell-inherited"),
    ).toBeVisible();
    const deskMaxOrderQty = cell(page, "Equity derivatives", MAX_ORDER_QTY);
    await expect(deskMaxOrderQty).toHaveText("250,000");
    await expect(
      deskMaxOrderQty.locator(".vuuTableInheritedValueCell-inherited"),
    ).toHaveCount(0);
  });

  test("clearing an own value in Edit inherits again, and is saved", async ({
    mount,
    page,
  }) => {
    await mountPage(mount, page);

    await page.getByRole("radio", { name: "Edit" }).click();
    const deskMaxOrderQty = ownValue(page, "Equity derivatives", MAX_ORDER_QTY);
    await deskMaxOrderQty.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("Backspace");
    await page.keyboard.press("Enter");
    await expect(deskMaxOrderQty).toHaveValue("");
    await expect(deskMaxOrderQty).toHaveAttribute("placeholder", "1,000,000");

    await page.getByRole("button", { exact: true, name: "Save" }).click();
    await expect(page.getByRole("radio", { name: "View" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    const savedMaxOrderQty = cell(page, "Equity derivatives", MAX_ORDER_QTY);
    await expect(savedMaxOrderQty).toHaveText("1,000,000");
    await expect(
      savedMaxOrderQty.locator(".vuuTableInheritedValueCell-inherited"),
    ).toBeVisible();
  });

  test("a value above its parent's cap is named, and nothing is saved", async ({
    mount,
    page,
  }) => {
    await mountPage(mount, page);

    await page.getByRole("radio", { name: "Edit" }).click();
    const ratesVar = ownValue(page, "Rates", VAR);
    await ratesVar.click();
    await page.keyboard.type("6000000");
    await page.keyboard.press("Enter");
    await expect(ratesVar).toHaveValue("6000000");

    await page.getByRole("button", { exact: true, name: "Save" }).click();
    await expect(page.getByTestId("save-error")).toContainText(
      "nothing saved: VaR 6000000 is above 4000000, the limit of LE-US",
    );
    await expect(page.getByRole("radio", { name: "Edit" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  test.describe("commit guard", () => {
    test("lists the rows below that set their own value, and keeps them", async ({
      mount,
      page,
    }) => {
      await mountPage(mount, page);
      await editMode(page);
      await setOwnValue(page, "UK Ltd", MAX_ORDER_QTY, "300000");

      await expect(guard(page)).toContainText(
        "2 rows below set their own value",
      );
      await expect(guard(page)).toContainText("DESK-EQD");
      await expect(guard(page)).toContainText("BOOK-EQD-02");
      await page.keyboard.press("Enter");

      await expect(guard(page)).toHaveCount(0);
      await expect(ownValue(page, "UK Ltd", MAX_ORDER_QTY)).toHaveValue(
        "300000",
      );
      await expect(
        ownValue(page, "Equity derivatives", MAX_ORDER_QTY),
      ).toHaveValue("250000");
    });

    test("Reset clears them, and Undo undoes it all", async ({
      mount,
      page,
    }) => {
      await mountPage(mount, page);
      await editMode(page);
      await setOwnValue(page, "UK Ltd", MAX_ORDER_QTY, "300000");
      await guard(page)
        .getByRole("button", { name: "Reset to 300,000" })
        .click();

      const deskMaxOrderQty = ownValue(
        page,
        "Equity derivatives",
        MAX_ORDER_QTY,
      );
      await expect(deskMaxOrderQty).toHaveValue("");
      await expect(deskMaxOrderQty).toHaveAttribute("placeholder", "300,000");

      await page.getByRole("button", { exact: true, name: "Undo" }).click();
      await expect(deskMaxOrderQty).toHaveValue("250000");
      await expect(ownValue(page, "UK Ltd", MAX_ORDER_QTY)).toHaveValue("");
      await expect(
        page.getByRole("button", { exact: true, name: "Undo" }),
      ).toBeDisabled();
    });

    test("Esc undoes the edit", async ({ mount, page }) => {
      await mountPage(mount, page);
      await editMode(page);
      await setOwnValue(page, "UK Ltd", MAX_ORDER_QTY, "300000");
      await expect(guard(page)).toBeVisible();
      await page.keyboard.press("Escape");

      await expect(guard(page)).toHaveCount(0);
      const ukMaxOrderQty = ownValue(page, "UK Ltd", MAX_ORDER_QTY);
      await expect(ukMaxOrderQty).toHaveValue("");
      await expect(ukMaxOrderQty).toHaveAttribute("placeholder", "1,000,000");
    });

    test("isn't shown when no row below sets its own value", async ({
      mount,
      page,
    }) => {
      await mountPage(mount, page);
      await editMode(page);
      await setOwnValue(page, "Cash equities", MAX_ORDER_QTY, "300000");
      await expect(ownValue(page, "Cash equities", MAX_ORDER_QTY)).toHaveValue(
        "300000",
      );
      await expect(guard(page)).toHaveCount(0);
    });
  });

  test.describe("range editing", () => {
    test("sets a block of cells, clears them, and undoes each change", async ({
      mount,
      page,
    }) => {
      await mountPage(mount, page);
      await editMode(page);
      await selectCells(page, ORDERS_PER_SEC, "UK Ltd", "Cash equities");

      await page.keyboard.type("150");
      await expect(
        page.getByRole("textbox", { name: "Value for the selected cells" }),
      ).toHaveValue("150");
      await page.keyboard.press("Enter");
      const rows = ["UK Ltd", "Equity derivatives", "Cash equities"];
      for (const name of rows) {
        await expect(ownValue(page, name, ORDERS_PER_SEC)).toHaveValue("150");
      }

      await page.keyboard.press("Delete");
      for (const name of rows) {
        await expect(ownValue(page, name, ORDERS_PER_SEC)).toHaveValue("");
      }
      await expect(
        ownValue(page, "Equity derivatives", ORDERS_PER_SEC),
      ).toHaveAttribute("placeholder", "500");

      await page.keyboard.press("ControlOrMeta+z");
      for (const name of rows) {
        await expect(ownValue(page, name, ORDERS_PER_SEC)).toHaveValue("150");
      }
      await page.keyboard.press("ControlOrMeta+z");
      await expect(ownValue(page, "UK Ltd", ORDERS_PER_SEC)).toHaveValue("");
      await expect(
        ownValue(page, "Equity derivatives", ORDERS_PER_SEC),
      ).toHaveValue("200");
    });

    test("Delete on a cell reverts it to inherited", async ({
      mount,
      page,
    }) => {
      await mountPage(mount, page);
      await editMode(page);
      const deskOrdersPerSec = ownValue(
        page,
        "Equity derivatives",
        ORDERS_PER_SEC,
      );
      await deskOrdersPerSec.click();
      await page.keyboard.press("Delete");
      await expect(deskOrdersPerSec).toHaveValue("");
      await expect(deskOrdersPerSec).toHaveAttribute("placeholder", "500");

      await page.keyboard.press("ControlOrMeta+z");
      await expect(deskOrdersPerSec).toHaveValue("200");
    });
  });
});
