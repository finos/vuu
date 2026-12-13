import { Dropdown, FormField, FormFieldLabel, Option } from "@salt-ds/core";
import type { FilterContainerFilterDescriptor } from "@vuu-ui/vuu-filter-types";
import {
  FilterProvider,
  SavedFilterPanel,
  useSavedFilters,
} from "@vuu-ui/vuu-filters";
import { Table } from "@vuu-ui/vuu-table";
import {
  columns,
  config,
  useApplyCurrentFilter,
  useInstruments,
} from "./sample-data";

const savedFilters: Record<string, FilterContainerFilterDescriptor[]> = {
  GLOBAL: [
    {
      active: true,
      filter: { column: "currency", name: "Euro", op: "=", value: "EUR" },
      id: "euro",
    },
    {
      active: false,
      filter: {
        name: "Large sterling",
        op: "and",
        filters: [
          { column: "currency", op: "=", value: "GBP" },
          { column: "price", op: ">", value: 500 },
        ],
      },
      id: "large-sterling",
    },
  ],
};

const filterPillPermissions = {
  allowClose: false,
  allowEdit: false,
  allowRemove: true,
  allowRename: true,
};

const TableWithSavedFilters = () => {
  const dataSource = useInstruments();
  useApplyCurrentFilter(dataSource);

  return (
    <div className="docs-filter-layout">
      <SavedFilterPanel
        availableColumns={columns}
        filterPillPermissions={filterPillPermissions}
      />
      <Table
        config={config}
        dataSource={dataSource}
        height={340}
        width="100%"
      />
    </div>
  );
};

export const SavedFilters = () => (
  <FilterProvider savedFilters={savedFilters}>
    <TableWithSavedFilters />
  </FilterProvider>
);

const NO_FILTER = "No filter";

const SavedFilterDropdown = () => {
  const {
    clearCurrentFilter,
    currentFilter,
    savedFilters = [],
    setCurrentFilter,
  } = useSavedFilters();

  const selectFilter = (name: string) => {
    const saved = savedFilters.find(({ filter }) => filter.name === name);
    if (saved === undefined) {
      clearCurrentFilter();
    } else if (!saved.active) {
      setCurrentFilter(saved.id);
    }
  };

  return (
    <FormField style={{ width: 200 }}>
      <FormFieldLabel>Filter</FormFieldLabel>
      <Dropdown
        onSelectionChange={(_evt, [name]) => selectFilter(name)}
        selected={[currentFilter.filter?.name ?? NO_FILTER]}
      >
        <Option value={NO_FILTER} />
        {savedFilters.map(({ filter, id }) => (
          <Option key={id} value={filter.name} />
        ))}
      </Dropdown>
    </FormField>
  );
};

const TableWithDropdown = () => {
  const dataSource = useInstruments();
  useApplyCurrentFilter(dataSource);

  return (
    <>
      <SavedFilterDropdown />
      <Table config={config} dataSource={dataSource} height={300} width={640} />
    </>
  );
};

export const PickFromADropdown = () => (
  <FilterProvider savedFilters={savedFilters}>
    <TableWithDropdown />
  </FilterProvider>
);
