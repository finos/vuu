# vuu-data

This package allows a web application to consume data from a [VUU](https://https://vuu.finos.org/docs/introduction/intro/) server instance.

## RPC calls

There are two flavours of RPC call, 'direct' RPC calls and 'menu' RPC calls.

This package supports both, direct RPC calls are made via the ConnectionManager - the useRpcService hook can be used from a React component. Menu RPC calls always pertain to a specific viewport and are made via the DataSource.

Currently there are two direct Rpc requests, both provided by the TYPEAHEAD module , the two methods are:

- getUniqueFieldValues
- getUniqueFieldValuesStartingWith

There are two menu Rpc requests, provided by the CORE module. The rpcNames are

- ADD_ROWS_TO_ORDERS
- SET_SPEED_MED | SET_SPEED_SLOW | SET_SPEED_FAST

## Inspecting WebSocket messages

An inspector, such as the Vuu Explorer's message log, can see the messages on the Vuu WebSocket. `src/inspector-hook.ts` is where it attaches, and `src/inspector` holds the script that runs in the worker to copy the messages to it. The script captures nothing until an inspector connects.

Development builds include the script. The choice is made with `process.env.NODE_ENV`, so a bundler leaves it out of a production build. A production build can include it by importing `@vuu-ui/vuu-data-remote/inspector` before the app opens its Vuu connection. In this repository that name resolves to `inspector.ts` at the package root; the published package maps it to `src/inspector.js`, as `publishExports` in `package.json` says. Keep it out of builds that real users run: while an inspector is connected, any script in the page can read the messages.
