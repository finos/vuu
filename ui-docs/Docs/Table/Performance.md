# Performance

The Table is built for large, fast-changing data, and needs no tuning for most screens. If a table feels slow, this page helps you find out why. Work from the top: the first few causes are the most common.

## Measure first

- **Use a production build.** React is many times slower in development, so a table that stutters there may be fine in production.
- **Test on hardware like your users'.** In Chrome's Performance panel, set CPU throttling to 4x slowdown to stand in for an older desktop.
- **Record while the problem happens**, such as while scrolling or while prices tick. Long blocks of scripting point to renderers and re-rendering. Long blocks of rendering and painting point to animations, or too many cells.

## Keep props stable

Create `config` and `dataSource` once, at module level or with `useMemo`:

- A new `dataSource` starts a new subscription, and the Table loads again.
- A new `config` makes the Table work out all its columns again.

This is the most common cause of a slow table. It happens when a parent component renders often and creates either of them inline.

## Show fewer cells

Every visible cell costs something on each update and each scroll. The number of cells is the rows on screen, plus the buffer, times the columns on screen.

- Keep `renderBufferSize` small. 10 to 20 is plenty for most remote tables.
- Don't make a table taller than the window. All its rows are rendered, seen or not.
- Pin few columns. Pinned columns are always rendered, and others only when they are in view.

See [Loading data](https://finos.github.io/vuu/ui-docs/Docs/Table/LoadingData.md#how-the-range-works) for how the Table chooses what to render.

## Subscribe to fewer columns

With `VuuDataSource`, list only the columns you need in `columns`. The server then sends less, and the browser has fewer updates to handle. When users need a wide choice, start with a few and add a [column picker](https://finos.github.io/vuu/ui-docs/Docs/Table/ColumnSettings.md#column-picker).

## Write light renderers

A column without a custom renderer is the cheapest. Where you need one:

- Wrap it in `memo`, with the right [comparison function](https://finos.github.io/vuu/ui-docs/Docs/Table/CellRenderers.md#keeping-renderers-fast).
- Avoid effects, state and large components, such as a dropdown in every row. Show text, and the control only when the user edits.
- Use column formatting for numbers and dates, not a renderer.

## Flash fewer cells

The browser does work for every running animation, on every frame. With the background flash of `vuu.price-move-background`, which fades over ten seconds, all the cells of a busy table can be animating at once.

- Flash only the columns where a change matters, such as the last price.
- Use the `"arrow"` style, which has no background to fade, for the rest.

## Put large data on the server

`ArrayDataSource` sorts, filters and groups on the browser's main thread, so the page stops responding while it works. Up to tens of thousands of rows this isn't noticeable. Beyond that, put the data in a Vuu table and use `VuuDataSource`. The server does the work, and the browser holds only the rows in view.

## Release what isn't visible

A table in a hidden tab can still receive updates. When a Table unmounts, it suspends its data source, and a `VuuDataSource` stops its updates soon after. So unmount hidden tables where you can, rather than hiding them with CSS. See [Remote data](https://finos.github.io/vuu/ui-docs/Docs/DataSources/RemoteData.md) for `suspend` and `disable`.

## Benchmarks

The Vuu repository has benchmarks for loading, scrolling and ticking, which compare two builds of the Table. If you are changing the Table itself, read [benchmarks/README.md](https://github.com/finos/vuu/blob/main/vuu-ui/benchmarks/README.md).

## Next steps

- See how the Table behaves with a million rows in the [Table examples](https://finos.github.io/vuu/ui-docs/Table.md), under **Data**.
- Go over the [best practices for renderers](https://finos.github.io/vuu/ui-docs/Docs/Table/Formatting.md#custom-cell-renderers).
