# vuu-ui package dependency cycles — status and elimination plan

Status as of `main` @ `386889465` plus B6/B7 (December 2026).

`vuu-popups` has been removed. `vuu-data-react` and `vuu-layout` are due to be removed. The
plan assumes they go, and lists where the code that survives them can go without creating
new cycles.

## Progress

| Step | Status |
|---|---|
| Phase 0: cycle checker in CI | **Done.** `npm run check:cycles` |
| B1 `popups → ui-controls` | **Done.** `vuu-popups` removed (#2777, #2781). `PopupMenu` lives in `vuu-ui-controls`, built on Salt `Menu` and `vuu-context-menu`. |
| B4 `table → table-extras` | **Done.** `TableProvider`, `ColumnMenu`, `useColumnActions` and `ColumnModel` moved into `vuu-table`; `vuu-table-extras` re-exports them. |
| B6, B7 `layout → data-react`, `layout → datatable` | **Done.** `vuu-datatable` and `vuu-data-react` no longer import `vuu-layout`, so these edges close no cycle. `LinkedTableView` deleted; `usePersistFilterState` and `useVisualLinks` moved into `feature-filter-table`, their only user. |
| B2, B3, B5, `utils → filter-parser` | Open. 4 runtime edges in the allow-list. |
| Saved state on `main` | **Done.** `usePersistedState` and the persistence service are in `@vuu-ui/core`. They replace `View`'s `ViewContext` `load`/`save`, a prerequisite for removing `vuu-layout`. |
| T1–T7 type-only edges | Open. 2 deep imports in the allow-list. |
| `package.json` hygiene | Open |

## How this is measured

`scripts/check-package-cycles.ts` scans every `.ts/.tsx/.js/.jsx` file under
`vuu-ui/packages/*` for imports of `@vuu-ui/*` (static, dynamic, re-exports, and deep
`@vuu-ui/x/src/...` paths). Each file also goes through Babel's TypeScript transform, which
drops imports that are only used as types (the repo has no `verbatimModuleSyntax`, so the
real build drops them too). That separates **runtime** edges (code that loads at run time)
from **type-only** edges. Strongly connected components (Tarjan) are computed on the graph.

| View | Cycles today |
|---|---|
| All imports, source only | 1 SCC, 17 packages |
| **Runtime only, source only** | **2 SCCs** (below) |

The runtime/source view is what matters most: these cycles affect bundling, module
initialisation order, and build order. The type-only edges glue everything else into one
big component, so they need fixing too, but they're cheaper to fix.

## The runtime cycles today

### SCC A: `vuu-utils` ⇄ `vuu-filter-parser`

| Edge | Where | What |
|---|---|---|
| utils → filter-parser | `vuu-utils/src/datasource/BaseDataSource.ts`, `datasource-filter-utils.ts` | `parseFilter` |
| filter-parser → utils | `vuu-filter-parser/src/filter-evaluation-utils.ts` | filter type guards, scaled-decimal helpers, `ColumnMap` |

`datasource-filter-utils.ts` has a TODO to remove `parseFilter` as part of the move to a
Filter-only API. The only consumers of `BaseDataSource` / `combineFilters` /
`getDataSourceFilterColumnNames` are `vuu-data-local` and `vuu-data-remote`.

Removing `vuu-data-react` and `vuu-layout` does not affect this cycle.

### SCC B: 8 UI packages

`data-editing, data-react, datatable, filters, layout, notifications, table, ui-controls`

Most edges in this component point "downward" and are fine. The cycle comes from three
upward edges (B4, B6 and B7 are done and kept in the table for reference):

| # | Upward edge | What is imported | After the removals |
|---|---|---|---|
| B2 | ui-controls → layout | `layoutFromJson`, `useLayoutOperation`, `isUnconfiguredProperty` in `ContextPanelProvider.tsx` | **Gone**, unless `ContextPanelProvider` survives (see below) |
| B3 | ui-controls → table | `Table`, `useControlledTableNavigation`, `isNavigationKey`, `isRowSelectionKey`, `applyHighlighting` in `TablePicker`, `useTablePicker`, `TableSearch`, `SearchCell`, `ItemPicker` | **Still needed** |
| B4 | table → table-extras | `TableProvider`, `ColumnMenu`, `ColumnModel` (+ change-handler types), `useColumnActions` in `Table.tsx`, `HeaderCell.tsx`, `PinnedRows.tsx`, `useTableConfig.ts`, `useTable.ts` | **Done** |
| B5 | table → data-react | `buildValidationChecker`, `getEditValidationRules` in `bulk-edit/*`, `useTableModel.ts` | Done as part of removing `vuu-data-react` |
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

## Type-only cycles

These don't affect runtime but they tie the type-def build and editor tooling into one
knot, and deep `src/` imports bypass package entry points.

| # | Edge | Where | What |
|---|---|---|---|
| T1 | utils → table | `vuu-utils/src/column-utils.ts` | `TableModel` (used only as a type) |
| T2 | utils → filters (deep import) | `vuu-utils/src/filters/filter-utils.ts` | `SerializableFilter` from `vuu-filters/src/filter-container/...` |
| T3 | utils → data-local (deep import) | `vuu-utils/src/tree-utils.ts` | `IconProvider` from `vuu-data-local/src/tree-data-source/...` |
| T4 | data-types → utils | `vuu-data-types/index.d.ts` | `DataSourceConfigChanges`, `IEventEmitter`, `Range` |
| T5 | data-types → data-remote | `vuu-data-types/index.d.ts` | `PostMessageToClientCallback` |
| T6 | table-types → utils | `vuu-table-types/index.d.ts` | `DateTimePattern` |
| T7 | data-types ⇄ table-types ⇄ filter-types | the three `index.d.ts` files | mutual type references |

`@vuu-ui/core` sits inside the type-only knot only because `core → data-types` is followed by
T4. It has no runtime imports from other `@vuu-ui` packages.

## Where the code that survives the removals should go

These are the runtime uses of the two remaining packages by other packages. Each destination
is chosen so that it can't create a new cycle.

| From | Used by | What | Destination |
|---|---|---|---|
| `vuu-data-react` | `table` | `buildValidationChecker`, `getEditValidationRules` and the edit-rule modules | `vuu-data-editing` (B5) |
| | `table-extras` | `OK`, `useLookupValues`, `useTypeaheadSuggestions`, `getTypeaheadParams` | `vuu-data-editing` or `vuu-utils`. Anything at or below `table-extras` is fine. |
| | `shell` | `useVuuTables`, `useLostConnection` | `vuu-shell`, or anything below it |
| | apps | `VuuDataSourceProvider`, `useAutoLoginToVuuServer`, `useVisualLinks`, `useVuuMenuActions`, `EditForm`, … | Decide per item. Anything that imports `table` must sit above it. |
| `vuu-layout` | `shell` | most of the API | The replacement must not import `table`, `table-extras`, `datatable` or `shell` |
| | sample apps, showcase | `useViewContext` `load`/`save`, `id`, `title`, `dispatch` (`feature-filter-table` keeps `usePersistFilterState` and `useVisualLinks` locally) | Moved when the sample apps are rewritten on `grid-layout` and the layout showcase examples are deleted. Saved state goes to `usePersistedState`; `id`/`title` become props or constants. No `ViewContext` replacement. |
| | `ui-controls` | `ContextPanelProvider` needs `layoutFromJson`, `useLayoutOperation` | If `ContextPanelProvider` survives, it moves to the layout replacement, not `ui-controls` |

`grid-layout` imports only from `vuu-utils` and `vuu-ui-controls` and is not on any cycle,
so it fits as the layout replacement.

Size of the remaining removals, by files importing the package outside itself:

| Package | Own source files | Packages | Showcase | Sample apps |
|---|---|---|---|---|
| `vuu-data-react` | 20 | `table` 3, `table-extras` 5, `shell` 2, `layout` 1 | 13 | 8 |
| `vuu-layout` | 74 | `shell` 14, `datatable` 3, `ui-controls` 1, `data-react` 1 | 43 | 10 |

## Target layering (bottom → top)

```
0  protocol-types · data-types · table-types · filter-types · data-schema-types
1  core
2  vuu-utils
3  vuu-filter-parser · vuu-icons · vuu-codemirror · vuu-context-menu
4  vuu-data-local · vuu-data-remote
5  vuu-ui-controls
6  vuu-data-editing · vuu-notifications · grid-layout
7  vuu-table
8  vuu-table-extras · vuu-filters
9  vuu-shell
10 vuu-datatable
```

A package may import only from lower layers (or the same layer, as long as it doesn't
create a cycle).

## Plan

### Phase 0: guardrail — done

`npm run check:cycles` runs `scripts/check-package-cycles.ts` in the `lint-and-typecheck`
job of `.github/workflows/test-ui.yml`.

- It builds the graph as described above.
- It fails on any runtime cycle in package source that the allow-list in
  `scripts/package-cycles-allowlist.json` doesn't cover, and on any deep `@vuu-ui/*/src/`
  import that isn't allow-listed. A subpath the target declares in its `exports` map is
  public API, not a deep import.
- It also fails on stale allow-list entries: an edge the graph no longer needs to break a
  cycle, or a deep import that no longer exists. So each later step must delete its entries,
  and the list only shrinks.
- `--report` additionally prints the cycles counting type-only and test imports.

The allow-list holds 4 runtime edges (B2, B3, B5 and `vuu-utils → vuu-filter-parser`) and the
deep imports T2 and T3.

Still to do: report imports that don't match `package.json` declared deps (see Phase 5).

### Phase 1: remove `vuu-layout` and `vuu-data-react`

`vuu-popups` is done. For the other two, use the destinations in the table above. Separately
from the removal itself, this step:

- does B5 (validation code into `vuu-data-editing`)
- makes B2 disappear, or moves `ContextPanelProvider` to the layout replacement
- moves the remaining `useViewContext` callers (sample apps, layout showcase examples) to
  `usePersistedState` as they are rewritten or deleted, so `View` and `ViewContext` go with
  `vuu-layout`. No package outside `vuu-layout`, `vuu-shell` and `vuu-ui-controls` (B2)
  imports `vuu-layout`.

### Phase 2: break the remaining UI cycle (B3, B4)

| Fix | Change | Compatibility |
|---|---|---|
| B4 (done) | Moved `TableProvider`, `ColumnMenu` + `column-menu-utils`, `useColumnActions` and `ColumnModel` into `vuu-table`. `TableDisplayAttributeChangeHandler` moved to `vuu-table-types`. | `vuu-table-extras` re-exports them |
| B3 (part) | Move `applyHighlighting` from `vuu-table` into `vuu-utils`. `ItemPicker` and `SearchCell` no longer need `vuu-table`. | `vuu-table` re-exports it |
| B3 (rest) | Move `TablePicker`/`useTablePicker` (instrument-picker) and `TableSearch`/`SearchCell` out of `vuu-ui-controls` into `vuu-table-extras`. Move `isNavigationKey`, `isRowSelectionKey` to `vuu-utils` if anything below table needs them. | Breaking: `ui-controls` can't re-export them. Update showcase and sample-apps, and add a CHANGELOG note. |

If Phase 1 is a breaking release,
ship B3 in the same release.

### Phase 3: `vuu-utils` ⇄ `vuu-filter-parser`

Recommended: **finish the Filter-only API migration** that the TODO in
`datasource-filter-utils.ts` describes. Data sources store and combine `Filter` objects, not
strings, so `parseFilter` drops out of `vuu-utils`, and the parser is used only at the edges
(filter input, persistence).

If that migration isn't close, use a stop-gap: move `BaseDataSource` and
`datasource-filter-utils` out of `vuu-utils` into a small package above `filter-parser`
(their only consumers are `vuu-data-local` and `vuu-data-remote`). Avoid moving the filter
type guards under the parser: they're used throughout `vuu-utils`.

### Phase 4: type-only edges

- **T1:** move the `TableModel` interface into `vuu-table-types`.
- **T2, T3:** move `SerializableFilter` to `vuu-filter-types` and `IconProvider`'s interface
  to `vuu-data-types`. Remove the deep `src/` imports.
- **T4–T6:** move `DataSourceConfigChanges`, `IEventEmitter`, `Range` (the interface, not the
  class), `PostMessageToClientCallback` and `DateTimePattern` declarations into the types
  packages. `vuu-utils` and `vuu-data-remote` then import them from there.
- **T7:** low priority. The three ambient `.d.ts` packages can stay mutually referential.
  Merging them is possible, but the churn isn't justified unless the type-def build requires
  it.

### Phase 5: `package.json` hygiene

After the code moves, regenerate each package's `@vuu-ui/*` dependencies from its actual
imports. Removing the two packages takes most of the stale declarations with it.

Extend the Phase 0 script so declared deps must match imports. Then
`build-all-rslib`/`type-defs` can rely on a topological order.

## Suggested PR sequence

1. ~~Phase 0 checker + allow-list~~ (done)
2. ~~Remove `vuu-popups`~~ (done)
3. ~~B4 (column menu/provider into `vuu-table`)~~ (done)
4. ~~Saved state (`usePersistedState`) in `@vuu-ui/core`~~ (done)
5. ~~`vuu-datatable` and `vuu-data-react` off `vuu-layout`: delete `LinkedTableView`, move
   `usePersistFilterState` and `useVisualLinks` into `feature-filter-table` (B6, B7)~~ (done)
6. Remove `vuu-layout`, including B2; sample apps rewritten on `grid-layout` with
   `usePersistedState`
7. Remove `vuu-data-react`, including B5
8. B3 (`applyHighlighting`, table-based pickers). Ship with a breaking release.
9. Phase 3 (filter-parser)
10. Phase 4 + Phase 5, and switch the checker from allow-list to "no cycles"
