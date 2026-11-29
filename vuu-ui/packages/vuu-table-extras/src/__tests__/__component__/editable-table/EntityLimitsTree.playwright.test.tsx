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

/** The own value inputs of a row, in metric order. */
const ownValue = (page: Page, name: string, metric: number) =>
  entityRow(page, name).getByRole("textbox").nth(metric);

const MAX_ORDER_QTY = 0;
const VAR = 3;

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
    // Cash equities sets no Max order quantity of its own, so UK Ltd's applies
    await expect(entityRow(page, "Cash equities")).toContainText("750,000");
    // Equity derivatives sets its own
    await expect(entityRow(page, "Equity derivatives")).toContainText(
      "250,000",
    );

    await page.getByRole("button", { exact: true, name: "Save" }).click();
    await expect(page.getByRole("radio", { name: "View" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(entityCells(page)).toHaveText(ENTITIES);
    await expect(entityRow(page, "Cash equities")).toContainText("750,000");
    expect(errors).toEqual([]);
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
});
