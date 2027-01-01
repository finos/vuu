import type { Locator, Page } from "@playwright/test";
import { PwTable } from "@vuu-ui/vuu-playwright-helpers";
import { expect, test } from "../../../../../playwright/fixtures";

// RIC is pinned left, rows are colored by a row class name generator
const ROW_CLASS_NAMES = "Docs/Table/08-Styling/RowClassNames";

const bodyRows = (page: Page) => page.locator(".vuuTable-body .vuuTableRow");
const pinnedCell = (row: Locator) => row.locator("> .vuuPinLeft");

/**
 * The rows of the example's stylesheet. The Playwright gallery compiles CSS
 * imports to strings for components to inject, so the example's own import
 * adds nothing to the page.
 */
const ROW_CLASS_CSS = `
  .vuuTableRow.docs-big-mover-up {
    --vuuTableRow-background: var(--salt-status-success-background);
  }
  .vuuTableRow.docs-big-mover-down {
    --vuuTableRow-background: var(--salt-status-error-background);
  }
`;

const mountRowClassNames = async (
  mount: (story: string) => Promise<unknown>,
  page: Page,
) => {
  await mount(ROW_CLASS_NAMES);
  await page.addStyleTag({ content: ROW_CLASS_CSS });
  await new PwTable(page).dataLoaded;
};

const backgroundColor = (locator: Locator) =>
  locator.evaluate((el) => getComputedStyle(el).backgroundColor);

const expectPinnedCellMatchesRow = async (row: Locator) => {
  const rowBackground = await backgroundColor(row);
  expect(rowBackground).not.toBe("rgba(0, 0, 0, 0)");
  expect(await backgroundColor(pinnedCell(row))).toBe(rowBackground);
};

test.describe("Table pinned column background", () => {
  test.describe("WHEN a row class name generator colors rows", () => {
    test("THEN pinned cells show the row color", async ({ mount, page }) => {
      await mountRowClassNames(mount, page);

      const upRow = bodyRows(page).and(page.locator(".docs-big-mover-up"));
      const downRow = bodyRows(page).and(page.locator(".docs-big-mover-down"));
      const plainRow = bodyRows(page).and(
        page.locator(":not(.docs-big-mover-up):not(.docs-big-mover-down)"),
      );

      await expectPinnedCellMatchesRow(upRow.first());
      await expectPinnedCellMatchesRow(downRow.first());
      await expectPinnedCellMatchesRow(plainRow.first());
      expect(await backgroundColor(upRow.first())).not.toBe(
        await backgroundColor(plainRow.first()),
      );
    });
  });

  test.describe("WHEN a colored row is selected, then another row is focused", () => {
    test("THEN pinned cells show the selected, then the highlighted, background", async ({
      mount,
      page,
    }) => {
      await mountRowClassNames(mount, page);

      const row = bodyRows(page)
        .and(page.locator(".docs-big-mover-up"))
        .first();
      const customBackground = await backgroundColor(row);

      await row.locator("> .vuuTableCell").nth(2).click();
      await expect(row).toHaveAttribute("aria-selected", "true");
      await expectPinnedCellMatchesRow(row);
      expect(await backgroundColor(row)).not.toBe(customBackground);

      const ariaRowIndex = Number(await row.getAttribute("aria-rowindex"));
      await page.keyboard.press("ArrowDown");
      const nextRow = page.locator(
        `.vuuTable-body .vuuTableRow[aria-rowindex="${ariaRowIndex + 1}"]`,
      );
      await expect(nextRow).toHaveClass(/vuuTableRow-highlighted/);
      await expectPinnedCellMatchesRow(nextRow);
    });
  });

  test.describe("WHEN a row with pinned cells is moved", () => {
    test.skip(
      ({ browserName }) => browserName !== "chromium",
      "style recalc element counts come from a Chrome trace",
    );

    test("THEN only the row is restyled, not its cells", async ({
      mount,
      page,
    }) => {
      await mountRowClassNames(mount, page);

      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Tracing.start", {
        categories: "devtools.timeline",
        transferMode: "ReturnAsStream",
      });
      await page.evaluate(async () => {
        await new Promise(requestAnimationFrame);
        const row = document.querySelector<HTMLElement>(
          ".vuuTable-body .vuuTableRow",
        );
        if (row) {
          row.style.top = `${parseFloat(row.style.top || "0") + 1}px`;
          // forces the style recalc within the traced period
          getComputedStyle(row).top;
        }
      });
      const tracingComplete = new Promise<{ stream?: string }>((resolve) =>
        cdp.once("Tracing.tracingComplete", resolve),
      );
      await cdp.send("Tracing.end");
      const { stream } = await tracingComplete;
      let trace = "";
      for (;;) {
        const chunk = await cdp.send("IO.read", { handle: stream as string });
        trace += chunk.data;
        if (chunk.eof) break;
      }
      const { traceEvents } = JSON.parse(trace) as {
        traceEvents: {
          name: string;
          ph: string;
          args?: { elementCount?: number };
        }[];
      };
      const restyled = traceEvents
        .filter((e) => e.name === "UpdateLayoutTree" && e.ph === "X")
        .map((e) => e.args?.elementCount ?? 0);

      expect(restyled.length).toBeGreaterThan(0);
      // the moved row, not the row and each of its cells
      expect(Math.max(...restyled)).toBe(1);
    });
  });
});
