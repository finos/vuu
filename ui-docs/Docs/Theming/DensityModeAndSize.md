# Density, mode and size

Density and mode are props of `SaltProviderNext`. Change one and everything inside the provider changes with it:

```tsx
const densities: Density[] = ["high", "medium", "low", "touch"];
const modes: Mode[] = ["light", "dark"];

/**
 * Choose the density and mode of everything below the buttons.
 * @tags data-consumer
 */
export const DensityAndMode = () => {
  const [density, setDensity] = useState<Density>("high");
  const [mode, setMode] = useState<Mode>("light");
  const dataSource = useInstruments();

  return (
    <>
      <div className="docs-theming-row">
        <ToggleButtonGroup
          aria-label="Density"
          onChange={(e: SyntheticEvent<HTMLButtonElement>) =>
            setDensity(e.currentTarget.value as Density)
          }
          value={density}
        >
          {densities.map((name) => (
            <ToggleButton key={name} value={name}>
              {name}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        <ToggleButtonGroup
          aria-label="Mode"
          onChange={(e: SyntheticEvent<HTMLButtonElement>) =>
            setMode(e.currentTarget.value as Mode)
          }
          value={mode}
        >
          {modes.map((name) => (
            <ToggleButton key={name} value={name}>
              {name}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </div>
      <SaltProviderNext density={density} mode={mode}>
        <div className="docs-theming-panel">
          <div className="docs-theming-row">
            <Button appearance="solid" sentiment="accented">
              New order
            </Button>
            <Button>Cancel</Button>
          </div>
          <Table
            autoSelectFirstRow
            config={config}
            dataSource={dataSource}
            height={200}
          />
        </div>
      </SaltProviderNext>
    </>
  );
};
```

To let users choose, keep the value in state, as here, and save it with their other settings. `useTheme` and `useDensity` from `@salt-ds/core` tell a component which are in use.

## Density

Density sets how much space everything takes:

| Density    | Controls and table rows | Unit of space | Text |
| ---------- | ------ | ------ | ------ |
| `"high"`   | `20px` | `4px`  | `11px` |
| `"medium"` | `28px` | `8px`  | `12px` |
| `"low"`    | `36px` | `12px` | `14px` |
| `"touch"`  | `44px` | `16px` | `16px` |

Vuu screens are made for `"high"`, which fits the most rows. It's not the default: without the prop you get `"medium"`.

To make your own components follow density, use tokens rather than pixels: `--salt-size-base` for the height of a control, `--salt-spacing-100` and the others for space, and `--salt-text-fontSize` for text.

- The Table's row height follows density unless you set `rowHeight`, or `colHeaderRowHeight` for the header. A fixed height stays the same at every density.
- Column widths are in pixels and don't change. Check that your columns are wide enough at the densities you offer.
- A few sizes are fixed, such as the height of a `Toolbar` and the width of a `ContextPanel`. They have [variables](https://finos.github.io/vuu/ui-docs/Docs/Theming/ComponentVariables.md#variables-you-can-set).

To use another density for part of a page, such as a form that is easier to fill in with more space, put a second provider around it with only `density`. It takes the rest from the one outside.

## Light and dark

`mode` is `"light"` or `"dark"`, and light is the default. To start with what the user has chosen for their computer:

```tsx
const [mode, setMode] = useState<Mode>(() =>
  window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
);
```

A component that uses [tokens for its colours](https://finos.github.io/vuu/ui-docs/Docs/Theming/SaltAndTheVuuTheme.md#using-tokens-in-your-css) works in both. Where you need a rule for one mode, the provider's element has a `data-mode` attribute:

```css
[data-mode="dark"] .my-logo {
  filter: invert(1);
}
```

Charts need help when the user switches mode. See [Switching between light and dark](https://finos.github.io/vuu/ui-docs/Docs/Charts/Theming.md#switching-between-light-and-dark).

## Filling the space

A table, chart or layout fills the space you give it, and adapts when that changes. Drag the corner of this panel:

```tsx
/**
 * A table that fills the space it is given. Drag the corner to resize it.
 * @tags data-consumer
 */
export const FillingTheSpace = () => {
  const dataSource = useInstruments();
  return (
    <div className="docs-resizable">
      <Text className="docs-resizable-heading" styleAs="h4">
        Instruments
      </Text>
      <div className="docs-resizable-body">
        <Table
          config={config}
          dataSource={dataSource}
          height="100%"
          width="100%"
        />
      </div>
    </div>
  );
};
```

```css
.docs-resizable {
  border: 1px solid var(--salt-container-borderColor);
  display: flex;
  flex-direction: column;
  height: 220px;
  max-width: 100%;
  overflow: hidden;
  resize: both;
  width: 420px;
}

.docs-resizable-heading {
  flex: none;
  padding: var(--salt-spacing-100);
}

.docs-resizable-body {
  flex: 1;
  min-height: 0;
}
```

Something outside has to have a height, for `height="100%"` to be a part of. If none has, the table's own height is zero and it doesn't show. Check that first if a table is missing.

In a flex or grid container, two settings do the rest, as on `.docs-resizable-body`:

- `flex: 1` takes the space the other items leave.
- `min-height: 0` lets it be smaller than its content. Without it, the table can push its container taller instead of scrolling. In a row, it's `min-width: 0`.

A [grid layout](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces.md) does this for you, for each panel. To size your own component to its space, or hide items that don't fit, see [Containers](https://finos.github.io/vuu/ui-docs/Docs/Controls/Containers.md).

Sizes are in pixels, so they don't change with the browser's font size setting. They do change with page zoom, and users who need larger text can have a lower density.
