import { FilterProvider } from "@vuu-ui/vuu-filters";
import { EntityLimitsPage } from "./trader-limits/EntityLimitsPage";
import { TraderLimitsActionsMenuPage } from "./trader-limits/TraderLimitsActionsMenuPage";
import { TraderLimitsConfirmPromptsPage } from "./trader-limits/TraderLimitsConfirmPromptsPage";
import { TraderLimitsFiltersPage } from "./trader-limits/TraderLimitsFiltersPage";
import { TraderLimitsHeaderTogglePage } from "./trader-limits/TraderLimitsHeaderTogglePage";
import { TraderLimitsMinimumsPage } from "./trader-limits/TraderLimitsMinimumsPage";
import { TraderLimitsOneMetricPage } from "./trader-limits/TraderLimitsOneMetricPage";
import { TraderLimitsPage } from "./trader-limits/TraderLimitsPage";

/**
 * Full page EditableTableContainer for defining limits. Limits are entered in
 * Edit mode with the inline add row, or imported from a CSV file built from the
 * downloadable template. New and amended limits are Pending until the next
 * business day; on local data the Next business day button simulates it,
 * through `window.activatePendingLimits`. Edit, import and export each use
 * their own session table blueprint, defined by the LIMITS module. Runs on
 * local or remote data, as chosen in the showcase; remote data needs a Vuu
 * server with the LIMITS module, whose admin api activates Pending limits. @tags data-consumer @title Trader
 * limits
 */
export const TraderLimits = () => <TraderLimitsPage />;

/**
 * As Trader limits, with Import limits, Export limits and Download template in
 * an Actions menu, and Download template and Import limits in the empty state.
 * They call `importItems` and `downloadTemplate` from `useTableEditor`, as
 * configured by the EditableTableContainer's `csvImport` and `csvTemplate`;
 * Export limits calls `useCsvExport`. @tags data-consumer @title Trader limits,
 * actions menu
 */
export const TraderLimitsActionsMenu = () => <TraderLimitsActionsMenuPage />;

/**
 * As Trader limits, with the View/Edit toggle in the page header, outside the
 * EditableTableContainer. A DataEditingModeProvider around the page holds the
 * mode, so the toggle and the table share it, and the page reads it with
 * `useDataEditing`. @tags data-consumer
 * @title Trader limits, toggle in page header
 */
export const TraderLimitsHeaderToggle = () => <TraderLimitsHeaderTogglePage />;

/**
 * As Trader limits, for a first release that supports one metric: every new
 * limit is for Max order quantity, Per order, the only period it allows. The
 * Metric and Period columns stay, in the inline add row and the table,
 * showing those values, but they cannot be entered and Tab passes over them.
 * @tags data-consumer @title Trader limits, one metric
 */
export const TraderLimitsOneMetric = () => <TraderLimitsOneMetricPage />;

/**
 * As Trader limits, asking before Save submits changes, in a Prompt that shows
 * the changed limits, read only, and before Cancel discards unsaved changes.
 * @tags data-consumer @title Trader limits, confirm save and cancel
 */
export const TraderLimitsConfirmPrompts = () => <TraderLimitsConfirmPromptsPage />;

/**
 * As Trader limits, starting with 1000 Active limits on local data, and with
 * filters. The FilterToggleButton in the toolbar shows the current filter,
 * and opens or closes a TabbedFilterContainer in the context panel, with
 * filters on entity, metric, scope, period, currency and the hard threshold,
 * and the saved filters. The FilterProvider around the page holds the
 * current and saved filters. Each filter column is in the edit session too,
 * so the current filter applies in View and Edit mode. On remote data the page shows the limits the server
 * holds. @tags data-consumer @title Trader limits, with filters
 */
export const TraderLimitsWithFilters = () => (
  <FilterProvider>
    <TraderLimitsFiltersPage />
  </FilterProvider>
);

/**
 * As Trader limits, starting with 1000 Active limits on local data, with the
 * minimum hard limits, from the LIMITS module's limitMinimums table, in the
 * context panel. A minimum is set for an entity and metric, and applies to
 * the entities below it that don't set their own. A hard value below the
 * minimum in effect is refused as it is entered, in a cell, the inline add
 * row, a bulk edit or an imported row, and no limit that breaks it is saved.
 * The minimums apply on every limits page. Local data only: the Vuu server's
 * LIMITS module has no limitMinimums table. @tags data-consumer @title Trader
 * limits, with minimums
 */
export const TraderLimitsWithMinimums = () => <TraderLimitsMinimumsPage />;

/**
 * Limits by entity, shown as a tree from the entityLimits table's parent_id
 * column. A value set on an entity applies to the entities below that don't
 * set their own; the server resolves the value that applies to each. Edit
 * mode edits a session table, which reports a broken cap in its Message
 * column and saves nothing until every cap is kept. Runs on local or remote
 * data; remote data needs a Vuu server with the LIMITS module. The Vuu server
 * does not support tree tables yet, so on remote data the rows are flat.
 * @tags data-consumer @title Entity limits tree
 */
export const EntityLimitsTree = ({ openDepth }: { openDepth?: number }) => (
  <EntityLimitsPage openDepth={openDepth} />
);
