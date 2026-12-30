# Running the showcase

The showcase is where you are reading this. It holds the Vuu UI guides, and a
runnable example of every component, each with its source. Run it from a clone
of the Vuu repository to try the components, and to develop new ones.

## Running it

From the `vuu-ui` folder of the repository:

```bash
npm install
```

```bash
npm run build:worker
```

```bash
npm run showcase
```

`build:worker` builds the connection worker, which the examples need to reach a
Vuu server. Run it again only when the worker code changes. `npm run showcase`
starts a development server and prints its URL. Changes to examples, guides and
component source show straight away.

## Finding your way

The top bar has three sections:

- **Docs**: the guides, such as this one, and the [Table](https://finos.github.io/vuu/ui-docs/Docs/Table.md),
  [Filtering](https://finos.github.io/vuu/ui-docs/Docs/Filtering.md) and [Data editing](https://finos.github.io/vuu/ui-docs/Docs/DataEditing.md)
  guides.
- **Examples**: every example, in areas such as Table, Filtering, Data sources,
  Layout, Controls and Charts. Each area has a landing page that says what its
  examples show.
- **Theme**: every token in the Vuu theme, and the components that use it.

The navigation tree follows the folders of `showcase/src/examples`. Type `/` to
filter it, or press `Ctrl+K` (`⌘K` on a Mac) to search every example and guide.

## Looking at an example

Each example has these tabs:

- **Preview**: the example running.
- **Compare**: the example in several themes, densities or modes side by side.
- **Source**: the example's code.
- **Docs**: the guide page the example belongs to, for examples that are part of
  a guide.

The preview bar above the example changes the theme (Vuu, Salt or none), the
mode, the density and the width of the preview. These settings are in the URL,
so a link to an example keeps them.

## Local data or a Vuu server

Examples that show data run on local test data by default: the SIMUL, BASKET and
TEST modules, served from the browser, with no server needed. For these
examples, the **Data** control in the preview bar switches to a Vuu server at
`wss://localhost:8090/websocket`, the address of the example server in the
repository. It shows whether that server can be reached.

To run the example server, see the repository's
[README](https://github.com/finos/vuu#readme).

## Adding examples

An example is an exported component in a `*.examples.tsx` file under
`showcase/src/examples`. A guide page is an `.mdx` file. See
[Writing examples](https://finos.github.io/vuu/ui-docs/Docs/Reference/WritingExamples.md). Vuu's component tests run on the
examples too, see
[Component tests](https://finos.github.io/vuu/ui-docs/Docs/Testing/ComponentTests.md#in-the-vuu-repository).
