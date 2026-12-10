import { PwChart } from "@vuu-ui/vuu-playwright-helpers";
import { expect, test } from "../../../../../playwright/fixtures";

test.describe("Chart examples", () => {
  test("renders a chart from the simple line chart example", async ({
    mount,
    page,
  }) => {
    await mount("Charts/LineChart/SimpleLineChart");

    const chartElement = page.locator(".vuuChart");
    await expect(chartElement).toBeVisible();
    await expect(chartElement.locator("svg")).toBeVisible();
  });

  test("renders data exclusions from the chart context menu example", async ({
    mount,
    page,
  }) => {
    await mount("Charts/LineChart/DataExclusions");

    const chartElement = page.locator(".vuuChart");
    await expect(chartElement).toBeVisible();
    await expect(chartElement.locator("svg")).toBeVisible();
  });

  test("resizes the chart when the editable chart enters edit mode", async ({
    mount,
    page,
  }) => {
    await mount("Charts/LineChart/EditableChart");

    const chartElement = page.locator(".vuuChart");
    await expect(chartElement.locator("svg")).toBeVisible();
    const viewHeight = (await chartElement.boundingBox())?.height;
    const viewSvgHeight = (await chartElement.locator("svg").boundingBox())
      ?.height;

    await page.getByRole("radio", { name: "Edit" }).click();
    await expect(page.getByRole("button", { name: "Save" })).toBeVisible();

    if (viewHeight === undefined || viewSvgHeight === undefined) {
      throw Error("Unable to measure chart");
    }
    await expect
      .poll(async () => (await chartElement.boundingBox())?.height ?? 0)
      .toBeLessThan(viewHeight);
    await expect
      .poll(
        async () =>
          (await chartElement.locator("svg").boundingBox())?.height ?? 0,
      )
      .toBeLessThan(viewSvgHeight);
  });

  test("WHEN a data point is hovered THEN its series is emphasised in the tooltip", async ({
    mount,
    page,
  }) => {
    await mount("Charts/LineChart/SimpleLineChart");
    const chart = new PwChart(page);
    const tooltip = page.locator(".vuuChartTooltip");
    const hoveredEntry = tooltip.locator(".vuuChart-tooltip-entry-hovered");

    await (await chart.dataPoint("price", 3)).hover();
    await expect(hoveredEntry).toHaveCount(1);
    await expect(hoveredEntry).toContainText("price");

    await (await chart.dataPoint("volume", 3)).hover();
    await expect(hoveredEntry).toHaveCount(1);
    await expect(hoveredEntry).toContainText("volume");
  });
});
