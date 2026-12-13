import { Text } from "@salt-ds/core";
import { ContextMenuProvider } from "@vuu-ui/vuu-context-menu";
import {
  FilterProvider,
  useFilterContextMenu,
  useSavedFilters,
} from "@vuu-ui/vuu-filters";
import { Table } from "@vuu-ui/vuu-table";
import { filterAsQuery } from "@vuu-ui/vuu-utils";
import { config, useApplyCurrentFilter, useInstruments } from "./sample-data";

const TableWithFilterMenu = () => {
  const dataSource = useInstruments();
  const { currentFilter } = useSavedFilters();
  useApplyCurrentFilter(dataSource);

  const filterMenuProps = useFilterContextMenu({
    filterColumns: ["currency", "exchange", "price"],
  });

  return (
    <>
      <Text aria-live="polite">
        {currentFilter.filter
          ? filterAsQuery(currentFilter.filter)
          : "Right-click a currency, exchange or price"}
      </Text>
      <ContextMenuProvider {...filterMenuProps}>
        <Table
          config={config}
          dataSource={dataSource}
          height={320}
          width={640}
        />
      </ContextMenuProvider>
    </>
  );
};

export const FilterFromACell = () => (
  <FilterProvider>
    <TableWithFilterMenu />
  </FilterProvider>
);
