# vuu-theme-model

Build-time parser that produces a navigable JSON model of a
[Salt](https://saltdesignsystem.com) theme. The model drives the showcase
**Theme Browser** and is designed to be reused by a future theme editor and
VS Code extension (it is plain data and records the source location of every
declaration).

## Usage

```sh
# from vuu-ui
npm run build:theme-model

# or directly, for any Salt theme
node tools/vuu-theme-model/src/cli.ts \
  --entry path/to/css/theme-next.css \
  [--fallback path/to/css/theme.css] \
  [--name my-theme] [--out my-theme.json] [--module my-theme.js] \
  [--summary my-theme.summary.js] [--search my-theme.search.js] \
  [--pretty] [--verbose]
```

- `--out` writes the model as JSON.
- `--module` writes an ES module exporting `model` (the JSON model) and
  `stylesheet` (the whole theme flattened into one stylesheet, with `@import`
  inlined and `@font-face` removed, ready for `CSSStyleSheet.replaceSync`).
- `--summary` writes a tiny ES module exporting `summary` (name, token counts
  by tier, axes).
- `--search` writes an ES module exporting `tokens`, a compact list of the
  theme's tokens (name, tier, category, group, alias) with values resolved
  statically for light and dark mode (`resolveTokenValue`). Used by the
  showcase command palette.
- With neither `--out` nor `--module`, the JSON model is written to stdout.

`npm run build:theme-model` writes `vuu-theme.js` and `salt-theme.js` modules to
`tools/vuu-showcase/src/theme-browser/generated/` (gitignored). It runs
automatically before `npm run showcase`, `showcase:build` and `showcase:prod`.

### Theme Browser

The showcase's built-in Theme Browser (the **Theme** entry in the showcase
navigation, route `/Theme`) loads these modules. The subject theme's
stylesheet is applied only inside a shadow-root sandbox, so the browser's own
UI is never styled by the theme being explored. Fonts declared by the theme are
not loaded by the sandbox; typography previews use them only if the host page
has already loaded them.

The entry may be either a tree of files linked by `@import` (e.g.
`@vuu-ui/vuu-theme`) or a bundled file containing `/* css/... */` source marker
comments (e.g. `@salt-ds/theme`).

## A theme with no palette

```sh
node tools/vuu-theme-model/src/remove-palette-cli.ts \
  --entry node_modules/@salt-ds/theme/css/theme-next.css \
  --theme-class my-theme --out path/to/my-theme
```

writes a copy of a Salt theme that has foundations and characteristics only,
as a starting point for a theme of your own. Every token keeps its value, so
it looks the same as Salt until you edit it.

- A characteristic refers directly to a foundation. Where it differs by mode,
  it is `light-dark(<light>, <dark>)`, which follows `color-scheme`. Vite
  rewrites `light-dark()` for browsers that lack it.
- `foundations/accent.css` has one accent ramp, `--salt-color-accent-*`.
  Replace it to brand the theme. An accent the theme doesn't know gets blue.
- `foundations/corner.css` keeps the four `--salt-palette-corner*` tokens that
  Salt components use by name.
- Rules apply under `<SaltProviderNext theme="my-theme">`, so the theme can be
  loaded beside another.

The theme also needs base styles: text, `color-scheme` and focus outline. See
`global.css` in the Explorer's theme, `tools/explorer/src/theme`. The folder
given by `--out` must be empty, so edits are never overwritten.

## What is modelled

Only the **shared foundations** (`css/foundations`) and the **next** theme
(`css/next/{foundations,palette,characteristics}`) are modelled. Legacy and
deprecated files are ignored.

Some next tokens reference tokens that are declared only in the legacy theme
(Salt's `theme-next.css` is designed to be loaded alongside `theme.css`).
Supplying `--fallback` resolves these. Only the tokens that are needed,
transitively, are pulled in, with `layer: "legacy"`.

| Concept     | Derived from                                                                                          |
| ----------- | ----------------------------------------------------------------------------------------------------- |
| tier        | folder: `foundations` / `palette` / `characteristics`                                                 |
| group       | source file name, e.g. `actionable`                                                                   |
| axes        | selector conditions: `data-*` attributes (`mode`, `accent`, `corner`...) and `.*-density-*` classes   |
| scope       | a selector, canonicalised to base classes + axis conditions                                           |
| value       | raw source text, structural kind, `var()` references and source location (one value per scope)        |
| references  | `references` (what a token uses) and `referencedBy` (what uses a token)                               |
| category    | literal value kind, then name convention, then inherited through aliases (e.g. `color`, `shadow`)     |
| diagnostics | unresolved references, overrides within a scope, tokens declared in multiple files, complex selectors |

See [`src/theme-model-types.ts`](src/theme-model-types.ts) for the schema.

## Tests

```sh
cd tools/vuu-theme-model && npx vitest run
```
