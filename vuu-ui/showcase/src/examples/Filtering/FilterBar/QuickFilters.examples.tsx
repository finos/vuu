import { QuickFilterProps, QuickFilters } from "@vuu-ui/vuu-filters";
import type { ColumnDescriptor } from "@vuu-ui/vuu-table-types";
import { Suspense, useCallback, useMemo, useState } from "react";
import { LocalDataSourceProvider, getSchema } from "@vuu-ui/vuu-data-test";
import {
  ApplicationStateProvider,
  createPortalPersistenceService,
  InMemoryPersistenceBackend,
  usePersistedState,
} from "@vuu-ui/core";
import { FilterHandler } from "@vuu-ui/vuu-filter-types";

const instrumentsSchema = getSchema("instruments");

const QuickFiltersTemplate = ({
  allowAddColumn,
  allowFind,
  onApplyFilter,
  onChangeQuickFilterColumns,
  onClearFilter,
  quickFilterColumns: quickFilterColumnsProp = [],
  vuuTable = instrumentsSchema.table,
  availableColumns = instrumentsSchema?.columns,
}: Partial<QuickFilterProps>) => {
  const initialColumns = useMemo(() => {
    return quickFilterColumnsProp;
  }, [quickFilterColumnsProp]);

  const [quickFilterColumns, setQuickFilterColumns] = useState(initialColumns);

  const handleApplyFilter = useCallback<FilterHandler>(
    (filter) => {
      onApplyFilter?.(filter);
    },
    [onApplyFilter],
  );
  const handleClearFilter = useCallback(() => {
    onClearFilter?.();
  }, [onClearFilter]);

  const handleChangeQuickFilterColumns = useCallback(
    (columns: string[]) => {
      console.log("change columns", { columns });
      setQuickFilterColumns(columns);
      onChangeQuickFilterColumns?.(columns);
    },
    [onChangeQuickFilterColumns],
  );

  return (
    <QuickFilters
      allowAddColumn={allowAddColumn}
      allowFind={allowFind}
      availableColumns={availableColumns}
      onApplyFilter={handleApplyFilter}
      onClearFilter={handleClearFilter}
      onChangeQuickFilterColumns={handleChangeQuickFilterColumns}
      quickFilterColumns={quickFilterColumns}
      vuuTable={vuuTable}
    />
  );
};

export const SearchOnly = () => {
  return (
    <QuickFiltersTemplate
      availableColumns={[{ name: "ClientID", serverDataType: "string" }]}
    />
  );
};

export const OneColumn = () => {
  return (
    <QuickFiltersTemplate
      availableColumns={[{ name: "ClientID", serverDataType: "string" }]}
      quickFilterColumns={["ClientID"]}
    />
  );
};

export const ThreeColumns = () => {
  const [availableColumns, quickFilterColumns] = useMemo<
    [ColumnDescriptor[], string[]]
  >(
    () => [
      [
        { label: "Currency", name: "currency", serverDataType: "string" },
        { name: "description", serverDataType: "string" },
        {
          label: "Exchange",
          name: "exchange",
          serverDataType: "string",
        },
      ],
      ["currency", "description", "exchange"],
    ],
    [],
  );
  return (
    <QuickFiltersTemplate
      availableColumns={availableColumns}
      quickFilterColumns={quickFilterColumns}
    />
  );
};

export const ThreeColumnsOnly = () => {
  const [availableColumns, quickFilterColumns] = useMemo<
    [ColumnDescriptor[], string[]]
  >(
    () => [
      [
        { label: "Currency", name: "currency", serverDataType: "string" },
        { name: "description", serverDataType: "string" },
        {
          label: "Exchange",
          name: "exchange",
          serverDataType: "string",
        },
      ],
      ["currency", "description", "exchange"],
    ],
    [],
  );
  return (
    <QuickFiltersTemplate
      availableColumns={availableColumns}
      allowAddColumn={false}
      quickFilterColumns={quickFilterColumns}
    />
  );
};

export const QuickDateFilter = () => {
  const [availableColumns, quickFilterColumns] = useMemo<
    [ColumnDescriptor[], string[]]
  >(
    () => [
      [
        {
          label: "Trade Date",
          name: "tradeDate",
          serverDataType: "long",
          type: "date/time",
        },
        {
          label: "Settlement Date",
          name: "settlementDate",
          serverDataType: "long",
          type: "date/time",
        },
      ],
      ["tradeDate"],
    ],
    [],
  );
  return (
    <QuickFiltersTemplate
      availableColumns={availableColumns}
      allowAddColumn={true}
      allowFind={false}
      quickFilterColumns={quickFilterColumns}
    />
  );
};

const PersistentFilter = () => {
  const { load, save } = usePersistedState();
  const quickFilters = useMemo(
    () => load<string[]>("quick-filters") ?? [],
    [load],
  );

  const applyFilter = useCallback<FilterHandler>((filter) => {
    console.log(JSON.stringify(filter, null, 2));
  }, []);

  const saveFilters = useCallback(
    (columns: string[]) => {
      save(columns, "quick-filters");
    },
    [save],
  );

  return (
    <QuickFiltersTemplate
      onApplyFilter={applyFilter}
      onChangeQuickFilterColumns={saveFilters}
      quickFilterColumns={quickFilters}
    />
  );
};

/**
 * The quick filter columns are saved with usePersistedState. State is held
 * in memory here, so it does not survive a page reload.
 */
export const WithPersistence = () => {
  const store = useMemo(() => {
    const service = createPortalPersistenceService({
      backend: new InMemoryPersistenceBackend(),
      user: "showcase",
      window: null,
    });
    const store = service.getStore("quick-filters", 1);
    store.ready.then(() => {
      if (store.get("quick-filters") === undefined) {
        store.set("quick-filters", ["currency"]);
      }
    });
    return store;
  }, []);

  return (
    <LocalDataSourceProvider>
      <ApplicationStateProvider store={store}>
        <Suspense fallback={null}>
          <PersistentFilter />
        </Suspense>
      </ApplicationStateProvider>
    </LocalDataSourceProvider>
  );
};

const instrumentsExtendedSchema = getSchema("instrumentsExtended");

export const QuickNumericFilters = () => (
  <QuickFiltersTemplate
    availableColumns={instrumentsExtendedSchema.columns}
    allowAddColumn={false}
    allowFind={false}
    quickFilterColumns={["lotSize", "price", "notional", "weight"]}
    vuuTable={instrumentsExtendedSchema.table}
  />
);
