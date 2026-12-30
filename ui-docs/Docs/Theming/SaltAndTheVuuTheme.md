# Salt tokens and the Vuu theme

Every colour, size and font in a Vuu screen comes from a token: a CSS variable whose name says what it's for, such as `--salt-content-primary-foreground` for text. The names are defined by [Salt](https://www.saltdesignsystem.com/). The values come from the Vuu theme.

This is what lets Salt and Vuu components match, and change together when the theme, mode or density does. Use the same tokens in your own CSS and your components change with them.

## Using tokens in your CSS

This card is plain HTML and CSS. Switch to dark mode or another density in the preview bar of its own page, and it follows:

```tsx
export const StyledWithTokens = () => (
  <div className="docs-positionCard">
    <Text styleAs="h4">BP.L</Text>
    <span className="docs-positionCard-account">Account 1042</span>
    <span className="docs-positionCard-change">+1.8% today</span>
  </div>
);
```

```css
.docs-positionCard {
  background: var(--salt-container-primary-background);
  border: 1px solid var(--salt-container-borderColor);
  border-radius: var(--salt-palette-corner);
  color: var(--salt-content-primary-foreground);
  display: grid;
  gap: var(--salt-spacing-100);
  max-width: 260px;
  padding: var(--salt-spacing-200);
}

.docs-positionCard-account {
  color: var(--salt-content-secondary-foreground);
  font-size: var(--salt-text-label-fontSize);
}

.docs-positionCard-change {
  border-top: 1px solid var(--salt-separable-tertiary-borderColor);
  color: var(--salt-sentiment-positive-foreground-informative);
  padding-top: var(--salt-spacing-100);
}
```

Choose a token by what the thing is, not by its colour:

| For                        | Token                                                                                     |
| -------------------------- | ----------------------------------------------------------------------------------------- |
| A background               | `--salt-container-primary-background`, then `secondary` and `tertiary` for areas that should stand apart |
| Text                       | `--salt-content-primary-foreground`, or `secondary` for text that matters less            |
| A border around something  | `--salt-container-borderColor`                                                            |
| A line between things      | `--salt-separable-primary-borderColor`, then `secondary` and `tertiary`, each fainter     |
| Selected, or hovered       | `--salt-selectable-background-selected`, `--salt-selectable-background-hover`             |
| Up and down, buy and sell  | `--salt-sentiment-positive-foreground-informative`, `--salt-sentiment-negative-foreground-informative` |
| An error, warning, success or info | `--salt-status-error-foreground-informative`, `--salt-status-error-background`, and the same for the others |
| Space                      | `--salt-spacing-100`, `--salt-spacing-200` and so on                                      |
| The height of a control    | `--salt-size-base`                                                                        |
| Text size                  | `--salt-text-fontSize`, `--salt-text-label-fontSize`, `--salt-text-h3-fontSize`           |
| Rounded corners            | `--salt-palette-corner`, square if the provider's `corner` is `"sharp"`                   |

To find others, use the Theme page in the top bar. It shows every token with its value and the components that use it.

## How a token gets its value

Tokens are built in three layers, each using the one before. This is the background of a selected table row in light mode:

| Layer          | Says                       | Here                                                                  |
| -------------- | -------------------------- | --------------------------------------------------------------------- |
| Foundation     | Which colours exist        | `--salt-color-blue-200`                                               |
| Palette        | What the theme uses each for | `--salt-palette-accent-weaker`, which is `--salt-color-blue-200`    |
| Characteristic | Where it's used on screen  | `--salt-selectable-background-selected`, which is `--salt-palette-accent-weaker` |

Use characteristics in your components, with spacing, size and the corner tokens as the exceptions in the table above. Foundation colours are the same in light and dark mode, so a component that uses one directly looks wrong in the other.

Change the palette when you want a different theme.

## Using your own colours

To use your own colours everywhere, add a class of your own to the provider's `theme`, after `vuu-theme`, and set colours for it in each mode:

```tsx
const Trading = () => {
  const [live, setLive] = useState(true);
  const dataSource = useInstruments();
  return (
    <div className="docs-theming-panel">
      <div className="docs-theming-row">
        <Button appearance="solid" sentiment="accented">
          New order
        </Button>
        <Switch
          checked={live}
          label="Live"
          onChange={(e) => setLive(e.target.checked)}
        />
      </div>
      <Table
        autoSelectFirstRow
        config={config}
        dataSource={dataSource}
        height={160}
      />
    </div>
  );
};

/**
 * The same screen in the Vuu theme, and in a brand's own accent colours.
 * @tags data-consumer
 */
export const BrandColours = () => (
  <div className="docs-theming-columns">
    <Trading />
    <SaltProviderNext theme="vuu-theme docs-brand">
      <Trading />
    </SaltProviderNext>
  </div>
);
```

```css
.salt-theme.salt-theme-next.vuu-theme.docs-brand[data-mode="light"] {
  --vuu-color-purple: #0b6e6e;
  --vuu-color-coral: #7cc4c4;
  --salt-palette-accent-weaker: #b5dede;
  --salt-palette-accent-weakest: #e0f2f2;
}

.salt-theme.salt-theme-next.vuu-theme.docs-brand[data-mode="dark"] {
  --vuu-color-purple: #1f7f7f;
  --vuu-color-coral: #7cc4c4;
  --salt-palette-accent-weaker: #1d5454;
  --salt-palette-accent-weakest: #173c3c;
}
```

These four are enough for most brands:

| Variable                        | Used for                                                                  |
| ------------------------------- | ------------------------------------------------------------------------- |
| `--vuu-color-purple`            | The theme's main colour: accented buttons, checkboxes, switches, borders of selected items |
| `--vuu-color-coral`             | Buttons and switches under the mouse                                      |
| `--salt-palette-accent-weaker`  | The background of selected rows and items                                 |
| `--salt-palette-accent-weakest` | The background of rows and items under the mouse                          |

The first two are the Vuu theme's own names. You give them another colour, so the names stop describing it. Setting `--salt-palette-accent` instead changes buttons, but leaves switches and checkboxes purple, because they use `--vuu-color-purple` directly.

Write the selector as it is here, with all the classes and the mode. The theme's own rules are that specific, and a shorter one loses to them.

The filter bar doesn't use the accent colour. Set `--vuuFilterBar-accent` and the other variables in the [next chapter](https://finos.github.io/vuu/ui-docs/Docs/Theming/ComponentVariables.md#variables-you-can-set) to match it to your brand.

### Put the class on the provider

Setting a palette colour on an ordinary element does nothing to most of what's inside it:

```css
/* Selected rows stay blue */
.my-panel {
  --salt-palette-accent-weaker: #b5dede;
}
```

A variable that refers to another gets its value where it is declared, and the theme declares its characteristics on the provider's element. By the time `.my-panel` changes the palette, `--salt-selectable-background-selected` has already been worked out.

For one part of a page, put a second `SaltProviderNext` around it, as the example does. It declares them all again, with your class, and takes its mode and density from the provider outside it. Menus and dialogs opened from inside it get your colours too, although they appear elsewhere in the document.

## Best practices

- Never use a fixed colour in a component. If no token fits, add a variable with one value for each mode to your theme class.
- Check both modes when you change a colour, and check that text can be read on it.
- Leave the provider's `accent` prop out. It chooses between Salt's blue and teal, and the Vuu theme ignores it.
