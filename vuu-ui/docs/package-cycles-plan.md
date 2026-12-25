# vuu-ui package dependency cycles — status and elimination plan

Status as of `main` @ `386889465` plus B6/B7 (December 2026).

`vuu-layout` and `vuu-shell` have been removed, and `vuu-data-react` is due to be. The
plan assumes it goes, and lists where the code that survives them can go without creating
new cycles.

## Progress

| Step | Status |
|---|---|
| Phase 0: cycle checker in CI | **Done.** `npm run check:cycles` |
| B4 `table → table-extras` | **Done.** `TableProvider`, `ColumnMenu`, `useColumnActions` and `ColumnModel` moved into `vuu-table`; `vuu-table-extras` re-exports them. |
| B6, B7 `layout → data-react`, `layout → datatable` | **Done.** `vuu-datatable` and `vuu-data-react` no longer import `vuu-layout`, so these edges close no cycle. `LinkedTableView` deleted; `usePersistFilterState` and `useVisualLinks` moved into `feature-filter-table`, their only user. |
| B2 `ui-controls → layout` | **Done.** `vuu-layout` and `vuu-shell` removed. `vuu-ui-controls` re-exports `core`'s `ContextPanelProvider`. |
| B5 `table → data-react` | **Done.** The edit validation checker and built-in rules moved into `vuu-data-editing`. |
| B3 `ui-controls → table` | **Done.** `applyHighlighting` moved into `vuu-utils`; `TablePicker` and `TableSearch` moved into `vuu-table-extras`. |
| `utils ⇄ filter-parser` | **Done.** `filter-evaluation-utils` moved into `vuu-utils`. `vuu-filter-parser` no longer imports `vuu-utils`. No runtime edges remain in the allow-list. |
| Empty `vuu-data-react` | **Done.** The package only re-exports the four things client apps use. Delete it once they import from the new packages. |
| Saved state on `main` | **Done.** `usePersistedState` and the persistence service are in `@vuu-ui/core`. They replace `View`'s `ViewContext` `load`/`save`, a prerequisite for removing `vuu-layout`. |
| T1–T6 type-only edges, deep imports | **Done.** The declarations moved into the types packages. The checker now fails on type-only cycles and on any deep import. |
| T7, the types packages | Accepted. The three declaration-only packages refer to each other. |
| `package.json` hygiene | **Done.** `check:cycles` enforces it. |

## How this is measured

`scripts/check-package-cycles.ts` scans every `.ts/.tsx/.js/.jsx` file under
`vuu-ui/packages/*` for imports of `@vuu-ui/*` (static, dynamic, re-exports, and deep
`@vuu-ui/x/src/...` paths). Each file also goes through Babel's TypeScript transform, which
drops imports that are only used as types (the repo has no `verbatimModuleSyntax`, so the
real build drops them too). That separates **runtime** edges (code that loads at run time)
from **type-only** edges. Strongly connected components (Tarjan) are computed on the graph.

| View | Cycles today |
|---|---|
| All imports, source only | 1 SCC, the 3 types packages (T7, accepted) |
| **Runtime only, source only** | **None** |

The runtime/source view is what matters most: these cycles affect bundling, module
initialisation order, and build order.

## The runtime cycles, all broken

### SCC A: `vuu-utils` ⇄ `vuu-filter-parser` (broken)

| Edge | Where | What |
|---|---|---|
| utils → filter-parser | `vuu-utils/src/datasource/BaseDataSource.ts`, `datasource-filter-utils.ts` | `parseFilter` |
| filter-parser → utils | `vuu-filter-parser/src/filter-evaluation-utils.ts` | filter type guards, scaled-decimal helpers, `ColumnMap` |

`datasource-filter-utils.ts` has a TODO to remove `parseFilter` as part of the move to a
Filter-only API. The only consumers of `BaseDataSource` / `combineFilters` /
`getDataSourceFilterColumnNames` are `vuu-data-local` and `vuu-data-remote`.

Removing `vuu-data-react` and `vuu-layout` does not affect this cycle.

### SCC B: 8 UI packages (broken)

`data-editing, data-react, datatable, filters, layout, notifications, table, ui-controls`

Most edges in this component pointed "downward" and were fine. The cycle came from these
upward edges, all done and kept for reference:

| # | Upward edge | What is imported | After the removals |
|---|---|---|---|
| B2 | ui-controls → layout | `layoutFromJson`, `useLayoutOperation`, `isUnconfiguredProperty` in `ContextPanelProvider.tsx` | **Gone**: `ContextPanelProvider` is in `core`, the one here only adds the vuu-layout fallback |
| B3 | ui-controls → table | `Table`, `useControlledTableNavigation`, `isNavigationKey`, `isRowSelectionKey`, `applyHighlighting` in `TablePicker`, `useTablePicker`, `TableSearch`, `SearchCell`, `ItemPicker` | **Done** |
| B4 | table → table-extras | `TableProvider`, `ColumnMenu`, `ColumnModel` (+ change-handler types), `useColumnActions` in `Table.tsx`, `HeaderCell.tsx`, `PinnedRows.tsx`, `useTableConfig.ts`, `useTable.ts` | **Done** |
| B5 | table → data-react | `buildValidationChecker`, `getEditValidationRules` in `bulk-edit/*`, `useTableModel.ts` | **Done** |
| B6 | layout → data-react | `useSessionDataSource` in `useViewActionDispatcher.ts` | **Done**: still imported, but no longer closes a cycle |
| B7 | layout → datatable | `TreeTable` in the devtools `layout-tree-viewer.jsx` | **Done**: still imported, but no longer closes a cycle |

B3 alone doesn't break SCC B while `vuu-layout` and `vuu-data-react` exist: those two
packages close it on their own. Fixing B3 early still shrinks the allow-list.

### What each step leaves

Simulated on today's runtime graph:

| Change | Runtime cycles left |
|---|---|
| Remove `vuu-layout` | A, plus `ui-controls`, `data-editing`, `data-react`, `notifications`, `table` |
| Remove `vuu-layout` and `vuu-data-react` | A, plus `ui-controls`, `data-editing`, `table` |
| … plus B3 | A only |
| … plus the SCC A fix | none |

After the removals and B3 the UI packages point one way: `ui-controls → data-editing →
table → table-extras`.

## Type-only cycles, all but T7 broken

These didn't affect runtime but they tied the type-def build and editor tooling into one
knot, and deep `src/` imports bypass package entry points. This is what they were:

| # | Edge | Where | What |
|---|---|---|---|
| T1 | utils → table | `vuu-utils/src/column-utils.ts` | `TableModel` (used only as a type) |
| T2 | utils → filters (deep import) | `vuu-utils/src/filters/filter-utils.ts` | `SerializableFilter` from `vuu-filters/src/filter-container/...` |
| T3 | utils → data-local (deep import) | `vuu-utils/src/tree-utils.ts` | `IconProvider` from `vuu-data-local/src/tree-data-source/...` |
| T4 | data-types → utils | `vuu-data-types/index.d.ts` | `DataSourceConfigChanges`, `IEventEmitter`, `Range` |
| T5 | data-types → data-remote | `vuu-data-types/index.d.ts` | `PostMessageToClientCallback` |
| T6 | table-types → utils | `vuu-table-types/index.d.ts` | `DateTimePattern` |
| T7 | data-types ⇄ table-types ⇄ filter-types | the three `index.d.ts` files | mutual type references |

## Where the code that survives the removals should go

No package or app in the repo imports `vuu-data-react`. Its code moved as follows:

| What | Now in | Still exported by `vuu-data-react` |
|---|---|---|
| `useSessionDataSource`, `useVuuTables` | `core` | Yes, deprecated |
| `VuuDataSourceProvider`, `useAutoLoginToVuuServer` (internal) | `vuu-data-remote`. `core` can't have it: `core → data-remote → utils → core` | Yes, deprecated |
| `useLostConnection` | `vuu-notifications`, taking `ConnectionManager` as an argument, like `useServerNotifications` | Yes, deprecated, with no argument |
| `useVuuMenuActions`, `SessionEditingForm` | `vuu-table-extras`, because they need `vuu-table` | No |
| `useLookupValues` | `vuu-table-extras`, internal to its cell renderers | No |
| `EditForm`, `useEditForm`, `UnsavedChangesReport` | Deleted. `vuu-data-editing` has the current `EditForm` | No |

`grid-layout` imports only from `vuu-utils` and `vuu-ui-controls` and is not on any cycle,
so it fits as the layout replacement.

## Target layering (bottom → top)

```
0  protocol-types · data-types · table-types · filter-types · data-schema-types
1  core · vuu-filter-parser
2  vuu-utils
3  vuu-icons · vuu-codemirror · vuu-context-menu
4  vuu-data-local · vuu-data-remote
5  vuu-ui-controls
6  vuu-data-editing · vuu-notifications · grid-layout
7  vuu-table
8  vuu-table-extras · vuu-filters
9  vuu-datatable
```

A package may import only from lower layers (or the same layer, as long as it doesn't
create a cycle).

## Plan

### Phase 0: guardrail — done

`npm run check:cycles` runs `scripts/check-package-cycles.ts` in the `lint-and-typecheck`
job of `.github/workflows/test-ui.yml`.

- It builds the graph as described above.
- It fails on any cycle in package source, type-only imports included, that the allow-list in
  `scripts/package-cycles-allowlist.json` doesn't cover, and on any deep `@vuu-ui/*/src/`
  import. A subpath the target declares in its `exports` map is public API, not a deep
  import.
- The allow-list holds only the edges between the three types packages (T7). An allow-listed
  edge must be type-only, and one the graph no longer needs is reported as stale.
- `--report` additionally prints the cycles counting test imports.
- It fails when a package's declared `@vuu-ui/*` dependencies don't match its imports (see
  Phase 5).

### Phase 1: remove `vuu-layout` and `vuu-data-react`

Use the destinations in the table above. Separately
from the removal itself, this step:

- does B5 (validation code into `vuu-data-editing`) (done)
- makes B2 disappear, with the `ui-controls` wrapper of `core`'s `ContextPanelProvider`
- moves the remaining `useViewContext` callers (sample apps) to
  `usePersistedState` as they are rewritten or deleted, so `View` and `ViewContext` go with
  `vuu-layout`. No package outside `vuu-layout`, `vuu-shell` and `vuu-ui-controls` (B2)
  imports `vuu-layout`.
- removes `vuu-shell`, which only the sample apps import. The showcase uses neither
  `vuu-layout` nor `vuu-shell`.

### Phase 2: break the remaining UI cycle (B3, B4)

| Fix | Change | Compatibility |
|---|---|---|
| B4 (done) | Moved `TableProvider`, `ColumnMenu` + `column-menu-utils`, `useColumnActions` and `ColumnModel` into `vuu-table`. `TableDisplayAttributeChangeHandler` moved to `vuu-table-types`. | `vuu-table-extras` re-exports them |
| B3 (part, done) | Move `applyHighlighting` from `vuu-table` into `vuu-utils`. `ItemPicker` and `SearchCell` no longer need `vuu-table`. | `vuu-table` re-exports it |
| B3 (rest, done) | Move `TablePicker`/`useTablePicker` (instrument-picker) and `TableSearch`/`SearchCell` out of `vuu-ui-controls` into `vuu-table-extras`. Move `isNavigationKey`, `isRowSelectionKey` to `vuu-utils` if anything below table needs them. | Breaking: `ui-controls` can't re-export them. Update showcase and sample-apps, and add a CHANGELOG note. |

If Phase 1 is a breaking release,
ship B3 in the same release.

### Phase 3: `vuu-utils` ⇄ `vuu-filter-parser` (done)

Done by moving `filter-evaluation-utils` (`filterPredicate`, `getFilterPredicate`) into
`vuu-utils`. It was the only file in `vuu-filter-parser` that used `vuu-utils`, so the parser
is now a leaf package and `vuu-utils` depends on it.

The TODO in `datasource-filter-utils.ts` to store `Filter` objects rather than strings is
independent of this.

### Phase 4: type-only edges (done)

- **T1:** `checkConfirmationPending` takes the `columns` it reads, so `vuu-utils` doesn't
  need `TableModel`.
- **T2:** `isSerializableFilter` uses `SerializableSingleValueFilterClause`, from
  `vuu-filter-types`.
- **T3:** `vuu-utils` declares the `TreeIconProvider` interface it uses. `vuu-data-local`'s
  `IconProvider` implements it.
- **T4, T5:** `DataSourceConfigChanges`, `EmittedEvents`, `IEventEmitter`, `Range` (the
  interface) and `PostMessageToClientCallback` are declared in `vuu-data-types`.
- **T6:** `DatePattern`, `TimePattern` and `DateTimePattern` are declared in
  `vuu-table-types`.
- **T7:** left alone. The three ambient `.d.ts` packages can stay mutually referential.

`vuu-utils` and `vuu-data-remote` re-export the types they used to declare.

### Phase 5: `package.json` hygiene (done)

Each package's `@vuu-ui/*` dependencies match its imports, and `check:cycles` enforces it:

| Import | Must be declared in |
|---|---|
| Run time | `dependencies` or `peerDependencies` |
| Type-only | Any section |
| Test-only | `devDependencies`, or not at all |
| None | Not declared |

Test-only imports don't have to be declared, because doing so would put cycles back between
the manifests.

The check covers `packages/` only, not the sample apps or tools.

## Suggested PR sequence

1. ~~Phase 0 checker + allow-list~~ (done)
2. ~~B4 (column menu/provider into `vuu-table`)~~ (done)
3. ~~Saved state (`usePersistedState`) in `@vuu-ui/core`~~ (done)
4. ~~`vuu-datatable` and `vuu-data-react` off `vuu-layout`: delete `LinkedTableView`, move
   `usePersistFilterState` and `useVisualLinks` into `feature-filter-table` (B6, B7)~~ (done)
5. ~~Remove `vuu-layout` and `vuu-shell`, including B2; sample apps rewritten on `grid-layout`
   with `usePersistedState`~~ (done)
6. Remove `vuu-data-react`. Its code has moved; delete the package when client apps no longer import it
7. ~~B3 (`applyHighlighting`, table-based pickers)~~ (done). Ship with a breaking release.
8. ~~Phase 3 (filter-parser)~~ (done)
9. ~~Phase 4, and the checker covers type-only imports~~ (done)
10. ~~Phase 5~~ (done)
