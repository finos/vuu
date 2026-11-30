import type { Page } from "@playwright/test";
import { expect, test } from "../../../../../../playwright/fixtures";

const EXAMPLES = "DataEditing/EditableTable";

const editableTable = (page: Page) => page.getByTestId("edit-table");
const submitPrompt = (page: Page) => page.getByTestId("confirm-submit");
const log = (page: Page) => page.getByTestId("log").getByRole("listitem");
const button = (page: Page, name: string) =>
  page.getByRole("button", { exact: true, name });

const startEditing = async (page: Page, description: string) => {
  await page.getByRole("radio", { name: "Edit" }).click();
  const textbox = page.getByRole("textbox", { name: "description" }).first();
  await textbox.fill(description);
  await textbox.press("Enter");
  await expect(button(page, "Save")).toBeEnabled();
};

const expectMode = (page: Page, mode: "edit" | "view") =>
  expect(editableTable(page)).toContainClass(
    `vuuEditableTableContainer-${mode}`,
  );

const ASKED = "asked: 1 row, force false";

test.describe("confirmSubmit function", () => {
  // Save is the EditButtons button, Apply calls useTableEditor().save
  for (const saveButton of ["Save", "Apply"]) {
    test.describe(`with ${saveButton}`, () => {
      test.beforeEach(async ({ mount, page }) => {
        await mount(`${EXAMPLES}/ConfirmSubmitFunction`);
        await startEditing(page, "My edit");
        await button(page, saveButton).click();
        await expect(log(page)).toHaveText([ASKED]);
        await expect(submitPrompt(page)).toHaveCount(0);
      });

      test("true saves and returns to view mode", async ({ page }) => {
        await button(page, "Approve").click();
        await expectMode(page, "view");
        await expect(log(page)).toHaveText([ASKED, "saved"]);
        await expect(
          page.getByRole("row").filter({ hasText: "My edit" }),
        ).toHaveCount(1);
      });

      test("false keeps the edits, saving again asks again", async ({
        page,
      }) => {
        await button(page, "Decline").click();
        await expect(button(page, "Decline")).toBeDisabled();
        await expectMode(page, "edit");
        await expect(
          page.getByRole("textbox", { name: "description" }).first(),
        ).toHaveValue("My edit");

        await button(page, saveButton).click();
        await expect(log(page)).toHaveText([ASKED, ASKED]);
      });

      test("a rejection is reported and keeps editing", async ({ page }) => {
        const pageErrors: Error[] = [];
        page.on("pageerror", (error) => pageErrors.push(error));
        await button(page, "Fail").click();
        await expect(log(page)).toHaveText([
          ASKED,
          "save error: approval unavailable",
        ]);
        await expectMode(page, "edit");
        await expect(button(page, "Save")).toBeEnabled();
        expect(pageErrors).toEqual([]);
      });

      test("Save and Cancel are ignored while it is pending", async ({
        page,
      }) => {
        await button(page, "Save").click();
        await button(page, "Save").press("Enter");
        await button(page, "Apply").click();
        await button(page, "Cancel").click();
        await button(page, "Revert").click();
        await page.getByRole("radio", { name: "View" }).click();
        await expectMode(page, "edit");
        await expect(log(page)).toHaveText([ASKED]);

        await button(page, "Approve").click();
        await expectMode(page, "view");
        await expect(log(page)).toHaveText([ASKED, "saved"]);
      });
    });
  }

  test("is not called when there is nothing to save", async ({
    mount,
    page,
  }) => {
    await mount(`${EXAMPLES}/ConfirmSubmitFunction`);
    await button(page, "Apply").click();
    await page.getByRole("radio", { name: "Edit" }).click();
    await expect(button(page, "Save")).toBeDisabled();
    await button(page, "Apply").click();
    await expectMode(page, "edit");
    await expect(log(page)).toHaveCount(0);
  });
});

test.describe("ConfirmSubmitPrompt, extended with a reason", () => {
  test("shows the changed rows and saves once there is a reason", async ({
    mount,
    page,
  }) => {
    await mount(`${EXAMPLES}/ConfirmSubmitReason`);
    await startEditing(page, "With a reason");
    await button(page, "Save").click();

    const prompt = submitPrompt(page);
    await expect(prompt).toHaveCount(1);
    await expect(prompt).toContainText(
      "Are you sure you want to change the following instruments",
    );
    const rows = prompt
      .getByRole("row")
      .filter({ has: page.getByRole("cell") });
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText("With a reason");
    await expect(
      prompt.getByRole("columnheader").filter({ hasText: /\w/ }),
    ).toHaveText(["ric", "description", "currency", "lotSize"]);

    const confirm = prompt.getByRole("button", { name: "Confirm" });
    await expect(confirm).toBeDisabled();
    await prompt.getByRole("textbox", { name: "Reason" }).fill("Typo");
    await confirm.click();

    await expect(prompt).toHaveCount(0);
    await expectMode(page, "view");
    await expect(page.getByTestId("saved-reason")).toHaveText("Typo");
  });

  for (const dismiss of ["Cancel", "Escape"]) {
    test(`${dismiss} keeps editing, and Save asks again`, async ({
      mount,
      page,
    }) => {
      await mount(`${EXAMPLES}/ConfirmSubmitReason`);
      await startEditing(page, "Not yet");
      await button(page, "Save").click();

      const prompt = submitPrompt(page);
      await prompt.getByRole("textbox", { name: "Reason" }).fill("Typo");
      if (dismiss === "Cancel") {
        await prompt.getByRole("button", { name: "Cancel" }).click();
      } else {
        await page.keyboard.press("Escape");
      }
      await expect(prompt).toHaveCount(0);
      await expectMode(page, "edit");

      await button(page, "Save").click();
      await expect(prompt.getByRole("textbox", { name: "Reason" })).toHaveValue(
        "",
      );
    });
  }
});
