import { expect, test } from "../../../../../../playwright/fixtures";

const example = "DataEditing/BuildingBlocks/TableLookups/LookupColumns";

test.describe("Lookup columns on local data", () => {
  test("a lookup-cell shows the label of each row's value", async ({
    mount,
    page,
  }) => {
    await mount(example);
    for (const [ric, label] of [
      ["AAPL.OQ", "Peg to Near Touch"],
      ["MSFT.OQ", "Far Touch"],
      ["NVDA.OQ", "Limit"],
      ["AMZN.OQ", "Algo"],
    ]) {
      const row = page.getByRole("row", { name: ric });
      await expect(
        row.getByRole("cell", { name: label, exact: true }),
      ).toBeVisible();
    }
  });

  test("a dropdown-cell offers every row of the lookup table", async ({
    mount,
    page,
  }) => {
    await mount(example);
    const dropdown = page
      .getByRole("row", { name: "MSFT.OQ" })
      .getByRole("combobox");
    await expect(dropdown).toHaveText("Far Touch");

    await dropdown.focus();
    await dropdown.press("Enter");
    await expect(page.getByRole("option")).toHaveText([
      "Peg to Near Touch",
      "Far Touch",
      "Limit",
      "Algo",
    ]);
  });
});
