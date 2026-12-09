import type { Filter, FilterState } from "@vuu-ui/vuu-filter-types";
import { isBetweenFilter, isMultiClauseFilter } from "@vuu-ui/vuu-utils";
import { useCallback, useState } from "react";
import type { PanelState } from "./usePanelState";

export interface PanelDisplaySettings {
  showFilterBar: boolean;
  showFooter: boolean;
}

const DEFAULT_SETTINGS: PanelDisplaySettings = {
  showFilterBar: true,
  showFooter: true,
};

const SETTINGS_KEY = "display-settings";

/**
 * Whether the panel shows its filter bar and footer, saved with the panel.
 */
export const usePanelDisplaySettings = ({ load, save }: PanelState) => {
  const [settings, setSettings] = useState<PanelDisplaySettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...load?.<Partial<PanelDisplaySettings>>(SETTINGS_KEY),
  }));

  const setSetting = useCallback(
    (name: keyof PanelDisplaySettings, value: boolean) => {
      setSettings((current) => {
        const next = { ...current, [name]: value };
        save?.(next, SETTINGS_KEY);
        return next;
      });
    },
    [save],
  );

  return { setSetting, settings };
};

/**
 * The number of clauses in a filter. A between filter (a > x and a < y on
 * one column) counts as one clause.
 */
export const countFilterClauses = (filter?: Filter): number => {
  if (filter === undefined) {
    return 0;
  }
  if (isMultiClauseFilter(filter) && !isBetweenFilter(filter)) {
    return filter.filters.reduce(
      (count, clause) => count + countFilterClauses(clause),
      0,
    );
  }
  return 1;
};

/**
 * The number of filter clauses the FilterBar has applied: the quick filter
 * clauses plus the clauses of each active saved filter.
 */
export const appliedFilterCount = (
  { activeIndices, filters }: FilterState,
  quickFilterCount: number,
) =>
  activeIndices.reduce(
    (count, i) => count + countFilterClauses(filters[i]),
    quickFilterCount,
  );
