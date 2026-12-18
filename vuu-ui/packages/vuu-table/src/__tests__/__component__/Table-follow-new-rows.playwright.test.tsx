import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../playwright/fixtures";

const cell = (page: Page, text: string) =>
  page.getByRole("cell", { exact: true, name: text });

const scrollTableTo = (page: Page, where: "top" | "end") =>
  page.locator(".vuuTable-contentContainer").evaluate((el, where) => {
    el.scrollTop = where === "top" ? 0 : el.scrollHeight;
  }, where);

test.describe("Table followNewRows", () => {
  test("opens at the last row", async ({ mount, page }) => {
    await mount("Table/Rows/FollowNewRows/FollowNewRows");
    await expect(cell(page, "Event 49")).toBeInViewport();
    await expect(cell(page, "Event 0")).not.toBeInViewport();
  });

  test("keeps the last row in view as rows are added", async ({
    mount,
    page,
  }) => {
    await mount("Table/Rows/FollowNewRows/FollowNewRows");
    await expect(cell(page, "Event 49")).toBeInViewport();
    await page.getByRole("button", { name: "Add 20 rows" }).click();
    await expect(cell(page, "Event 69")).toBeInViewport();
    await page.getByRole("button", { name: "Add a row" }).click();
    await expect(cell(page, "Event 70")).toBeInViewport();
  });

  test("stays where it is when scrolled away from the end, until scrolled back", async ({
    mount,
    page,
  }) => {
    await mount("Table/Rows/FollowNewRows/FollowNewRows");
    await expect(cell(page, "Event 49")).toBeInViewport();
    await scrollTableTo(page, "top");
    await expect(cell(page, "Event 0")).toBeInViewport();

    await page.getByRole("button", { name: "Add 20 rows" }).click();
    await expect(cell(page, "Event 0")).toBeInViewport();

    await scrollTableTo(page, "end");
    await expect(cell(page, "Event 69")).toBeInViewport();
    await page.getByRole("button", { name: "Add a row" }).click();
    await expect(cell(page, "Event 70")).toBeInViewport();
  });

  test("follows rows added to an empty table", async ({ mount, page }) => {
    await mount("Table/Rows/FollowNewRows/FollowNewRowsEmpty");
    await page.getByRole("button", { name: "Add 20 rows" }).click();
    await page.getByRole("button", { name: "Add 20 rows" }).click();
    await expect(cell(page, "Event 39")).toBeInViewport();
    await expect(cell(page, "Event 0")).not.toBeInViewport();
  });

  test("does not follow without the option", async ({ mount, page }) => {
    await mount("Table/Rows/FollowNewRows/FollowNewRowsEmpty");
    await page.getByRole("switch", { name: "Follow new rows" }).click();
    await page.getByRole("button", { name: "Add 20 rows" }).click();
    await page.getByRole("button", { name: "Add 20 rows" }).click();
    await expect(cell(page, "Event 0")).toBeInViewport();
    await expect(cell(page, "Event 39")).not.toBeInViewport();
  });
});
