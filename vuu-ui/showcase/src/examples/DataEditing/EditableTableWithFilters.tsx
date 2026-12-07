import { FormField, FormFieldLabel, Switch, Text } from "@salt-ds/core";
import {
  type ColumnFilterProps,
  FilterContainerColumnFilter,
  FilterToggleButton,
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
  type ShowContextPanel,
} from "@vuu-ui/vuu-ui-controls";
import {
  DataSourceProvider,
  useData,
  VuuShellLocation,
} from "@vuu-ui/vuu-utils";
import {
  isValidElement,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  INSTRUMENTS,
  instrumentColumnNames,
  instrumentColumns,
} from "./instruments";

import "./EditableTableWithFilters.css";

const FILTERS_TITLE = "Filters";

const typeaheadProps: ColumnFilterProps["TypeaheadProps"] = {
  minCharacterCountToTriggerSuggestions: 0,
  selectOnTab: false,
};

// There are many rics: suggest them once a character has been typed.
const typeaheadPropsRic: ColumnFilterProps["TypeaheadProps"] = {
  minCharacterCountToTriggerSuggestions: 1,
  selectOnTab: false,
};

const columnByName = (name: string) =>
  instrumentColumns.find((column) => column.name === name) as ColumnDescriptor;

const ric = columnByName("ric");
const currency = columnByName("currency");
const exchange = columnByName("exchange");
const lotSize = columnByName("lotSize");
const filterColumns = [ric, currency, exchange, lotSize];

const SavedFilterPanelProps: TabbedFilterContainerProps["SavedFilterPanelProps"] =
  { availableColumns: filterColumns };

export interface EditableTableWithFiltersProps {
  config: TableConfig;
}

/**
 * An EditableTableContainer on a page with a context panel. A switch at the
 * top of the page turns cell block editing on and off. The
 * FilterToggleButton in the table's toolbar shows the current filter, and
 * opens or closes a TabbedFilterContainer in the context panel. The
 * FilterProvider, around the page, holds the saved filters; the current
 * filter is applied to the table's DataSource.
 */
export const EditableTableWithFilters = ({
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
  const [allowCellBlockEditing, setAllowCellBlockEditing] = useState(false);

  const { currentFilter } = useSavedFilters();
  useEffect(() => {
    if (currentFilter && currentFilter.filter !== null) {
      dataSource.setFilter?.(currentFilter.filter);
    } else {
      dataSource.clearFilter?.();
    }
  }, [currentFilter, dataSource]);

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

  const filtersOpen = contextPanelProps?.title === FILTERS_TITLE;
  const toggleFilters = useCallback(() => {
    if (filtersOpen) {
      hideContextPanel();
    } else {
      showContextPanel(
        <DataSourceProvider dataSource={dataSource}>
          <TabbedFilterContainer SavedFilterPanelProps={SavedFilterPanelProps}>
            <FormField>
              <FormFieldLabel>RIC</FormFieldLabel>
              <FilterContainerColumnFilter
                TypeaheadProps={typeaheadPropsRic}
                column={ric}
                table={INSTRUMENTS}
              />
            </FormField>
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
              <FilterContainerColumnFilter
                column={lotSize}
                operator="between"
              />
            </FormField>
          </TabbedFilterContainer>
        </DataSourceProvider>,
        FILTERS_TITLE,
      );
    }
  }, [dataSource, filtersOpen, hideContextPanel, showContextPanel]);

  return (
    <ContextPanelProvider
      hideContextPanel={hideContextPanel}
      showContextPanel={showContextPanel}
    >
      <div className="EditableTableWithFilters">
        <div className="EditableTableWithFilters-main">
          <div className="EditableTableWithFilters-header">
            <Text styleAs="h2">Instruments</Text>
            <Switch
              checked={allowCellBlockEditing}
              label="Cell block editing"
              onChange={(e) => setAllowCellBlockEditing(e.target.checked)}
            />
          </div>
          <EditableTableContainer
            allowDelete
            dataSource={dataSource}
            mode={mode}
            onModeChange={setMode}
          >
            <EditableTableToolbar>
              <TableEditorModeToggle />
              <div className="EditableTableWithFilters-spacer" />
              <FilterToggleButton
                columns={filterColumns}
                onToggle={toggleFilters}
              />
            </EditableTableToolbar>
            <EditableTable
              allowCellBlockEditing={allowCellBlockEditing}
              config={config}
              showInlineAddRow
              undoColumn
            />
            <EditableTableFooter />
          </EditableTableContainer>
        </div>
        <ContextPanel
          {...contextPanelProps}
          id={VuuShellLocation.ContextPanel}
        />
      </div>
    </ContextPanelProvider>
  );
};
