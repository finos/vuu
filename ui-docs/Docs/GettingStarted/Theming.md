# Theming in five minutes

Vuu components are styled with [Salt](https://www.saltdesignsystem.com/) design
tokens. To give an application the Vuu look, import two style sheets and wrap
the application in Salt's provider with the Vuu theme.

```bash
npm install @salt-ds/core @vuu-ui/vuu-theme @vuu-ui/vuu-icons
```

```tsx
import { SaltProviderNext } from "@salt-ds/core";
import "@vuu-ui/vuu-icons/index.css";
import "@vuu-ui/vuu-theme/index.css";

root.render(
  <SaltProviderNext
    corner="rounded"
    density="high"
    mode="light"
    theme="vuu-theme"
  >
    <App />
  </SaltProviderNext>,
);
```

- `@vuu-ui/vuu-theme/index.css` holds the theme's tokens, the Nunito Sans font,
  and the Vuu styles for Salt components. It doesn't need Salt's own theme CSS.
- `@vuu-ui/vuu-icons/index.css` holds the icons Vuu components use.
- `theme="vuu-theme"` adds the `vuu-theme` class that the theme's tokens are
  scoped to.

Each component brings its own CSS, which it adds to the page when it first
renders, so there is no style sheet to import for each component.

## Density and mode

Vuu applications are dense: `density="high"` is the usual setting. Salt has
four densities, `high`, `medium`, `low` and `touch`, and two modes, `light` and
`dark`. Both are props of the provider, so to let users change them, keep them
in state:

```tsx
const [mode, setMode] = useState<"light" | "dark">("light");

<SaltProviderNext density="high" mode={mode} theme="vuu-theme" ...>
  <App onToggleMode={() => setMode((m) => (m === "light" ? "dark" : "light"))} />
</SaltProviderNext>;
```

Every component follows the provider's density and mode, the `Table`'s row
height included. See [Density, mode and size](https://finos.github.io/vuu/ui-docs/Docs/Theming/DensityModeAndSize.md).

A provider can be nested to change density for part of the page, such as a
sign-in form that is easier to use at a lower density:

```tsx
<SaltProviderNext density="low">
  <SignInForm />
</SaltProviderNext>
```

## Changing a component's look

Vuu components have CSS variables, named `--vuu<Component>-*`, for the parts of
their look you are likely to change. Each falls back to a Salt token, so setting
it overrides that component only, and leaving it alone keeps the theme:

```css
.my-blotter {
  --vuuTable-background: var(--salt-container-secondary-background);
  --vuuTableRow-background-selected: var(--salt-palette-accent-weak);
}
```

The Table's variables are listed in
[Styling](https://finos.github.io/vuu/ui-docs/Docs/Table/Styling.md) and [Anatomy](https://finos.github.io/vuu/ui-docs/Docs/Table/Anatomy.md), and
the most useful of the others in
[Component CSS variables](https://finos.github.io/vuu/ui-docs/Docs/Theming/ComponentVariables.md).

## Trying it in the showcase

The preview bar above every example switches between the Vuu theme, the plain
Salt theme and no theme, and between densities and modes. The Compare tab shows
them side by side, and the Theme page in the top bar browses every token in the
Vuu theme. The [Salt examples](https://finos.github.io/vuu/ui-docs/Salt.md) show Salt components in the
Vuu theme.

To use your own brand's colours, style your own components to match, or add
icons, see the [Theming and styling](https://finos.github.io/vuu/ui-docs/Docs/Theming.md) guide.
