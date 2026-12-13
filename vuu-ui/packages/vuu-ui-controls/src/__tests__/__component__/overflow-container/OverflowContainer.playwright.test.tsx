import { test, expect } from "../../../../../../playwright/fixtures";


test.describe("WHEN it initially renders, with enough space for all items", () => {
  test("THEN all child items will be visible, and none will be marked as wrapped", async ({
    mount,
  }) => {
    const component = await mount(
      "Controls/Containers/OverflowContainer/TestFixtureSimpleOverflowContainer",
      { width: 700 },
    );

    const container = component.getByTestId("overflow-container");
    await expect(container).toHaveClass(/vuuOverflowContainer/);
    await expect(container).not.toHaveClass(
      /vuuOverflowContainer-wrapContainer-overflowed/,
    );
  });
});

test.describe("WHEN it initially renders, with space for all but one items", () => {
  test("THEN all but one items will be visible, one will be marked as wrapped and overflow Indicator will be visible", async ({
    mount,
  }) => {
    const component = await mount(
      "Controls/Containers/OverflowContainer/TestFixtureSimpleOverflowContainer",
      { width: 600 },
    );

    const container = component.getByTestId("overflow-container");
    const wrapContainer = container.locator("> *").first();
    await expect(wrapContainer).toContainClass(
      "vuuOverflowContainer-wrapContainer-overflowed",
    );
  });
});

test.describe("WHEN some items have overflowed, and it becomes narrower", () => {
  test("THEN the overflow menu lists the hidden items only", async ({
    mount,
    page,
  }) => {
    const component = await mount(
      "Controls/Containers/OverflowContainer/TestFixtureSimpleOverflowContainer",
      { width: 500 },
    );

    const container = component.getByTestId("overflow-container");
    const hiddenItems = container.locator(".vuuOverflowContainer-item.wrapped");
    await expect(hiddenItems).toHaveCount(2);

    await container.evaluate((el) => {
      el.style.width = "330px";
    });
    await expect(hiddenItems).toHaveCount(3);

    await container.getByRole("button").click();
    await expect(page.getByRole("menuitem")).toHaveText([
      "Item 4",
      "Item 5",
      "Item 6",
    ]);
  });
});
