import { FormField, FormFieldLabel } from "@salt-ds/core";
import {
  FilterContainer,
  FilterContainerColumnFilter,
  FilterPanel,
  FilterProvider,
  FilterToggleButton,
  TabbedFilterContainer,
} from "@vuu-ui/vuu-filters";
import { Table } from "@vuu-ui/vuu-table";
import { DataSourceProvider } from "@vuu-ui/vuu-utils";
import { useState } from "react";
import {
  columns,
  config,
  currency,
  exchange,
  price,
  table,
  useApplyCurrentFilter,
  useInstruments,
} from "./sample-data";

const InstrumentFilters = () => (
  <>
    <FormField>
      <FormFieldLabel>Currency</FormFieldLabel>
      <FilterContainerColumnFilter
        column={currency}
        table={table}
        variant="pick"
      />
    </FormField>
    <FormField>
      <FormFieldLabel>Exchange</FormFieldLabel>
      <FilterContainerColumnFilter
        column={exchange}
        table={table}
        variant="pick"
      />
    </FormField>
    <FormField>
      <FormFieldLabel>Price</FormFieldLabel>
      <FilterContainerColumnFilter column={price} showOperatorPicker />
    </FormField>
  </>
);

export const CombineFilters = () => {
  const dataSource = useInstruments();

  return (
    <DataSourceProvider dataSource={dataSource}>
      <div className="docs-filter-layout">
        <FilterContainer
          onFilterApplied={(filter) => dataSource.setFilter?.(filter)}
          onFilterCleared={() => dataSource.clearFilter?.()}
        >
          <InstrumentFilters />
        </FilterContainer>
        <Table
          config={config}
          dataSource={dataSource}
          height={340}
          width="100%"
        />
      </div>
    </DataSourceProvider>
  );
};

const TableWithPanel = () => {
  const dataSource = useInstruments();
  useApplyCurrentFilter(dataSource);

  return (
    <DataSourceProvider dataSource={dataSource}>
      <div className="docs-filter-layout">
        <FilterPanel>
          <InstrumentFilters />
        </FilterPanel>
        <Table
          config={config}
          dataSource={dataSource}
          height={340}
          width="100%"
        />
      </div>
    </DataSourceProvider>
  );
};

export const PanelBesideATable = () => (
  <FilterProvider>
    <TableWithPanel />
  </FilterProvider>
);

const savedFilterPanelProps = {
  availableColumns: columns,
  filterPillPermissions: { allowClose: false, allowEdit: false },
};

const TableWithTabbedPanel = () => {
  const dataSource = useInstruments();
  useApplyCurrentFilter(dataSource);

  return (
    <DataSourceProvider dataSource={dataSource}>
      <div className="docs-filter-layout">
        <TabbedFilterContainer
          SavedFilterPanelProps={savedFilterPanelProps}
          style={{ height: 340 }}
        >
          <InstrumentFilters />
        </TabbedFilterContainer>
        <Table
          config={config}
          dataSource={dataSource}
          height={340}
          width="100%"
        />
      </div>
    </DataSourceProvider>
  );
};

export const PanelWithSavedFilters = () => (
  <FilterProvider>
    <TableWithTabbedPanel />
  </FilterProvider>
);

const TableWithHiddenPanel = () => {
  const dataSource = useInstruments();
  const [open, setOpen] = useState(false);
  useApplyCurrentFilter(dataSource);

  return (
    <DataSourceProvider dataSource={dataSource}>
      <div className="docs-filter-toolbar">
        <FilterToggleButton
          columns={columns}
          onToggle={() => setOpen((isOpen) => !isOpen)}
        />
      </div>
      <div className={open ? "docs-filter-layout" : undefined}>
        {open ? (
          <FilterPanel>
            <InstrumentFilters />
          </FilterPanel>
        ) : null}
        <Table
          config={config}
          dataSource={dataSource}
          height={300}
          width="100%"
        />
      </div>
    </DataSourceProvider>
  );
};

export const PanelBehindAButton = () => (
  <FilterProvider>
    <TableWithHiddenPanel />
  </FilterProvider>
);
