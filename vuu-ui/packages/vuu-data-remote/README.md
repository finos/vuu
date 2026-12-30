# @vuu-ui/vuu-data-remote

<!-- vuu-docs:start -->
<!-- Written by npm run showcase:readmes, from the Package map and API index pages of the Vuu UI docs. Edit those pages, not this section. -->

`ConnectionManager`, the connection to a Vuu server, and `VuuDataSource`.

```bash
npm install @vuu-ui/vuu-data-remote
```

**Main exports:** `ConnectionManager`, `VuuDataSource`, `VuuDataSourceProvider`

**Documented in:** [Connecting to a Vuu server](https://github.com/finos/vuu/blob/main/vuu-ui/showcase/src/examples/Docs/00-GettingStarted/04-ConnectingToAServer.mdx), [Remote data](https://github.com/finos/vuu/blob/main/vuu-ui/showcase/src/examples/Docs/02-DataSources/02-RemoteData.mdx)

Vuu UI components are built on [Salt](https://www.saltdesignsystem.com/). The [Vuu UI guides](https://github.com/finos/vuu/blob/main/vuu-ui/showcase/src/examples/Docs/00-GettingStarted/Index.mdx) cover every package. The guides are also published as markdown for AI assistants, indexed by [llms.txt](https://finos.github.io/vuu/ui-docs/llms.txt), see [AI assistants](https://github.com/finos/vuu/blob/main/vuu-ui/showcase/src/examples/Docs/00-GettingStarted/07-AIAssistants.mdx).
<!-- vuu-docs:end -->

## Inspecting WebSocket messages

An inspector, such as the Vuu Explorer's message log, can see the messages on the Vuu WebSocket. `src/inspector-hook.ts` is where it attaches, and `src/inspector` holds the script that runs in the worker to copy the messages to it. The script captures nothing until an inspector connects.

Development builds include the script. The choice is made with `process.env.NODE_ENV`, so a bundler leaves it out of a production build. A production build can include it by importing `@vuu-ui/vuu-data-remote/inspector` before the app opens its Vuu connection. In this repository that name resolves to `inspector.ts` at the package root; the published package maps it to `src/inspector.js`, as `publishExports` in `package.json` says. Keep it out of builds that real users run: while an inspector is connected, any script in the page can read the messages.
