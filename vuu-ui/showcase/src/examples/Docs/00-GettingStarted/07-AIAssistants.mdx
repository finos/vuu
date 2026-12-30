# AI assistants

AI coding assistants, such as Claude Code, Cursor or Copilot, can build Vuu
applications. They do it best when they can read these guides, the Salt
documentation and your project's conventions. This page shows how to give them
all three.

## Salt: the Salt MCP server

Vuu components are built on Salt, and an application uses both. Salt publishes
an MCP server, `@salt-ds/mcp`, that answers an assistant's questions about Salt
components, examples, tokens and patterns. Add it to your assistant's MCP
configuration, for example `.mcp.json` at the root of your project for Claude
Code:

```json
{
  "mcpServers": {
    "Salt": {
      "command": "npx",
      "args": ["@salt-ds/mcp@latest"]
    }
  }
}
```

These guides cover Vuu, and how it combines with Salt. They don't repeat the
Salt documentation.

## Vuu: the guides as markdown

These guides are published as plain markdown, for assistants and other tools
that read documents as text, at
[finos.github.io/vuu/ui-docs](https://finos.github.io/vuu/ui-docs/llms.txt):

| File                                                                    | What it holds                                                                                     |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| [`llms.txt`](https://finos.github.io/vuu/ui-docs/llms.txt)              | An index of the guides, with a one-line summary of each, in the [llms.txt](https://llmstxt.org) format. |
| [`llms-full.txt`](https://finos.github.io/vuu/ui-docs/llms-full.txt)    | Every guide in one file.                                                                          |
| `<page>.md`                                                             | One guide, at its Showcase route with `.md` added, e.g `/Docs/Table/GettingStarted.md`.           |

In the markdown, the code shown with each example is kept, and links between
guides point at their markdown versions. They are published from the `main`
branch, each time the guides change.

Point your assistant at `llms.txt`, or copy `llms-full.txt` into your project
for an assistant that works offline.

The Showcase production build (`npm run showcase:prod`) serves the same files
at its own root. To write them without building the Showcase, run this from
the `vuu-ui` folder. It writes them to `showcase/.showcase/llms`:

```bash
npm run showcase:llms
```

## Your project: an instructions file

Most assistants read an instructions file at the root of the project:
`CLAUDE.md` for Claude Code, `AGENTS.md` for many others. Put the conventions
of a Vuu application there, so the assistant follows them without being told
each time. A starting point:

```md
# Building with Vuu UI and Salt

- UI components: use Salt (`@salt-ds/core`) first, a Vuu control
  (`@vuu-ui/vuu-ui-controls`) when Salt has nothing that does the job, and
  plain HTML last. Look Salt components up with the Salt MCP server.
- Icons: use `Icon` from `@vuu-ui/vuu-ui-controls`, not the Salt icons.
- Theme: import `@vuu-ui/vuu-theme/index.css` and `@vuu-ui/vuu-icons/index.css`
  once, and wrap the app in `<SaltProviderNext theme="vuu-theme" density="high">`.
- Tables: a `Table` needs a `config` (its columns) and a `dataSource`.
  Memoize both. Give every column a `serverDataType`, and a local data
  source a `keyColumn` with unique values.
- Data: components get their data source class from the data context, so
  the same component works with a Vuu server (`VuuDataSource`) or local data.
- Styling: set the `--vuu<Component>-*` CSS variables a component documents,
  and use Salt tokens for colours and spacing. Don't hard-code colours.
- Workspaces: import from `@vuu-ui/core/workspace`, not `@vuu-ui/workspace`,
  which is being retired. `@vuu-ui/vuu-data-react` no longer exists: import
  `VuuDataSourceProvider`, `useSessionDataSource` and `useVuuTables` from
  `@vuu-ui/core`, and `useLostConnection` from `@vuu-ui/vuu-notifications`.
- Vuu guides, as markdown: https://finos.github.io/vuu/ui-docs/llms.txt
```

## In node_modules

Each `@vuu-ui` package has a README with what the package is for, its main
exports and the guides that document them. Assistants often read the READMEs
of a project's dependencies. The TypeScript types published with each package
are its complete API.
