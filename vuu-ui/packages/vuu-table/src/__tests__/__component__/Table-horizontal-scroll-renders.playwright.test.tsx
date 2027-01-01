import type { Page } from "@playwright/test";
import { PwTable } from "@vuu-ui/vuu-playwright-helpers";
import { expect, test } from "../../../../../playwright/fixtures";

declare global {
  interface Window {
    __renderCounts: { cell: number; columnheader: number };
    __countRenders: boolean;
  }
}

/**
 * Counts the function components React renders, while window.__countRenders
 * is set, whose outermost element is a body cell or a column header.
 * Components are identified by the element they render, not by name, because
 * names are minified in the production gallery. React reports each commit to
 * a DevTools hook installed before it loads. A fiber rendered in a commit if
 * it is a new object in that commit and has done work, or is new in the tree.
 */
const installRenderCounter = async (page: Page) => {
  await page.addInitScript(() => {
    const FunctionComponent = 0;
    const HostComponent = 5;
    const SimpleMemoComponent = 15;
    const PerformedWork = 1;
    type Fiber = {
      alternate: Fiber | null;
      child: Fiber | null;
      flags: number;
      sibling: Fiber | null;
      stateNode: unknown;
      tag: number;
    };
    const outermostElement = (fiber: Fiber) => {
      let f = fiber.child;
      while (f && f.tag !== HostComponent) {
        f = f.child;
      }
      return f?.stateNode instanceof Element ? f.stateNode : undefined;
    };
    let previous = new WeakSet<Fiber>();
    window.__renderCounts = { cell: 0, columnheader: 0 };
    window.__countRenders = false;
    const visit = (fiber: Fiber | null, current: WeakSet<Fiber>) => {
      for (let f = fiber; f; f = f.sibling) {
        current.add(f);
        const rendered =
          !previous.has(f) &&
          (f.alternate === null || (f.flags & PerformedWork) !== 0);
        if (
          window.__countRenders &&
          rendered &&
          (f.tag === FunctionComponent || f.tag === SimpleMemoComponent)
        ) {
          const role = outermostElement(f)?.getAttribute("role");
          if (role === "cell" || role === "columnheader") {
            window.__renderCounts[role] += 1;
          }
        }
        visit(f.child, current);
      }
    };
    Object.defineProperty(window, "__REACT_DEVTOOLS_GLOBAL_HOOK__", {
      value: {
        checkDCE() {},
        inject: () => 1,
        onCommitFiberRoot(_: number, root: { current: Fiber }) {
          const current = new WeakSet<Fiber>();
          visit(root.current, current);
          previous = current;
        },
        onCommitFiberUnmount() {},
        onPostCommitFiberRoot() {},
        renderers: new Map(),
        supportsFiber: true,
      },
    });
  });
  await page.reload();
};

const firstBodyColIndex = (page: Page) =>
  page
    .locator(".vuuTable-body .vuuTableRow")
    .first()
    .locator(":scope > [role='cell']")
    .first()
    .getAttribute("aria-colindex");

test.describe("WHEN a table with many columns is scrolled horizontally", () => {
  test("THEN header cells do not re-render as columns enter the viewport", async ({
    browserName,
    mount,
    page,
  }) => {
    test.skip(
      browserName !== "chromium",
      "Counting renders relies on React's DevTools hook, checked once",
    );
    await installRenderCounter(page);
    await mount("Table/TEST/TwoHundredColumns");
    await new PwTable(page).dataLoaded;

    const startColIndex = await firstBodyColIndex(page);
    await page.evaluate(() => {
      window.__countRenders = true;
    });

    const container = page.locator(".vuuTable-contentContainer");
    for (let i = 0; i < 5; i++) {
      await container.evaluate((el) => {
        el.scrollLeft += 600;
      });
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(resolve)),
      );
    }
    await expect.poll(() => firstBodyColIndex(page)).not.toBe(startColIndex);

    const counts = await page.evaluate(() => {
      window.__countRenders = false;
      return window.__renderCounts;
    });
    // Body cells for the new columns rendered, so the column window moved
    expect(counts.cell).toBeGreaterThan(0);
    expect(counts.columnheader).toBe(0);
  });
});
