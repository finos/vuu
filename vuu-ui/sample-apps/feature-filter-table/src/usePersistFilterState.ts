import {
  ContextMenuItemDescriptor,
  MenuActionHandler,
  MenuBuilder,
} from "@vuu-ui/vuu-context-menu";
import { Filter, FilterState, NamedFilter } from "@vuu-ui/vuu-filter-types";
import { FilterBarProps } from "@vuu-ui/vuu-filters";
import { TableSchema } from "@vuu-ui/vuu-data-types";
import { useCallback, useMemo, useState } from "react";
import type { PanelState } from "./usePanelState";
import type { SavedFiltersStore } from "./useSavedFiltersStore";

const NO_CONFIG: FilterBarConfig = {};

type FilterBarConfig = {
  "filterbar-config"?: Partial<FilterBarProps>;
};

type SavedFilterMap = {
  [key: string]: Omit<NamedFilter, "name"> & { name: string }[];
};

const hasFilterWithName = (filters: NamedFilter[], name: string) =>
  filters.findIndex((f) => f.name === name) !== -1;

export interface PersistFilterStateProps {
  panelState: PanelState;
  savedFiltersStore: SavedFiltersStore;
  tableSchema: TableSchema;
}

export const usePersistFilterState = ({
  panelState: { load, save },
  savedFiltersStore,
  tableSchema,
}: PersistFilterStateProps) => {
  const { "filterbar-config": filterbarConfigFromState } =
    useMemo<FilterBarConfig>(() => load?.() ?? NO_CONFIG, [load]);

  const [filterState, setFilterState] = useState<FilterState>({
    filters: filterbarConfigFromState?.filterState?.filters ?? [],
    activeIndices: filterbarConfigFromState?.filterState?.activeIndices ?? [],
  });

  const getSavedFilters = useCallback(() => {
    const {
      table: { module, table },
    } = tableSchema;
    const savedFilters = savedFiltersStore.load() as SavedFilterMap | undefined;
    const key = `${module}:${table}`;
    return savedFilters?.[key] ?? [];
  }, [savedFiltersStore, tableSchema]);

  const removeFilterFromSettings = useCallback(
    (filter: Filter | NamedFilter) => {
      if (!tableSchema || !filter.name) return;

      const savedFilters = savedFiltersStore.load() as SavedFilterMap;
      if (!savedFilters) return;

      const { module, table } = tableSchema.table;
      const key = `${module}:${table}`;

      if (hasFilterWithName(savedFilters[key], filter.name)) {
        const newSavedFilters = {
          ...savedFilters,
          [key]: savedFilters[key].filter((f) => f.name !== filter.name),
        };
        savedFiltersStore.save(newSavedFilters);
      }
    },
    [savedFiltersStore, tableSchema],
  );

  const saveFilterToSettings = useCallback(
    (filter: Filter, name?: string) => {
      if (tableSchema && name) {
        const savedFilters = savedFiltersStore.load() as SavedFilterMap;
        let newFilters = savedFilters;
        const { module, table } = tableSchema.table;
        const key = `${module}:${table}`;
        if (savedFilters) {
          if (savedFilters[key]) {
            if (hasFilterWithName(savedFilters[key], name)) {
              newFilters = {
                ...savedFilters,
                [key]: savedFilters[key].map((f) =>
                  f.name === name ? { ...filter, name } : f,
                ),
              };
            } else if (
              filter?.name &&
              filter?.name !== name &&
              hasFilterWithName(savedFilters[key], filter.name)
            ) {
              newFilters = {
                ...savedFilters,
                [key]: savedFilters[key].map((f) =>
                  f.name === filter.name ? { ...filter, name } : f,
                ),
              };
            } else {
              newFilters = {
                ...savedFilters,
                [key]: savedFilters[key].concat({ ...filter, name }),
              };
            }
          } else {
            newFilters = {
              ...savedFilters,
              [key]: [{ ...filter, name }],
            };
          }
        } else {
          newFilters = {
            [key]: [{ ...filter, name }],
          };
        }
        if (newFilters !== savedFilters) {
          savedFiltersStore.save(newFilters);
        }
      }
    },
    [savedFiltersStore, tableSchema],
  );

  const handleFilterStateChanged = useCallback(
    (filterState: FilterState) => {
      save?.({ filterState }, "filterbar-config");
      setFilterState(filterState);
    },
    [save],
  );

  const handleFilterDeleted = useCallback(
    (filter: Filter) => {
      removeFilterFromSettings(filter);
    },
    [removeFilterFromSettings],
  );

  const handleFilterRenamed = useCallback(
    (filter: Filter, name: string) => {
      saveFilterToSettings(filter, name);
    },
    [saveFilterToSettings],
  );

  const buildFilterTableMenuOptions = useCallback<MenuBuilder>(
    (location) => {
      if (location === "filter-bar-menu") {
        const savedFilters = getSavedFilters();
        if (savedFilters.length > 0) {
          return savedFilters.map((filter) => ({
            id: "add-filter",
            label: filter.name,
            options: { filter },
          }));
        } else {
          return [
            {
              label: `You have no saved filters for this table`,
              id: `no-action`,
            } as ContextMenuItemDescriptor,
          ];
        }
      } else {
        return [];
      }
    },
    [getSavedFilters],
  );

  const handleFilterTableMenuAction = useCallback<MenuActionHandler>(
    (menuItemId) => {
      if (menuItemId === "add-filter") {
        return true;
      } else {
        return false;
      }
    },
    [],
  );

  return {
    buildFilterTableMenuOptions,
    filterState,
    handleFilterTableMenuAction,
    onFilterStateChanged: handleFilterStateChanged,
    onFilterDeleted: handleFilterDeleted,
    onFilterRenamed: handleFilterRenamed,
  };
};
