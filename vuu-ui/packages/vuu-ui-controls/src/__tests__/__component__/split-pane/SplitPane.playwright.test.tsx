import type { Locator, Page } from "@playwright/test";
import { expect, test } from "../../../../../../playwright/fixtures";

const sizesOf = async (
  pane1: Locator,
  pane2: Locator,
  dimension: "width" | "height",
) => {
  const box1 = await pane1.boundingBox();
  const box2 = await pane2.boundingBox();
  return [box1?.[dimension] ?? 0, box2?.[dimension] ?? 0];
};

test.describe("Given a SplitPane", () => {
  test("THEN a splitter is rendered between the two panes", async ({
    mount,
  }) => {
    const component = await mount(
      "Controls/Containers/SplitPane/DefaultSplitPane",
    );
    const splitPane = component.getByTestId("split-pane");
    const splitter = splitPane.getByRole("separator");
    await expect(splitter).toHaveCount(1);
    await expect(splitter).toHaveAttribute("aria-orientation", "vertical");
    await expect(splitter).toHaveAttribute("tabindex", "0");
    const children = splitPane.locator(":scope > *");
    await expect(children).toHaveCount(3);
    await expect(children.nth(0)).toHaveAttribute("data-testid", "pane-1");
    await expect(children.nth(1)).toHaveAttribute("role", "separator");
    await expect(children.nth(2)).toHaveAttribute("data-testid", "pane-2");
  });

  test.describe("WHEN splitter is dragged with mouse", () => {
    test("THEN panes are resized and onSplitterMoved invoked", async ({
      mount,
      page,
    }) => {
      const component = await mount(
        "Controls/Containers/SplitPane/DefaultSplitPane",
      );
      const pane1 = component.getByTestId("pane-1");
      const pane2 = component.getByTestId("pane-2");
      const splitter = component.getByRole("separator");

      const [w1, w2] = await sizesOf(pane1, pane2, "width");
      expect(w1).toBeCloseTo(200, 0);

      const box = await splitter.boundingBox();
      if (box === null) throw Error("no splitter bounding box");
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 50, y, { steps: 5 });
      await page.mouse.up();

      const [newW1, newW2] = await sizesOf(pane1, pane2, "width");
      expect(newW1).toBeCloseTo(w1 + 50, 0);
      expect(newW2).toBeCloseTo(w2 - 50, 0);
      await expect(component.getByTestId("sizes")).toHaveValue(
        `${Math.round(newW1)},${Math.round(newW2)}`,
      );
      await expect(splitter).toBeFocused();
    });
  });

  test.describe("WHEN splitter is focused and arrow keys pressed", () => {
    test("THEN panes are resized", async ({ mount, page }) => {
      const component = await mount(
        "Controls/Containers/SplitPane/DefaultSplitPane",
      );
      const pane1 = component.getByTestId("pane-1");
      const pane2 = component.getByTestId("pane-2");
      const splitter = component.getByRole("separator");
      const [w1] = await sizesOf(pane1, pane2, "width");

      await splitter.focus();
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("Shift+ArrowRight");
      expect((await sizesOf(pane1, pane2, "width"))[0]).toBeCloseTo(w1 + 11, 0);
      await page.keyboard.press("ArrowLeft");
      expect((await sizesOf(pane1, pane2, "width"))[0]).toBeCloseTo(w1 + 10, 0);
    });
  });

  test.describe("WHEN direction is column", () => {
    test("THEN splitter resizes panes vertically", async ({ mount, page }) => {
      const component = await mount(
        "Controls/Containers/SplitPane/ColumnSplitPane",
      );
      const pane1 = component.getByTestId("pane-1");
      const pane2 = component.getByTestId("pane-2");
      const splitter = component.getByRole("separator");
      await expect(splitter).toHaveAttribute("aria-orientation", "horizontal");

      const [h1, h2] = await sizesOf(pane1, pane2, "height");
      await splitter.focus();
      await page.keyboard.press("Shift+ArrowDown");
      const [newH1, newH2] = await sizesOf(pane1, pane2, "height");
      expect(newH1).toBeCloseTo(h1 + 10, 0);
      expect(newH2).toBeCloseTo(h2 - 10, 0);
    });
  });

  test.describe("WHEN panes have min and max sizes", () => {
    test("THEN splitter movement respects them", async ({ mount, page }) => {
      const component = await mount(
        "Controls/Containers/SplitPane/SplitPaneMinMaxSizes",
      );
      const pane1 = component.getByTestId("pane-1");
      const pane2 = component.getByTestId("pane-2");
      const splitter = component.getByRole("separator");

      await splitter.focus();
      await page.keyboard.press("Home");
      expect((await sizesOf(pane1, pane2, "width"))[0]).toBeCloseTo(100, 0);

      await page.keyboard.press("End");
      const [w1, w2] = await sizesOf(pane1, pane2, "width");
      expect(w1).toBeCloseTo(400, 0);
      expect(w2).toBeGreaterThanOrEqual(150);
    });
  });

  test.describe("WHEN only a single child is rendered", () => {
    test("THEN no splitter is rendered", async ({ mount }) => {
      const component = await mount(
        "Controls/Containers/SplitPane/SplitPaneSingleChild",
      );
      await expect(component.getByRole("separator")).toHaveCount(1);
      await component.getByRole("button").click();
      await expect(component.getByRole("separator")).toHaveCount(0);
    });
  });

  test.describe("WHEN direction changes after panes have been resized", () => {
    test("THEN panes fill the new cross axis", async ({ mount, page }) => {
      const component = await mount(
        "Controls/Containers/SplitPane/SplitPaneChangeDirection",
      );
      const pane1 = component.getByTestId("pane-1");
      const pane2 = component.getByTestId("pane-2");
      await component.getByRole("separator").focus();
      await page.keyboard.press("Shift+ArrowRight");
      expect((await sizesOf(pane1, pane2, "width"))[0]).toBeCloseTo(210, 0);

      await component.getByRole("button").click();
      const [w1, w2] = await sizesOf(pane1, pane2, "width");
      expect(w1).toBeGreaterThan(590);
      expect(w2).toBeCloseTo(w1, 0);
    });
  });

  test.describe("WHEN a pane is a SidePanel", () => {
    /** Width of the panel in every frame until it has settled */
    const recordWidths = async (page: Page, action: () => Promise<void>) => {
      const widths = page.evaluate(
        () =>
          new Promise<number[]>((resolve) => {
            const widths: number[] = [];
            const start = performance.now();
            const record = () => {
              const pane = document.querySelector('[data-testid="pane-2"]');
              widths.push(pane?.getBoundingClientRect().width ?? 0);
              if (performance.now() - start < 1500) {
                requestAnimationFrame(record);
              } else {
                resolve(widths);
              }
            };
            record();
          }),
      );
      await action();
      return widths;
    };

    const isBetween = (min: number, max: number) => (width: number) =>
      width > min && width < max;

    test("THEN there is a splitter only while the panel is open", async ({
      mount,
    }) => {
      const component = await mount(
        "Controls/Containers/SplitPane/SplitPaneWithSidePanel",
      );
      const splitter = component.getByRole("separator");
      const trigger = component.getByRole("button", { name: "Toggle panel" });
      await expect(splitter).toHaveCount(0);

      await trigger.click();
      await expect(splitter).toBeVisible();
      // 800px wide, of which the panel takes 300px
      await expect(splitter).toHaveAttribute("aria-valuenow", /^6[23]$/);

      await trigger.click();
      await expect(splitter).toHaveCount(0);
    });

    test("THEN it animates open, from less than its min width", async ({
      mount,
      page,
    }) => {
      const component = await mount(
        "Controls/Containers/SplitPane/SplitPaneWithSidePanel",
      );
      const widths = await recordWidths(page, () =>
        component.getByRole("button", { name: "Toggle panel" }).click(),
      );
      expect(widths.some(isBetween(1, 190))).toBe(true);
      expect(widths.some(isBetween(210, 299))).toBe(true);
      expect(widths.at(-1)).toBeCloseTo(300, 0);
    });

    test("THEN it animates closed after the splitter has been moved", async ({
      mount,
      page,
    }) => {
      const component = await mount(
        "Controls/Containers/SplitPane/SplitPaneWithSidePanel",
      );
      const trigger = component.getByRole("button", { name: "Toggle panel" });
      const pane1 = component.getByTestId("pane-1");
      const pane2 = component.getByTestId("pane-2");
      await recordWidths(page, () => trigger.click());
      await component.getByRole("separator").focus();
      for (let i = 0; i < 5; i++) {
        await page.keyboard.press("Shift+ArrowLeft");
      }
      expect((await sizesOf(pane1, pane2, "width"))[1]).toBeCloseTo(350, 0);

      const widths = await recordWidths(page, () => trigger.click());
      expect(widths.some(isBetween(210, 340))).toBe(true);
      expect(widths.some(isBetween(1, 190))).toBe(true);
      await expect(pane2).toHaveCount(0);
      // the other pane takes all the space
      expect((await pane1.boundingBox())?.width).toBeGreaterThan(790);
    });
  });
});
