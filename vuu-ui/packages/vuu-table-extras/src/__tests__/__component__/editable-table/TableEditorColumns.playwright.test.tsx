import { expect, test } from "../../../../../../playwright/fixtures";

test.describe("useTableEditorColumns", () => {
  test("a cell renderer shows the label of a hidden column", async ({
    mount,
    page,
  }) => {
    await mount("DataEditing/EditableTable/ColumnLabelsInCellRenderer");
    const firstRow = page
      .getByRole("row")
      .filter({ has: page.getByRole("cell") })
      .first();
    await expect(firstRow).toContainText(/\(Ccy [A-Z]{3}\)/);
    await expect(page.getByRole("columnheader", { name: "Ccy" })).toHaveCount(
      0,
    );
  });
});
