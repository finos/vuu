# Containers

These arrange other components, and deal with having too little space. For simple rows, columns and grids, use Salt's `FlexLayout`, `StackLayout` and `GridLayout`.

## SplitPane

Two panes, with a splitter the user can drag:

```tsx
export const ResizablePanes = () => {
  const [sizes, setSizes] = useState<SplitPaneSizes>();
  return (
    <>
      <style>{`
        .ResizablePanes {
          height: 160px;
          width: 100%;
        }
        .ResizablePanes-filters {
          flex-basis: 180px;
          max-width: 360px;
          min-width: 120px;
        }
        .ResizablePanes-orders {
          flex: 1;
        }
      `}</style>
      <SplitPane className="ResizablePanes" onSplitterMoved={setSizes}>
        <div className="docs-pane ResizablePanes-filters">Filters</div>
        <div className="docs-pane ResizablePanes-orders">Orders</div>
      </SplitPane>
      <Text aria-live="polite">
        {sizes ? sizes.map(Math.round).join(" and ") : "Drag the splitter"}
      </Text>
    </>
  );
};
```

The panes are its children, usually two `div`s. More than two is an error. With only one there's no splitter, so you can leave a pane out when it's hidden.

- **Starting size**: give a pane a `flex-basis`, or `flex: 1` to take the space that's left.
- **Limits**: give a pane a `min-width` and `max-width` in pixels, and the splitter stops there.
- **Saving the sizes**: `onSplitterMoved` gives both sizes in pixels when the user lets go.

A Salt `SidePanel` can be a pane. Leave it in place and open and close it with its `SidePanelProvider`: it animates as usual, and the splitter is there only while it's open. Each time it opens it has its original width. To keep the width the user chose, save the size from `onSplitterMoved` and use it as the panel's CSS `width`. The `TableInSidePanel` example, under Table and Layout, does this.

The splitter takes the keyboard focus. Arrow keys move it by 1 pixel, or 10 with Shift. Home and End move it as far as it goes.

`SplitPane` is for a fixed pair of panes in one component. When users arrange the screen themselves, by moving, closing and adding panels, use a [layout](https://finos.github.io/vuu/ui-docs/Layout.md) instead.

## Toolbar

A row of buttons. Drag the corner of the box to make it narrower:

```tsx
const ToolbarButton = ({
  label,
  ...props
}: ButtonProps & { label: string }) => <Button {...props}>{label}</Button>;

const actions = ["New", "Amend", "Cancel", "Allocate", "Export"];

export const OrdersToolbar = () => {
  const [message, setMessage] = useState("Pick an action");
  return (
    <>
      <div className="docs-resizable">
        <Toolbar aria-label="Orders" role="toolbar">
          {actions.map((action) => (
            <ToolbarButton
              key={action}
              label={action}
              onClick={() => setMessage(`Picked ${action}`)}
            />
          ))}
        </Toolbar>
      </div>
      <Text aria-live="polite">{message}</Text>
    </>
  );
};
```

Buttons that don't fit go into a menu at the end. Picking one there **brings it into view**, in place of another. It doesn't press it: the user then clicks the button itself. So put the most important actions first.

The menu shows each item's `label` prop. A Salt `Button` has no such prop, which is why the example wraps it. Without a label, the menu says "Item 4".

With the keyboard, Tab moves to the toolbar, and Left and Right Arrow move along it.

| Prop                                                          | Effect                                                                     |
| ------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `alignItems`                                                  | `"start"`, the default, `"center"` or `"end"`.                             |
| `showSeparators`                                              | Draws a line between items.                                                |
| `selectionStrategy`                                           | Lets items stay selected, like tabs. The default is `"none"`.              |
| `activeItemIndex`, `defaultActiveItemIndex`, `onActiveChange` | The selected items, when there's a `selectionStrategy`.                    |

## OverflowContainer

`Toolbar` uses `OverflowContainer` to handle the items that don't fit. Use it directly for things that aren't buttons:

```tsx
const CurrencyTag = ({ label }: { label: string }) => (
  <Tag bordered>{label}</Tag>
);

const currencies = ["EUR", "GBP", "USD", "CAD", "JPY", "CHF", "AUD", "SEK"];

export const TagsThatOverflow = () => (
  <div className="docs-resizable" style={{ width: 260 }}>
    <OverflowContainer>
      {currencies.map((currency) => (
        <CurrencyTag key={currency} label={currency} />
      ))}
    </OverflowContainer>
  </div>
);
```

Items are hidden from the end first. To keep one in view, set `data-overflow-priority="1"` on it. Higher numbers stay longer, and the default is 0:

```tsx
<OverflowContainer>
  <CurrencyTag label="EUR" />
  <CurrencyTag label="GBP" />
  <CurrencyTag data-overflow-priority="1" label="SEK" />
</OverflowContainer>
```

As in a toolbar, the menu takes its text from the `label` prop of each item.

## Measuring the space

Some content, such as a chart or a drawing, needs its size in pixels. `MeasuredContainer` measures itself and calls `onResize`, at first and whenever the size changes. Drag the corner:

```tsx
export const MeasureTheSpace = () => {
  const [size, setSize] = useState<MeasuredSize>();
  return (
    <div className="docs-measured">
      <MeasuredContainer height="100%" onResize={setSize} width="100%">
        <svg
          aria-label="A line from corner to corner"
          height={size?.height}
          role="img"
          width={size?.width}
        >
          <line
            stroke="currentColor"
            x1={0}
            x2={size?.width}
            y1={size?.height}
            y2={0}
          />
          <text fill="currentColor" x={12} y={24}>
            {size?.width} by {size?.height}
          </text>
        </svg>
      </MeasuredContainer>
    </div>
  );
};
```

| Prop              | Effect                                                                                                         |
| ----------------- | -------------------------------------------------------------------------------------------------------------- |
| `height`, `width` | A number of pixels, or a size such as `"100%"`. By default it fills the height and width of its parent.        |
| `onResize`        | Called with the `height` and `width` in pixels.                                                                |
| `resizeStrategy`  | `"responsive"`, the default, reports every change. `"defer"` waits until the size stops changing.              |

The content isn't rendered until the container has been measured. If the parent has no height, neither does the container, so give the parent one.

You don't need this for a `Table`, which [measures its own space](https://finos.github.io/vuu/ui-docs/Docs/Table/Layout.md).

### Best practices

- Try CSS first. Flexbox, grid and container queries cover most layouts without measuring anything.
- Use `resizeStrategy="defer"` when drawing the content is slow.
- Give a toolbar a `role` and an `aria-label`, as the example does.
- Save the sizes from `onSplitterMoved`, so that the panes are as the user left them.

## Next steps

- [Add lists, labels and small controls](https://finos.github.io/vuu/ui-docs/Docs/Controls/ListsAndLabels.md).
- See more in the [Controls examples](https://finos.github.io/vuu/ui-docs/Controls.md).
