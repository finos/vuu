import { FormField, FormFieldLabel } from "@salt-ds/core";
import { useContextPanel, useHideContextPanel } from "@vuu-ui/core";
import type { DataSource } from "@vuu-ui/vuu-data-types";
import {
  type ColumnFilterProps,
  FilterContainerColumnFilter,
  FilterToggleButton,
  TabbedFilterContainer,
  type TabbedFilterContainerProps,
} from "@vuu-ui/vuu-filters";
import type { ColumnDescriptor } from "@vuu-ui/vuu-table-types";
import { DataSourceProvider } from "@vuu-ui/vuu-utils";
import { useCallback } from "react";
import { useContextPanelTitle } from "./LimitsPageLayout";
import { LIMIT_DEFINITIONS_TABLE, limitColumns } from "./trader-limits-config";

const FILTERS_TITLE = "Filters";

const typeaheadProps: ColumnFilterProps["TypeaheadProps"] = {
  minCharacterCountToTriggerSuggestions: 0,
  selectOnTab: false,
};

/**
 * A filter column has the name, label and type of a limits column, without
 * the edit settings of the table's columns, which would make its filter read
 * only or a dropdown.
 */
const filterColumn = (name: string): ColumnDescriptor => {
  const { label, serverDataType } = limitColumns.find(
    (column) => column.name === name,
  ) as ColumnDescriptor;
  return { label, name, serverDataType };
};

/**
 * Columns filtered by a typeahead of their values. Each is a column of the
 * edit session too, so the filter applies in Edit mode as well as View mode.
 */
const typeaheadColumns = [
  "entity_id",
  "metric",
  "scope",
  "period",
  "currency",
].map(filterColumn);

const hard = filterColumn("hard");

const filterColumns = [...typeaheadColumns, hard];

const SavedFilterPanelProps: TabbedFilterContainerProps["SavedFilterPanelProps"] =
  { availableColumns: filterColumns };

export interface LimitsFilterToggleButtonProps {
  dataSource: DataSource;
}

/**
 * Shows the current filter, and opens or closes a TabbedFilterContainer in
 * the context panel, with a filter for each of the columns limits are most
 * often looked up by. Needs a FilterProvider around the page, which holds
 * the current and saved filters.
 */
export const LimitsFilterToggleButton = ({
  dataSource,
}: LimitsFilterToggleButtonProps) => {
  const showContextPanel = useContextPanel();
  const hideContextPanel = useHideContextPanel();
  const filtersOpen = useContextPanelTitle() === FILTERS_TITLE;

  const toggleFilters = useCallback(() => {
    if (filtersOpen) {
      hideContextPanel?.();
    } else {
      showContextPanel(
        <DataSourceProvider dataSource={dataSource}>
          <TabbedFilterContainer SavedFilterPanelProps={SavedFilterPanelProps}>
            {typeaheadColumns.map((column) => (
              <FormField key={column.name}>
                <FormFieldLabel>{column.label}</FormFieldLabel>
                <FilterContainerColumnFilter
                  TypeaheadProps={typeaheadProps}
                  column={column}
                  table={LIMIT_DEFINITIONS_TABLE}
                />
              </FormField>
            ))}
            <FormField>
              <FormFieldLabel>{hard.label}</FormFieldLabel>
              <FilterContainerColumnFilter column={hard} operator="between" />
            </FormField>
          </TabbedFilterContainer>
        </DataSourceProvider>,
        FILTERS_TITLE,
      );
    }
  }, [dataSource, filtersOpen, hideContextPanel, showContextPanel]);

  return (
    <FilterToggleButton columns={filterColumns} onToggle={toggleFilters} />
  );
};
