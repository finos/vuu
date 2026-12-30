# Icons

Icons are chosen by name. `@vuu-ui/vuu-icons` holds the shapes, and `Icon` from `@vuu-ui/vuu-ui-controls` shows one. Import the style sheet once, in your application's entry file:

```tsx
import "@vuu-ui/vuu-icons/index.css";
```

## Using an icon

```tsx
export const UsingIcons = () => (
  <div className="docs-theming-row">
    <Icon name="history" />
    <Icon name="history" size={16} />
    <Icon name="history" size={24} />
    <Icon
      aria-label="Limit breached"
      className="docs-limitBreached"
      name="warn-triangle"
      size={16}
    />
    <IconButton aria-label="Settings" icon="settings" size={16} />
  </div>
);
```

```css
.docs-limitBreached {
  --vuu-icon-color: var(--salt-status-error-foreground-decorative);
}
```

- **Size** is in pixels, and is 12 unless you pass `size`. It doesn't change with density.
- **Colour** is the theme's secondary text colour. Set `--vuu-icon-color` on the icon or anything around it to change it. In a button, the icon has the colour of the button's text.
- **Label**: an icon is hidden from screen readers. If it says something the text beside it doesn't, give it an `aria-label`.

For a button with only an icon, use [`IconButton`](https://finos.github.io/vuu/ui-docs/Docs/Controls/ListsAndLabels.md), which always needs an `aria-label`. In a Salt `Button` with text, put an `Icon` before the text. A [context menu item](https://finos.github.io/vuu/ui-docs/Docs/MenusAndNotifications.md) takes an icon's name as `icon`.

## The icons

```tsx
/** Every icon in vuu-icons, with its name. */
export const IconNames = () => (
  <ul className="docs-iconGallery">
    {iconNames.map((name) => (
      <li className="docs-iconGallery-item" key={name}>
        <Icon name={name} size={16} />
        {name}
      </li>
    ))}
  </ul>
);
```

A name that doesn't exist shows as a solid square. If no icons show at all, the style sheet isn't imported.

## Adding your own

Give your icon a name, and set `--vuu-icon-svg` for it:

```tsx
/** An icon of your own, used by name. */
export const YourOwnIcon = () => (
  <div className="docs-theming-row">
    <Icon name="docs-bell" size={16} />
    <IconButton aria-label="Alerts" icon="docs-bell" size={16} />
  </div>
);
```

```css
[data-icon="docs-bell"] {
  --vuu-icon-svg: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="M8 1a4 4 0 0 0-4 4v3l-1.5 3h11L12 8V5a4 4 0 0 0-4-4zM6 12a2 2 0 0 0 4 0z"/></svg>');
}
```

The name then works anywhere a Vuu component takes one. The shape is used as a mask, so only its outline counts. Colours in the SVG are ignored, and it takes the icon's colour like the others.

- Draw it in a square `viewBox`, as it's shown in a square.
- Start the name with your own prefix, so that it can't clash with one added to Vuu.
- To change one of Vuu's icons everywhere, set `--vuu-icon-svg` for its name, in a style sheet after Vuu's.

## Best practices

- Use Vuu icons throughout, rather than mixing them with Salt's. The two sets have different line weights.
- Don't rely on an icon alone for an action people use rarely. Add text or a tooltip.
