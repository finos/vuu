# Page objects

A page object is a class that finds and works one component in a Playwright test. `@vuu-ui/vuu-playwright-helpers` has them for Vuu components, so your tests say what they do and don't depend on a component's HTML or class names.

```bash
npm install --save-dev @vuu-ui/vuu-playwright-helpers
```

| Page object      | For                                                  | Get it from                                        |
| ---------------- | ---------------------------------------------------- | -------------------------------------------------- |
| `PwTable`        | A [Table](https://finos.github.io/vuu/ui-docs/Docs/Table.md)                        | `new PwTable(page)`                                |
| `PwTableHeaderCell` | A column heading                                  | `table.headerCell("currency")`                     |
| `PwTableFooter`  | A table's footer                                     | `new PwTableFooter(page)`                          |
| `PwColumnPicker` | The column picker                                    | `footer.showColumnPicker()`                        |
| `PwContextMenu`  | A [context menu](https://finos.github.io/vuu/ui-docs/Docs/MenusAndNotifications/ContextMenus.md), a sub menu or a column menu | `table.showContextMenu("ric", 2)` |
| `PwMenuItem`     | One item of a menu                                   | `menu.menuItem("Filter")`                          |
| `PwChart`        | The `Chart` component                                 | `new PwChart(page)`                                |
| `PwChartDataPoint` | One point of a chart                               | `chart.dataPoint("price", 3)`                      |

Every page object has `locator`, the component's Playwright locator, for anything it has no method for. It also has `isReady()`, which waits until the component is visible, and `assertVisible()` and `assertNotAttached()`.

If a page has more than one of a component, say which you mean with a CSS selector or a locator:

```ts
const orders = new PwTable(page, page.getByTestId("orders"));
```

## Tables

Cells are found by column name and row number. The row number is the row's `aria-rowindex`, which starts at 1 and counts the column headings. With one row of headings, **the first row of data is row 2**.

```ts
const table = new PwTable(page);
await expect(await table.cell("ric", 2)).toHaveText("AAOO.L");
```

`cell` looks up the column first, so it needs its own `await`.

| To                                  | Use                                                                      |
| ----------------------------------- | ------------------------------------------------------------------------ |
| Wait for data                       | `await table.dataLoaded`                                                 |
| Count all the rows                  | `rowCount()`                                                             |
| Read a column                       | `columnValues("currency")`, the rows drawn now                           |
| Check which columns are shown       | `assertColumns(["ric", "currency"])`                                     |
| Select a row                        | Click a cell, then check `table.row(2)` has `aria-selected="true"`       |
| Edit a cell                         | `editCell("bbg", 2, "New value")`, or with `"cancel"` to press Escape    |
| Scroll                              | `scrollDown("page")`, `scrollDown("end")`, `scrollRight(200)`            |
| Open a column's menu                | `headerCell("currency").showColumnMenu()`                                |
| Check a cell has no context menu    | `assertNoContextMenu("currency", 2)`                                     |

## Menus

`showContextMenu` right-clicks a cell, and returns the menu once it is open and has the keyboard focus. This test uses the [Nested context menu](https://finos.github.io/vuu/ui-docs/Table.md) example from the Table examples, under Tools:

```tsx
const table = new PwTable(page);

const menu = await table.showContextMenu("ric", 2);
expect(await menu.menuItemLabels()).toEqual([
  "Copy text",
  "Filter",
  "Sort",
  "Delete row",
]);
expect(await menu.menuItem("Delete row").isDisabled()).toBe(true);

const filterMenu = await menu.menuItem("Filter").openSubMenu();
await filterMenu.menuItem("Include value").click();
await menu.assertNotAttached();
```

With the keyboard, check which item has the focus between key presses. A key pressed too soon can go to the item before:

```ts
await menu.press("ArrowDown");
await menu.assertFocusedMenuItem("Copy text");
await menu.press("Enter");
```

For a context menu on something other than a table or chart, use `PwContextMenu.open(page, action)`, where `action` does the right-click.

## Charts

A chart is one drawing, so there is no element to find for a value. `PwChart` works with the `Chart` component, but not yet with `CartesianChart` and the other [chart types](https://finos.github.io/vuu/ui-docs/Docs/Charts/ChartTypes.md). It finds a point by its column name, and either its position in the data, starting at 0, or its value on the x axis:

```tsx
const chart = await new PwChart(page).isReady();

expect(await chart.seriesNames()).toEqual(["price", "volume"]);
const point = await chart.dataPoint("price", 3);
expect(point.value).toBe(103);
```

`point.hover()`, `point.click()` and `point.showContextMenu()` use the mouse on it. The point's `value`, `x`, `y` and `isExcluded` are from when you asked for it, so ask again after the data changes:

```ts
await expect
  .poll(async () => (await chart.dataPoint("price", 3)).isExcluded)
  .toBe(true);
```

## Your own page objects

Extend `PwComponent`, and give it a CSS selector for your component. This one is for the currency buttons in [Component tests](https://finos.github.io/vuu/ui-docs/Docs/Testing/ComponentTests.md):

```tsx
import { expect, type Locator } from "@playwright/test";
import { PwComponent } from "@vuu-ui/vuu-playwright-helpers";

class PwCurrencyButtons extends PwComponent {
  protected readonly defaultCssSelector = "[aria-label='Currency']";

  button(currency: string): Locator {
    return this.locator.getByRole("radio", { name: currency });
  }

  async select(currency: string): Promise<void> {
    await this.button(currency).click();
    await expect(this.button(currency)).toBeChecked();
  }
}
```

The test then reads as what a user does:

```tsx
const currencies = new PwCurrencyButtons(page);
const table = new PwTable(page);

await currencies.select("EUR");

await expect(await table.cell("currency", 2)).toHaveText("EUR");
```

Write one when several tests use the same component. For a single test, Playwright's own locators are enough.

In the Vuu repository, add a page object for a Vuu component to `packages/vuu-playwright-helpers/src`, and export it from `index.ts`. Each method has an example in its comment.
