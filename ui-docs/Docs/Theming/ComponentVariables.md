# Component CSS variables

Vuu components have CSS variables for the parts of their look you are likely to change. Set one and only that component changes. Leave it alone and the component follows the theme.

## Changing one component

The variables are named after the component: `--vuuTable-background`, `--vuuToast-padding`. Set them in CSS on any element, and they apply to the components inside it:

```tsx
const Executions = ({ className }: { className?: string }) => {
  const dataSource = useInstruments();
  return (
    <section className={cx("docs-theming-panel", className)}>
      <Table
        autoSelectFirstRow
        config={config}
        dataSource={dataSource}
        height={160}
      />
    </section>
  );
};

/**
 * Variables set on one section of the page, and the same section without them.
 * @tags data-consumer
 */
export const OneSection = () => (
  <div className="docs-theming-columns">
    <Executions />
    <Executions className="docs-executions" />
  </div>
);
```

```css
.docs-executions {
  --vuuTable-background: var(--salt-container-secondary-background);
  --vuuTableHeaderCell-background: var(--salt-container-tertiary-background);
  --vuuTableRow-background-selected: var(--salt-status-info-background);
}
```

Where you set a variable decides what it changes:

| Set it on                                 | To change                                                             |
| ----------------------------------------- | --------------------------------------------------------------------- |
| Your [theme class](https://finos.github.io/vuu/ui-docs/Docs/Theming/SaltAndTheVuuTheme.md#using-your-own-colours), or `body` | The component everywhere      |
| An element of yours                       | The ones inside it                                                    |
| A class passed as the component's `className` | That one                                                          |

Menus, dialogs and toasts are drawn outside the element that opens them. A variable set on a panel doesn't reach them, so set theirs on the theme class.

Give variables Salt tokens as values, as here, rather than fixed colours. Then your change works in dark mode too.

## Variables you can set

The [Table](https://finos.github.io/vuu/ui-docs/Docs/Table/Styling.md#css-custom-properties) and [charts](https://finos.github.io/vuu/ui-docs/Docs/Charts/Theming.md#changing-the-colours) list theirs on their own pages. These are the most useful of the others:

| Component             | Variable                                                              | Default                                   |
| --------------------- | --------------------------------------------------------------------- | ----------------------------------------- |
| `FilterBar`           | `--vuuFilterBar-accent`                                               | A blue, different in each mode            |
|                       | `--vuuFilterBar-selectedBackground`, `--vuuFilterBar-selectedForeground` | The same                               |
|                       | `--vuuFilterBar-tint`                                                 | The same, mostly transparent              |
|                       | `--vuuFilterBar-height`                                               | The height of a control, plus spacing     |
| Filter pills          | `--vuuFilterPill-maxWidth`, `--vuuFilterPill-borderRadius`            | `200px`, `3px`                            |
| Flashing cells        | `--vuuBackgroundCell-hotUp-background`, `--vuuBackgroundCell-hotDown-background` | The sentiment colours, 30% opaque |
| Toasts                | `--vuuToast-minWidth`, `--vuuToast-maxWidth`                          | `300px`, `600px`                          |
|                       | `--vuuToast-padding`                                                  | `--salt-spacing-300`                      |
| `Prompt`              | `--vuuPrompt-minWidth`, `--vuuPrompt-minHeight`                       | `380px`, `257px`                          |
| Panel headers         | `--vuuGridLayoutItemHeader-background`, `--vuuGridLayoutItemHeader-background-active` | `--salt-container-secondary-background` |
| `ContextPanel`        | `--vuuContextPanel-width`, `--vuuContextPanel-padding`                | `300px`, `24px`                           |
| `Toolbar`             | `--vuuToolbar-height`                                                 | `36px`                                    |
| `PriceTicker`         | `--vuuPriceTicker-fontSize`, `--vuuPriceTicker-fontWeight`            | `--salt-text-fontSize`, `700`             |
| Workspace tab bar     | `--vuuWorkspaceHost-tabBar-background`                                | `--salt-container-primary-background`     |

For anything else, look at the component's `.css` file, or inspect it in the browser. A variable you can set is one that's read with a fallback, as in `var(--vuuToast-minWidth, 300px)`.

Variables without `vuu` and a component in the name, such as `--table-background` or `--filterbar-item-height`, are how the component works inside. They change without notice, so don't set them.

### Exceptions

- **`Chart` and `SplitPane`** give their variables values on their own element, so a value set further out has no effect. Pass a `className` and set them there.
- **Table text sizes** start with a capital letter: `--VuuTableRow-fontSize` and `--VuuTableHeader-fontSize`.

## When there is no variable

Use a class, scoped to your own:

```css
.my-blotter .vuuTableRow-highlighted {
  font-weight: var(--salt-text-fontWeight-strong);
}
```

Components add their CSS to the start of the page's `<head>` when they first render. Yours comes later, so where two selectors are equally specific, yours wins. You don't need `!important`.

The Vuu theme's rules for Salt components are the exception. They start with `.salt-theme.vuu-theme`, so a single class doesn't beat them. For Salt components, use their own variables, such as `--saltButton-height`.

Class names can change between versions, where variables are kept.

## Variables for your own components

If others will use a component you write, give it variables the same way. This tile has a colour that depends on its state:

```tsx
interface StatTileProps extends HTMLAttributes<HTMLDivElement> {
  label: string;
  trend?: "up" | "down";
  value: string;
}

const StatTile = ({
  className,
  label,
  trend,
  value,
  ...htmlAttributes
}: StatTileProps) => (
  <div
    {...htmlAttributes}
    className={cx(
      "docs-statTile",
      { "docs-statTile-up": trend === "up" },
      { "docs-statTile-down": trend === "down" },
      className,
    )}
  >
    <Text styleAs="label">{label}</Text>
    <Text styleAs="h3">{value}</Text>
  </div>
);

const StatTiles = () => (
  <>
    <StatTile label="Open orders" value="128" />
    <StatTile label="Gains" trend="up" value="+42,100" />
    <StatTile label="Losses" trend="down" value="-18,350" />
  </>
);

/** A component with CSS variables of its own, as it comes and customised. */
export const OwnVariables = () => (
  <>
    <div className="docs-theming-row">
      <StatTiles />
    </div>
    <div className="docs-theming-row docs-riskPage">
      <StatTiles />
    </div>
  </>
);
```

```css
.docs-statTile {
  --statTile-accent: var(
    --docsStatTile-accent,
    var(--salt-container-borderColor)
  );

  background: var(
    --docsStatTile-background,
    var(--salt-container-primary-background)
  );
  border-left: 4px solid var(--statTile-accent);
  color: var(--salt-content-primary-foreground);
  display: grid;
  min-width: 130px;
  padding: var(--docsStatTile-padding, var(--salt-spacing-200));
}

.docs-statTile-up {
  --statTile-accent: var(
    --docsStatTile-up-accent,
    var(--salt-sentiment-positive-foreground-informative)
  );
}

.docs-statTile-down {
  --statTile-accent: var(
    --docsStatTile-down-accent,
    var(--salt-sentiment-negative-foreground-informative)
  );
}

.docs-riskPage {
  --docsStatTile-background: var(--salt-container-secondary-background);
  --docsStatTile-down-accent: var(--salt-status-warning-foreground-decorative);
}
```

- **Every public variable has a fallback**, and the fallback is a Salt token. The component looks right with none of them set.
- **The component only reads its public variables.** It never sets them. If `.docs-statTile-up` set `--docsStatTile-accent`, it would override the value a page had set further out.
- **State changes an internal variable.** Here `--statTile-accent` is what the border uses, and each state gives it a different public variable to read.

Name them `--<prefix><Component>-<property>`, with the state before or after the property, and write the property as CSS in JavaScript does: `borderRadius`, `fontSize`. Use a prefix of your own, not `vuu`.

### In a Vuu package

Components in the `@vuu-ui` packages follow the same rules, with the `vuu` prefix. They also add their own style sheet to the page, so that applications don't have to import it:

```tsx
import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import statTileCss from "./StatTile.css";

const targetWindow = useWindow();
useComponentCssInjection({
  testId: "vuu-stat-tile",
  css: statTileCss,
  window: targetWindow,
});
```

List the public variables and their defaults in a comment at the top of the CSS file.

## Best practices

- Change the theme if you want something different everywhere, and a variable if you want one thing different.
- Don't set a variable to the value it already has. It stops following the theme.
