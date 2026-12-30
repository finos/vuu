# Test data

A test needs data it can rely on. `@vuu-ui/vuu-data-test` has modules ready to use, and lets you write your own. [Developing without a server](https://finos.github.io/vuu/ui-docs/Docs/DataSources/LocalDevelopment.md) describes both. This chapter is about using them in tests.

## What is fixed in the test modules

The `SIMUL`, `BASKET` and `TEST` modules are created in the browser when the page loads. Some of their values are random, and are different in every test run:

| In `SIMUL`    | The same every time                              | Different every time                      |
| ------------- | ------------------------------------------------ | ----------------------------------------- |
| `instruments` | `ric`, `bbg`, `description`, `exchange`, the 10,000 rows and their order | `currency`, `isin`, `lotSize`, timestamps |
| `orders`      | `orderId`, the 100 rows and their order          | Everything else                           |
| `prices`      | `ric` and the order of the rows                  | Every price and size                      |

So check exact values only in the fixed columns. For the others, check what must be true of any value, as the test in [Component tests](https://finos.github.io/vuu/ui-docs/Docs/Testing/ComponentTests.md) does: after choosing GBP, every currency shown is GBP.

## Use your own rows

When a test needs exact values, write a small module with exactly the rows it needs. This one has three positions and a service that closes one, unless it's locked. Select `SHEL.L` and close it to see the error:

```tsx
class DeskModule extends VuuModule<DeskTableName> {
  protected schemas = deskSchemas;
  protected tables = {
    positions: tableContainer.createTable(
      deskSchemas.positions,
      [
        ["BARC.L", 2500, "Open"],
        ["SHEL.L", 400, "Locked"],
        ["VOD.L", 1000, "Open"],
      ],
      buildDataColumnMapFromSchema(deskSchemas.positions),
    ),
  };
  protected menus = undefined;
  protected menuServices = undefined;
  protected visualLinks = undefined;

  #closePosition: ServiceHandler = async ({ params }) => {
    const { positions } = this.tables;
    const { ric } = params as { ric: string };
    const row = positions.findByKey(ric);
    if (row[positions.map.status] === "Locked") {
      return { type: "ERROR_RESULT", errorMessage: `${ric} is locked` };
    }
    positions.update(ric, "quantity", 0);
    positions.update(ric, "status", "Closed");
    return { type: "SUCCESS_RESULT", data: undefined };
  };

  protected services: Record<DeskTableName, RpcService[]> = {
    positions: [{ rpcName: "closePosition", service: this.#closePosition }],
  };
}

export const deskModule = new DeskModule("DESK");
```

```tsx
const closePosition = async () => {
  const result = await dataSource.rpcRequest?.({
    params: { ric },
    rpcName: "closePosition",
    type: "RPC_REQUEST",
  });
  setError(isRpcSuccess(result) ? undefined : result?.errorMessage);
};
```

Tests can now name the row and say exactly what it should show:

```tsx
test("closes an open position", async ({ mount, page }) => {
  await mount("Docs/Testing/04-TestData/Positions");
  const table = new PwTable(page);

  await (await table.cell("ric", 2)).click();
  await page.getByRole("button", { name: "Close position" }).click();

  await expect(await table.cell("status", 2)).toHaveText("Closed");
});
```

If the component only shows data, and never calls a service, an `ArrayDataSource` is less to write. See [Local data](https://finos.github.io/vuu/ui-docs/Docs/DataSources/LocalData.md).

## Test what happens when a call fails

It's hard to make a real server fail on request. A module makes it easy: put a row in the data that a service always rejects, like `SHEL.L` above. Return an `ERROR_RESULT` with the message the server would send:

```tsx
test("says why a position can't be closed", async ({ mount, page }) => {
  await mount("Docs/Testing/04-TestData/Positions");
  const table = new PwTable(page);

  await (await table.cell("ric", 3)).click();
  await page.getByRole("button", { name: "Close position" }).click();

  await expect(page.getByRole("alert")).toContainText("SHEL.L is locked");
  await expect(await table.cell("status", 3)).toHaveText("Locked");
});
```

To reject edits and new rows, see [Simulating server rejection](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/Testing.md#simulating-server-rejection).

## Start each test with fresh data

A module keeps its rows for as long as the page is open, and every component on the page shares them.

- **In Playwright**, each test has its own page, so each starts with the original rows.
- **In Vitest**, a module is shared by all the tests in a file. Create the data source or table inside each test, as [Unit tests](https://finos.github.io/vuu/ui-docs/Docs/Testing/UnitTests.md#test-with-a-data-source) does, so that one test can't change another's data.

## Test as a different user

When a module shows each user only some rows, as in
[Restrict rows by user](https://finos.github.io/vuu/ui-docs/Docs/DataSources/LocalDevelopment.md#restrict-rows-by-user),
call `setCurrentUser` before the component creates its data source, and
`setCurrentUser()` after the test to restore the default user. In Playwright,
call it in the test page, before it renders.

## Test data that ticks

Don't wait for a value to change by itself, because you can't know when it will. Give the module a method or a service that makes the change, such as `tick()` in [Write your own module](https://finos.github.io/vuu/ui-docs/Docs/DataSources/LocalDevelopment.md#write-your-own-module), and have the test page call it when a button is clicked. The test then clicks the button and checks the new value.

## What still needs a server

The local modules have no network, sign-in or delays. Test signing in, reconnecting, and your server's own rules against a Vuu server.
