# Conventions

How code in the `@vuu-ui` packages is written, and what a pull request must pass. Follow these when you change a Vuu package. Applications built on Vuu can use them too, but don't have to.

All contributors must have a FINOS contributor license agreement (CLA) on file before a pull request can be merged. See [CONTRIBUTING.md](https://github.com/finos/vuu/blob/main/CONTRIBUTING.md).

## Components

**Use a Salt component first.** Before writing a control, check whether [`@salt-ds/core`](https://www.saltdesignsystem.com/) has one: a Salt `Button` rather than a `<button>`, a `Card` rather than a styled `<div>`. Write your own only when Salt has nothing that fits, and style Salt components through their own CSS variables. Where Salt's hover or focus treatment differs from a design, keep Salt's.

**Use the Vuu `Icon`, not Salt's icons.** Icons come from `@vuu-ui/vuu-ui-controls` and the `@vuu-ui/vuu-icons` style sheet, not from `@salt-ds/icons`. See [Icons](https://finos.github.io/vuu/ui-docs/Docs/Theming/Icons.md).

**Name classes after the component.** The root element's class is `vuu` and the component name, held in a `classBase` constant. Parts add `-part`, and states add `-state` to the class they change:

```tsx
const classBase = "vuuColumnSetTabs";

<div className={cx(classBase, className)}>
  <button
    className={cx(`${classBase}-tab`, {
      [`${classBase}-tab-selected`]: selected,
    })}
  />
</div>;
```

**Pass HTML attributes through.** Props extend the attributes of the root element, and the component spreads the ones it doesn't use onto it, so `className`, `style`, `id` and `data-*` work as they would on a plain element.

**Add the style sheet from the component.** A component injects its own CSS with `useComponentCssInjection`, so applications don't import it. See [In a Vuu package](https://finos.github.io/vuu/ui-docs/Docs/Theming/ComponentVariables.md#in-a-vuu-package).

## Styling

Give a component a CSS API: public variables named `--vuu<Component>-<property>`, each with a Salt token as its fallback.

```css
.vuuColumnSetTabs-tab-selected {
  background: var(
    --vuuColumnSetTabs-selected-background,
    var(--salt-container-primary-background)
  );
}
```

- Use a Salt token wherever one exists, for colour, spacing, corners, type and durations, rather than a fixed value.
- The component reads its public variables and never sets them. A state class sets an internal variable, named without the `vuu` prefix, so a value an application sets further out is not overridden.
- List the public variables and their defaults in the component's JSDoc comment, or in a comment at the top of its CSS file.

[Component CSS variables](https://finos.github.io/vuu/ui-docs/Docs/Theming/ComponentVariables.md) explains these rules with a worked example.

## Comments

A comment says what the code does now, and why when that isn't obvious. Don't write about what it used to do, what was slow before or what a change fixed: put that in the commit message and the pull request.

```ts
// Yes: describes the code.
// Rows arrive on the next animation frame, so wait for them.

// No: describes a change.
// Previously this re-rendered every cell, which made it the biggest cost.
```

## Tests

- **Anything that needs a DOM** is tested with Playwright component tests, in a real browser. They are `*.playwright.test.tsx` files in the package's `src/__tests__/__component__` folder. Don't use happy-dom or jsdom: a `Table` measures its size to decide which rows and columns to draw.
- **Logic without a DOM** (functions, models, data sources) is tested with Vitest. Those tests are `*.test.ts` files in the package's `test` folder.
- Use the page objects in `@vuu-ui/vuu-playwright-helpers` rather than CSS selectors where one exists.

The [Testing](https://finos.github.io/vuu/ui-docs/Docs/Testing.md) guide shows both kinds, and how to get fixed test data.

## Before a pull request

Run these from the `vuu-ui` folder. CI runs the same checks.

| Command                                              | Checks                                                                     |
| ---------------------------------------------------- | -------------------------------------------------------------------------- |
| `npm run lint`                                       | Biome's lint rules.                                                        |
| `npm run typecheck`                                  | TypeScript, across all packages.                                           |
| `npm run check:cycles`                               | That no package imports, directly or indirectly, from one that imports it. |
| `npm run test:vite`                                  | The Vitest tests.                                                          |
| `npx playwright test --project=components-chromium`  | The component tests. CI also runs them in Firefox and WebKit.              |

`npm run format` formats code with Biome. Format the files you add; formatting files you didn't otherwise change makes a pull request hard to review.

In a new checkout, run `npm install` and then `npm run build:worker` before the component tests: they need the data source worker built.

## Documentation

Guides are `.mdx` pages in `showcase/src/examples/Docs`, one folder per guide. A number before a file name sets its place in the navigation, and is left out of the page's address. A change to a component's behaviour should change the guide that describes it in the same pull request.

- [Writing examples](https://finos.github.io/vuu/ui-docs/Docs/Reference/WritingExamples.md): adding examples to the showcase.
- [Diagrams](https://finos.github.io/vuu/ui-docs/Docs/Reference/Diagrams.md): Mermaid diagrams in guide pages.
