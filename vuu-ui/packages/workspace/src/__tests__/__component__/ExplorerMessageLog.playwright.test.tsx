import type { Locator } from "@playwright/test";
import { expect, test } from "../../../../../playwright/fixtures";

const messageList = (component: Locator) =>
  component.getByRole("listbox", { name: /^Messages, / });

const messageTypes = (component: Locator) =>
  messageList(component)
    .getByRole("option")
    .locator(".vuuMessageLogRow-type")
    .allTextContents();

test.describe("Explorer message log", () => {
  test("lists a table's messages, oldest first", async ({ mount }) => {
    const component = await mount("VuuExplorer/MessageLog/MessageLog");
    await expect(messageList(component).getByRole("option")).toHaveCount(9);
    const types = await messageTypes(component);
    expect(types[0]).toContain("CREATE_VP");
    expect(types.at(-1)).toContain("RPC_RESPONSE");
    await expect(component.getByText("9 of 9 messages")).toBeVisible();
    await expect(component.getByText("No such RPC").first()).toBeVisible();
  });

  test("shows the newest first from the Time header", async ({ mount }) => {
    const component = await mount("VuuExplorer/MessageLog/MessageLog");
    await component
      .getByRole("button", { name: /^Time, oldest first/ })
      .click();
    await expect(
      component.getByRole("listbox", { name: "Messages, newest first" }),
    ).toBeVisible();
    const types = await messageTypes(component);
    expect(types[0]).toContain("RPC_RESPONSE");
    expect(types.at(-1)).toContain("CREATE_VP");
  });

  test("filters by kind and by text", async ({ mount }) => {
    const component = await mount("VuuExplorer/MessageLog/MessageLog");
    await component.getByRole("checkbox", { name: /^Rows/ }).click();
    await expect(component.getByText("6 of 9 messages")).toBeVisible();

    await component
      .getByRole("combobox", { name: "Filter messages" })
      .fill("dir:out");
    await expect(messageList(component).getByRole("option")).toHaveCount(3);
    await expect(component.getByText("3 of 9 messages")).toBeVisible();
  });

  test("shows a message, and goes to its reply", async ({ mount }) => {
    const component = await mount("VuuExplorer/MessageLog/MessageLog");
    await messageList(component)
      .getByRole("option")
      .filter({ hasText: "CHANGE_VP_RANGE" })
      .filter({ hasNotText: "SUCCESS" })
      .click();
    const detail = component.getByRole("region", { name: "Message detail" });
    await expect(detail.getByText("client to server")).toBeVisible();

    await detail.getByRole("button", { name: /Reply/ }).click();
    await expect(detail.getByText("CHANGE_VP_RANGE_SUCCESS")).toBeVisible();
    await expect(detail.getByText("server to client")).toBeVisible();

    await detail.getByRole("tab", { name: "Raw JSON" }).click();
    await expect(detail.locator("pre")).toContainText('"requestId": "range-1"');
  });

  test("decodes rows, marking the values that changed", async ({ mount }) => {
    const component = await mount("VuuExplorer/MessageLog/MessageLog");
    await messageList(component)
      .getByRole("option")
      .filter({ hasText: "TABLE_ROW" })
      .last()
      .click();
    const detail = component.getByRole("region", { name: "Message detail" });
    await expect(
      detail.getByRole("columnheader", { name: "bid" }),
    ).toBeVisible();
    await expect(detail.locator(".vuuMessageLogCell-changed")).toHaveText(
      "101.75",
    );
  });

  test("says when Row values began, and shows the latest rows", async ({
    mount,
  }) => {
    const component = await mount("VuuExplorer/MessageLog/MessageLog");
    await messageList(component)
      .getByRole("option")
      .filter({ hasText: "TABLE_ROW" })
      .first()
      .click();
    const detail = component.getByRole("region", { name: "Message detail" });
    await detail.getByRole("button", { name: "Turn on Row values" }).click();
    await expect(
      component.getByRole("switch", { name: "Row values" }),
    ).toBeChecked();
    await expect(detail.getByText(/came before that/)).toBeVisible();

    await detail.getByRole("button", { name: "Show the latest rows" }).click();
    await expect(detail.locator(".vuuMessageLogCell-changed")).toHaveText(
      "101.75",
    );
  });

  test("keeps Row values on for the table in later sessions", async ({
    mount,
  }) => {
    let component = await mount("VuuExplorer/MessageLog/MessageLog");
    await component.getByRole("switch", { name: "Row values" }).click();
    await expect(
      component.getByRole("switch", { name: "Row values" }),
    ).toBeChecked();

    component = await mount("VuuExplorer/MessageLog/MessageLog");
    await expect(
      component.getByRole("switch", { name: "Row values" }),
    ).toBeChecked();
  });

  test("waits for a table the server has not opened", async ({ mount }) => {
    const component = await mount("VuuExplorer/MessageLog/MessageLogEmpty");
    await expect(component.getByText(/No messages yet/)).toBeVisible();
  });

  test("opens from the table footer", async ({ mount }) => {
    const component = await mount("VuuExplorer/Explorer/VuuExplorer");
    const page = component.page();
    await page.getByRole("radio", { name: "Tables" }).click();
    await page
      .getByRole("button", { exact: true, name: "Open SIMUL.instrumentPrices" })
      .focus();
    await page.keyboard.press("Enter");
    await page
      .locator(".vuuFilterTableFeature")
      .getByRole("button", { name: "Messages" })
      .click();
    await expect(
      page.getByRole("complementary", { name: /^Messages · / }),
    ).toBeVisible();
  });
});
