import { FormField, FormFieldLabel } from "@salt-ds/core";
import {
  type ColumnFilterProps,
  FilterContainerColumnFilter,
  TabbedFilterContainer,
  type TabbedFilterContainerProps,
  useSavedFilters,
} from "@vuu-ui/vuu-filters";
import { ContextPanel, type ContextPanelProps } from "@vuu-ui/vuu-shell";
import {
  EditableTable,
  EditableTableContainer,
  EditableTableFooter,
  type EditableTableMode,
  EditableTableToolbar,
  TableEditorModeToggle,
} from "@vuu-ui/vuu-table-extras";
import type { ColumnDescriptor, TableConfig } from "@vuu-ui/vuu-table-types";
import {
  ContextPanelProvider,
  IconButton,
  type ShowContextPanel,
  useContextPanel,
} from "@vuu-ui/vuu-ui-controls";
import { DataSourceProvider, useData, VuuShellLocation } from "@vuu-ui/vuu-utils";
import {
  isValidElement,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { INSTRUMENTS, instrumentColumnNames, instrumentColumns } from "./instruments";

import "./EditableTableWithFilters.css";

const typeaheadProps: ColumnFilterProps["TypeaheadProps"] = {
  minCharacterCountToTriggerSuggestions: 0,
  selectOnTab: false,
};

const columnByName = (name: string) =>
  instrumentColumns.find((column) => column.name === name) as ColumnDescriptor;

const currency = columnByName("currency");
const exchange = columnByName("exchange");
const lotSize = columnByName("lotSize");

const SavedFilterPanelProps: TabbedFilterContainerProps["SavedFilterPanelProps"] =
  { availableColumns: [currency, exchange, lotSize] };

export interface EditableTableWithFiltersProps {
  config: TableConfig;
}

const EditableTableWithFiltersMain = ({
  config,
}: EditableTableWithFiltersProps) => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: instrumentColumnNames,
        table: INSTRUMENTS,
      }),
    [VuuDataSource],
  );
  const [mode, setMode] = useState<EditableTableMode>("view");
  const showContextPanel = useContextPanel();

  const { currentFilter } = useSavedFilters();
  useEffect(() => {
    if (currentFilter && currentFilter.filter !== null) {
      dataSource.setFilter?.(currentFilter.filter);
    } else {
      dataSource.clearFilter?.();
    }
  }, [currentFilter, dataSource]);

  const showFilters = useCallback(() => {
    showContextPanel(
      <DataSourceProvider dataSource={dataSource}>
        <TabbedFilterContainer SavedFilterPanelProps={SavedFilterPanelProps}>
          <FormField>
            <FormFieldLabel>Currency</FormFieldLabel>
            <FilterContainerColumnFilter
              TypeaheadProps={typeaheadProps}
              column={currency}
              table={INSTRUMENTS}
            />
          </FormField>
          <FormField>
            <FormFieldLabel>Exchange</FormFieldLabel>
            <FilterContainerColumnFilter
              TypeaheadProps={typeaheadProps}
              column={exchange}
              table={INSTRUMENTS}
            />
          </FormField>
          <FormField>
            <FormFieldLabel>Lot Size</FormFieldLabel>
            <FilterContainerColumnFilter column={lotSize} operator="between" />
          </FormField>
        </TabbedFilterContainer>
      </DataSourceProvider>,
      "Filters",
    );
  }, [dataSource, showContextPanel]);

  return (
    <EditableTableContainer
      allowDelete
      dataSource={dataSource}
      mode={mode}
      onModeChange={setMode}
    >
      <EditableTableToolbar>
        <TableEditorModeToggle />
        <div className="EditableTableWithFilters-spacer" />
        <IconButton
          appearance="transparent"
          aria-label="Show filters"
          data-embedded
          icon="filter"
          onClick={showFilters}
          sentiment="neutral"
        />
      </EditableTableToolbar>
      <EditableTable config={config} showInlineAddRow undoColumn />
      <EditableTableFooter />
    </EditableTableContainer>
  );
};

/**
 * An EditableTableContainer on a page with a context panel. The filter button
 * in the table's toolbar opens a TabbedFilterContainer in the context panel.
 * The FilterProvider, around the page, holds the saved filters; the current
 * filter is applied to the table's DataSource.
 */
export const EditableTableWithFilters = ({
  config,
}: EditableTableWithFiltersProps) => {
  const [contextPanelProps, setContextPanelProps] = useState<
    ContextPanelProps | undefined
  >(undefined);
  const showContextPanel = useCallback<ShowContextPanel>((content, title) => {
    if (isValidElement(content)) {
      setContextPanelProps({ content, expanded: true, title });
    }
  }, []);
  const hideContextPanel = useCallback(() => {
    setContextPanelProps(undefined);
  }, []);

  return (
    <ContextPanelProvider
      hideContextPanel={hideContextPanel}
      showContextPanel={showContextPanel}
    >
      <div className="EditableTableWithFilters">
        <div className="EditableTableWithFilters-main">
          <EditableTableWithFiltersMain config={config} />
        </div>
        <ContextPanel
          {...contextPanelProps}
          id={VuuShellLocation.ContextPanel}
        />
      </div>
    </ContextPanelProvider>
  );
};
