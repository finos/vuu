# Layout basics

`GridLayout`, from `@vuu-ui/grid-layout`, places panels on a CSS grid. If you know CSS grid, you know most of it already. You say which columns and rows there are, and which cells each panel covers.

Drag the lines between the panels, then close one:

```tsx
export const TradingScreen = () => (
  <GridLayout
    className="docs-layout"
    colsAndRows={{ cols: ["2fr", "1fr"], rows: ["48px", "1fr", "1fr"] }}
    id="trading-screen"
  >
    <GridLayoutItem id="toolbar" style={{ gridArea: "1/1/2/3" }}>
      <Panel>Toolbar</Panel>
    </GridLayoutItem>
    <GridLayoutItem
      header
      id="orders"
      resizeable="h"
      style={{ gridArea: "2/1/4/2" }}
      title="Orders"
    >
      <Panel>Orders</Panel>
    </GridLayoutItem>
    <GridLayoutItem
      header
      id="prices"
      minHeight={100}
      resizeable="h"
      style={{ gridArea: "2/2/3/3" }}
      title="Prices"
    >
      <Panel>Prices</Panel>
    </GridLayoutItem>
    <GridLayoutItem
      header
      id="news"
      resizeable="hv"
      style={{ gridArea: "3/2/4/3" }}
      title="News"
    >
      <Panel>News</Panel>
    </GridLayoutItem>
  </GridLayout>
);
```

```css
.docs-layout {
  height: 340px;
}
```

Give the `GridLayout` a height, or its rows have no space to share. Set the `full-page` prop to fill the window.

## Columns and rows

`colsAndRows` lists the sizes. Each one is either:

- a share of the free space, such as `"1fr"` or `"2fr"`
- a fixed size, such as `"48px"`

Other CSS sizes, such as `auto` and `%`, aren't supported.

These are the starting sizes. Once the layout is showing, it belongs to the user: changing the prop later doesn't undo their changes.

## Items

Each `GridLayoutItem` is one panel. Two props are required:

- **id**: a name for the panel. It must be unique on the page, not only in the grid, as it becomes the element's `id`.
- **style.gridArea**: the cells it covers, as `row start / column start / row end / column end`. These are the numbers of the grid lines, starting at 1. `"2/1/4/2"` covers rows 2 and 3 of column 1.

Cover every cell. A cell that no item covers becomes an empty space where a panel can be dropped.

| Prop                    | Effect                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------- |
| `header`                | Adds a header, with the title and a close button. Users drag the panel by its header. |
| `title`                 | The text in the header.                                                               |
| `resizeable`            | `"h"`, `"v"` or `"hv"`: which of its lines can be dragged. See [Resizing](#resizing).  |
| `minWidth`, `minHeight` | The smallest size that resizing allows, in pixels. The default is 80.                 |
| `data-drop-target`      | Lets other panels be [dropped here](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/DragAndDrop.md).                            |
| `maximizable`           | Adds a [maximise button](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/PanelHeaders.md#maximise).                             |

A panel's content fills the space below its header, and scrolls if it's too big. A `Table` with `height="100%"` and `width="100%"` resizes with the panel.

## Resizing

`resizeable` controls the line before a panel, not the one after it:

| Value  | The user can drag                      |
| ------ | -------------------------------------- |
| `"h"`  | The line on the panel's left.          |
| `"v"`  | The line above the panel.              |
| `"hv"` | Both.                                  |

The panel on the other side of the line isn't asked. So to keep the toolbar above at 48px, Orders and Prices, which are just below it, have `"h"` and not `"hv"`. News has `"hv"`, so the line between Prices and News can be dragged.

The line can be used from the keyboard. Press Tab to reach it, then:

| Key                   | Action                              |
| --------------------- | ----------------------------------- |
| Arrow keys            | Move the line by 10 pixels.         |
| Shift and arrow keys  | Move the line by 1 pixel.           |
| Home, End             | Move it as far as it can go.        |

Screen readers announce it with the titles on each side, such as "Resize Orders and Prices". So give panels a `title`, even when they have no header.

Resizing changes only the panels on either side of the line. To share a change of height between all the rows, set `rowResizeDistribution="proportional"` on the `GridLayout`.

## Closing a panel

When a panel is closed, its neighbours grow to fill the space. If there was only one panel, an empty space is left for the next one. Put a message there with the `placeholderContent` prop.

## A layout inside a panel

The content of a panel can be another `GridLayout`, with its own columns and rows. Panels can't be dragged from one to the other.

### Best practices

- Use `fr` for panels that hold data, and `px` for toolbars and other fixed parts.
- Keep frames such as app headers and navigation outside the grid, unless users should be able to move them.
- Set `minWidth` and `minHeight` on panels that are no use when small.

## Next steps

- Let users rearrange the panels with [drag and drop](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/DragAndDrop.md).
- Keep their changes by [saving the layout](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/SavingLayouts.md).
