# Visual links

A visual link connects two viewports so that selecting rows in one filters the
other. Select an instrument in one table, and a second table shows only the
orders for that instrument. The server does the filtering, so the link works on
tables of any size.

## How the server declares links

Links are declared on the server, between tables, in each table's definition. A
link names a column of the child table, the parent table, and the parent's
column to match it against:

```scala
// orders can link to prices, matching ric to ric
links = VisualLinks(Link("ric", "prices", "ric"))
```

A link between tables becomes a link between viewports when the same user has a
viewport on each. Then the child viewport can link to the parent viewport.

## What a link does

While the link is active, the child viewport shows only the rows whose link
column matches the link column of a row selected in the parent. Select two
instruments, and the child shows the orders for both. When nothing is selected
in the parent, the child shows all its rows.

## Links in the UI

When a data source subscribes, the server tells it which viewports it can link
to, and keeps it up to date as viewports come and go. The data source keeps
them in `dataSource.links`. Each has a `label`, the parent data source's
`title`, for showing to the user.

To create a link, set `visualLink` on the child data source to one of its
`links`. To remove it, set it to `undefined`:

```tsx
const [link] = ordersDataSource.links ?? [];
ordersDataSource.visualLink = link; // link to the parent

ordersDataSource.visualLink = undefined; // remove the link
```

The data source emits `visual-link-created` and `visual-link-removed` events
when a link changes, and keeps the link in its `config`, so a saved config
restores it.

The context menu from `useVuuMenuActions` offers a "Link to …" item for each
of a table's available links, when it has no link yet. See
[RPC, menus and actions](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/RPCAndMenus.md).

There are no visual links on [session tables](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/SessionTables.md).

## Local data

`ArrayDataSource` doesn't support visual links. The test modules in
`@vuu-ui/vuu-data-test` simulate them, so the TEST module's `LinkParent` and
`LinkChild` tables can be linked in the showcase. See the visual linking
examples under Table in the examples.
