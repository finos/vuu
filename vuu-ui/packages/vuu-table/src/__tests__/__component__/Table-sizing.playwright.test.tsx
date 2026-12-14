import { expect, test, type Locator } from "../../../../../playwright/fixtures";

const getDimensions = async (locator: Locator): Promise<[number, number]> => {
  const box = await locator.boundingBox();
  if (box) {
    const { height, width } = box;
    return [Math.round(width), Math.round(height)];
  } else {
    throw Error("unable to resolve locator");
  }
};

test.describe("explicit sizing", () => {
  test("no scrollbars required, columns default (static) sizing, width greater than combined column width", async ({
    mount,
    page,
  }) => {
    await mount("Table/Misc/TestTable", {
      height: 625,
      rowCount: 20,
      width: 1000,
    });

    const vuuTable = page.getByTestId("test-table");
    await expect(await getDimensions(vuuTable)).toEqual([1000, 625]);

    const scrollbarContainer = page.locator(".vuuTable-scrollbarContainer");
    expect(await getDimensions(scrollbarContainer)).toEqual([1000, 600]);

    const contentContainer = page.locator(".vuuTable-contentContainer");
    expect(await getDimensions(contentContainer)).toEqual([1000, 625]);

    const table = page.getByRole("table");
    // 20 rows @ 20 plus header height 25
    // bookends plus combined column widths = 908
    expect(await getDimensions(table)).toEqual([908, 425]);
  });

  test("no scrollbars required, columns fit sizing, width greater than combined default column width", async ({
    mount,
    page,
  }) => {
    await mount("Table/Misc/TestTable", {
      columnLayout: "fit",
      height: 625,
      rowCount: 20,
      width: 1000,
    });

    const vuuTable = page.getByTestId("test-table");
    await expect(await getDimensions(vuuTable)).toEqual([1000, 625]);

    const scrollbarContainer = page.locator(".vuuTable-scrollbarContainer");
    expect(await getDimensions(scrollbarContainer)).toEqual([1000, 600]);

    const contentContainer = page.locator(".vuuTable-contentContainer");
    expect(await getDimensions(contentContainer)).toEqual([1000, 625]);

    const table = page.getByRole("table");
    // 20 rows @ 20 plus header height 25
    // bookends plus combined column widths = 908
    expect(await getDimensions(table)).toEqual([1000, 425]);
  });

  test("vertical scrollbar required, columns default (static) sizing, width greater than combined column width", async ({
    mount,
    page,
  }) => {
    await mount("Table/Misc/TestTable", {
      height: 625,
      rowCount: 100,
      width: 1000,
    });

    const vuuTable = page.getByTestId("test-table");
    await expect(await getDimensions(vuuTable)).toEqual([1000, 625]);

    const scrollbarContainer = page.locator(".vuuTable-scrollbarContainer");
    expect(await getDimensions(scrollbarContainer)).toEqual([1000, 600]);

    const contentContainer = page.locator(".vuuTable-contentContainer");
    expect(await getDimensions(contentContainer)).toEqual([990, 625]);

    const table = page.getByRole("table");
    // 100 rows @ 20 plus header height 25
    expect(await getDimensions(table)).toEqual([908, 2025]);
  });

  test("vertical scrollbar required, columns fit sizing, width greater than combined column width", async ({
    mount,
    page,
  }) => {
    await mount("Table/Misc/TestTable", {
      columnLayout: "fit",
      height: 625,
      rowCount: 100,
      width: 1000,
    });

    const vuuTable = page.getByTestId("test-table");
    await expect(await getDimensions(vuuTable)).toEqual([1000, 625]);

    const scrollbarContainer = page.locator(".vuuTable-scrollbarContainer");
    expect(await getDimensions(scrollbarContainer)).toEqual([1000, 600]);

    const contentContainer = page.locator(".vuuTable-contentContainer");
    expect(await getDimensions(contentContainer)).toEqual([990, 625]);

    const table = page.getByRole("table");
    // 100 rows @ 20 plus header height 25
    expect(await getDimensions(table)).toEqual([990, 2025]);
  });

  test("vertical scrollbars required, checkbox selection, columns fit sizing, width greater than combined default column width", async ({
    mount,
    page,
  }) => {
    await mount("Table/Rows/TableSelection/CheckboxSelection", {
      columnLayout: "fit",
      height: 625,
      width: 1000,
    });

    const scrollbarContainer = page.locator(".vuuTable-scrollbarContainer");
    expect(await getDimensions(scrollbarContainer)).toEqual([1000, 600]);

    const contentContainer = page.locator(".vuuTable-contentContainer");
    expect(await getDimensions(contentContainer)).toEqual([990, 625]);

    const table = page.getByRole("table");
    expect(await getDimensions(table)).toEqual([990, 200025]);

    const vuuTable = page.getByTestId("table");
    await expect(await getDimensions(vuuTable)).toEqual([1000, 625]);
  });
  test("vertical and horizontal scrollbars required, columns default (static) sizing, width greater than combined column width", async ({
    mount,
    page,
  }) => {
    await mount("Table/Misc/TestTable", {
      height: 625,
      rowCount: 100,
      width: 800,
    });

    const scrollbarContainer = page.locator(".vuuTable-scrollbarContainer");
    expect(await getDimensions(scrollbarContainer)).toEqual([800, 600]);

    const contentContainer = page.locator(".vuuTable-contentContainer");
    expect(await getDimensions(contentContainer)).toEqual([790, 615]);

    const table = page.getByRole("table");
    expect(await getDimensions(table)).toEqual([908, 2025]);

    const vuuTable = page.getByTestId("test-table");
    await expect(await getDimensions(vuuTable)).toEqual([800, 625]);
  });
});

test.describe("viewportRowLimit", () => {
  test.describe("WHEN rendered with default rowHeight", () => {
    test("THEN expected classname is present and all dimensions are correct", async ({
      mount,
      page,
    }) => {
      await mount("Table/Layout/TableLayout/ViewportRowLimitDefaultRowHeight");

      const scrollbarContainer = page.locator(".vuuTable-scrollbarContainer");
      expect(await getDimensions(scrollbarContainer)).toEqual([600, 210]);

      const contentContainer = page.locator(".vuuTable-contentContainer");
      expect(await getDimensions(contentContainer)).toEqual([590, 225]);

      const vuuTable = page.getByTestId("table");
      await expect(await getDimensions(vuuTable)).toEqual([600, 235]);
      await expect(vuuTable).toContainClass("vuuTable-viewportRowLimit");
    });
  });
  test.describe("WHEN rendered with explicit rowHeight", () => {
    test("THEN expected classname is present", async ({ mount, page }) => {
      await mount("Table/Layout/TableLayout/ViewportRowLimitExplicitRowHeight");

      const scrollbarContainer = page.locator(".vuuTable-scrollbarContainer");
      expect(await getDimensions(scrollbarContainer)).toEqual([600, 310]);

      const contentContainer = page.locator(".vuuTable-contentContainer");
      expect(await getDimensions(contentContainer)).toEqual([590, 325]);

      const vuuTable = page.getByTestId("table");
      await expect(await getDimensions(vuuTable)).toEqual([600, 335]);
      await expect(vuuTable).toContainClass("vuuTable-viewportRowLimit");
    });
  });
});

test.describe("maxViewportRowLimit", () => {
  test.describe("WHEN rendered with more rows than viewport can accommodate and horizontal scrollbar", () => {
    test("THEN height is based on rows rendered and scrollbar", async ({
      mount,
      page,
    }) => {
      await mount(
        "Table/Layout/TableLayout/MaxViewportRowLimitRowsExceedLimit",
      );

      const scrollbarContainer = page.locator(".vuuTable-scrollbarContainer");
      expect(await getDimensions(scrollbarContainer)).toEqual([600, 210]);

      const contentContainer = page.locator(".vuuTable-contentContainer");
      expect(await getDimensions(contentContainer)).toEqual([590, 225]);

      const table = page.getByRole("table");
      expect(await getDimensions(table)).toEqual([908, 200025]);

      const vuuTable = page.getByTestId("table");
      await expect(await getDimensions(vuuTable)).toEqual([600, 235]);
    });
  });

  test.describe("WHEN rendered with not enough rows to fill viewport, no horizontal scrollbar", () => {
    test("THEN height is reduced to just accommodate visible row", async ({
      mount,
      page,
    }) => {
      await mount("Table/Layout/TableLayout/MaxViewportRowLimitFewRows", {
        width: 600,
      });

      const scrollbarContainer = page.locator(".vuuTable-scrollbarContainer");
      expect(await getDimensions(scrollbarContainer)).toEqual([600, 80]);

      const contentContainer = page.locator(".vuuTable-contentContainer");
      expect(await getDimensions(contentContainer)).toEqual([600, 105]);

      const table = page.getByRole("table");
      // 4 columns x 100px + bookends
      expect(await getDimensions(table)).toEqual([408, 105]);

      const vuuTable = page.getByTestId("table");
      await expect(await getDimensions(vuuTable)).toEqual([600, 105]);
    });
  });
  test.describe("WHEN rendered with not enough rows to fill viewport, with horizontal scrollbar", () => {
    test("THEN height is reduced to just accommodate visible rows", async ({
      mount,
      page,
    }) => {
      await mount("Table/Layout/TableLayout/MaxViewportRowLimitFewRows", {
        width: 300,
      });
      const vuuTable = page.getByTestId("table");

      const scrollbarContainer = page.locator(".vuuTable-scrollbarContainer");
      expect(await getDimensions(scrollbarContainer)).toEqual([300, 90]);

      const contentContainer = page.locator(".vuuTable-contentContainer");
      expect(await getDimensions(contentContainer)).toEqual([300, 105]);

      const table = page.getByRole("table");
      expect(await getDimensions(table)).toEqual([408, 105]);

      await expect(await getDimensions(vuuTable)).toEqual([300, 115]);
    });
  });
});

test.describe("WHEN a table is made smaller than the size last measured", () => {
  test("THEN its container does not need to scroll", async ({
    mount,
    page,
  }) => {
    await mount("Table/Misc/TestTable", {
      height: "100%",
      rowCount: 10,
      width: "100%",
    });
    const vuuTable = page.getByTestId("test-table");
    await expect(vuuTable.getByRole("row").first()).toBeVisible();

    const overflow = await vuuTable.evaluate((table) => {
      const container = table.parentElement as HTMLElement;
      const { clientHeight, clientWidth } = table;
      container.style.overflow = "auto";
      container.style.height = `${clientHeight - 50}px`;
      container.style.width = `${clientWidth - 50}px`;
      // Read immediately, before the table has measured its new size
      return {
        tableResized:
          table.clientHeight === clientHeight - 50 &&
          table.clientWidth === clientWidth - 50,
        x: container.scrollWidth - container.clientWidth,
        y: container.scrollHeight - container.clientHeight,
      };
    });

    expect(overflow).toEqual({ tableResized: true, x: 0, y: 0 });
  });
});
