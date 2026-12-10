import { useData } from "@vuu-ui/core";
import { getSchema } from "@vuu-ui/vuu-data-test";
import { FilterBar } from "@vuu-ui/vuu-filters";
import { Table, useTableConfig } from "@vuu-ui/vuu-table";
import {
  ColumnSetPanel,
  type ColumnSetsChangeHandler,
  type ColumnSetsState,
  ColumnSetTabs,
  DataSourceStats,
  getActiveColumnSetColumns,
  TableFooter,
  TableFooterTray,
  useColumnSetModel,
  useColumnSetsState,
} from "@vuu-ui/vuu-table-extras";
import type { ColumnDescriptor, TableConfig } from "@vuu-ui/vuu-table-types";
import { toColumnName } from "@vuu-ui/vuu-utils";
import { useCallback, useEffect, useMemo } from "react";

const schema = getSchema("Bonds");

const labels: Record<string, string> = {
  accruedInterest: "Accrued interest",
  amountOutstanding: "Amount outstanding",
  askPrice: "Ask price",
  askYield: "Ask yield",
  benchmark: "Benchmark",
  benchmarkSpread: "Benchmark spread",
  bidPrice: "Bid price",
  bidYield: "Bid yield",
  book: "Book",
  callable: "Callable",
  convexity: "Convexity",
  country: "Country",
  coupon: "Coupon",
  couponFrequency: "Coupon frequency",
  couponType: "Coupon type",
  currency: "Currency",
  description: "Description",
  desk: "Desk",
  dv01: "DV01",
  fitchRating: "Fitch rating",
  greenBond: "Green bond",
  industry: "Industry",
  isin: "ISIN",
  issueDate: "Issue date",
  issuer: "Issuer",
  lastPrice: "Last price",
  lastSize: "Last size",
  marketValue: "Market value",
  maturityDate: "Maturity",
  midPrice: "Mid price",
  midYield: "Mid yield",
  minPiece: "Min piece",
  modifiedDuration: "Mod. duration",
  moodysRating: "Moody's rating",
  oas: "OAS",
  pnl: "P&L",
  position: "Position",
  priceChange: "Change",
  sector: "Sector",
  seniority: "Seniority",
  spRating: "S&P rating",
  ticker: "Ticker",
  trader: "Trader",
  volume: "Volume",
  yearsToMaturity: "Years to maturity",
  zSpread: "Z-spread",
};

const decimals: Record<string, number> = {
  accruedInterest: 4,
  askPrice: 3,
  askYield: 3,
  bidPrice: 3,
  bidYield: 3,
  coupon: 3,
  convexity: 3,
  dv01: 4,
  lastPrice: 3,
  marketValue: 2,
  midPrice: 3,
  midYield: 3,
  modifiedDuration: 2,
  pnl: 2,
  priceChange: 3,
};

const bondColumns: ColumnDescriptor[] = schema.columns.map((column) => ({
  ...column,
  label: labels[column.name],
  ...(decimals[column.name] === undefined
    ? {}
    : {
        type: {
          name: "number",
          formatting: { decimals: decimals[column.name] },
        },
      }),
}));

const pricing = {
  columns: [
    "ticker",
    "issuer",
    "currency",
    "bidPrice",
    "askPrice",
    "midYield",
  ],
  quickFilterColumns: ["currency", "sector", "spRating"],
};

const columnSet = (
  name: string,
  columns: string[],
  quickFilterColumns: string[],
) => ({ name, columns, quickFilterColumns, savedColumns: columns });

const onePricingSet: ColumnSetsState = {
  activeColumnSet: "Pricing",
  columnSets: [
    columnSet("Pricing", pricing.columns, pricing.quickFilterColumns),
  ],
};

/** Pricing, with Benchmark spread added and Sector removed from its quick filters. */
const editedPricingSet: ColumnSetsState = {
  activeColumnSet: "Pricing",
  columnSets: [
    {
      name: "Pricing",
      columns: [...pricing.columns, "benchmarkSpread"],
      savedColumns: pricing.columns,
      quickFilterColumns: ["currency", "spRating"],
      savedQuickFilterColumns: pricing.quickFilterColumns,
    },
  ],
};

const severalSets: ColumnSetsState = {
  activeColumnSet: "Pricing",
  columnSets: [
    columnSet("Pricing", pricing.columns, pricing.quickFilterColumns),
    columnSet(
      "Risk",
      [
        "ticker",
        "issuer",
        "book",
        "position",
        "marketValue",
        "modifiedDuration",
        "dv01",
        "convexity",
        "pnl",
      ],
      ["book", "desk", "sector"],
    ),
    columnSet(
      "Reference",
      [
        "isin",
        "ticker",
        "issuer",
        "country",
        "sector",
        "seniority",
        "coupon",
        "maturityDate",
        "spRating",
        "moodysRating",
        "fitchRating",
      ],
      ["country", "sector", "seniority", "greenBond"],
    ),
    columnSet(
      "Trading",
      [
        "ticker",
        "issuer",
        "bidPrice",
        "askPrice",
        "lastPrice",
        "lastSize",
        "priceChange",
        "volume",
        "trader",
      ],
      ["trader", "currency"],
    ),
  ],
};

/** The sets of a table without quick filters save columns only. */
const severalSetsColumnsOnly: ColumnSetsState = {
  ...severalSets,
  columnSets: severalSets.columnSets.map(({ quickFilterColumns: _, ...set }) => set),
};

const NO_COLUMN_SETS: ColumnSetsState = { columnSets: [] };
const NO_QUICK_FILTERS: string[] = [];

interface BondsTemplateProps {
  defaultColumnSets?: ColumnSetsState;
  /** Begin a new column set as the example opens. */
  newColumnSet?: boolean;
  /** The table uses quick filters. Default true. */
  quickFilters?: boolean;
}

/**
 * The bonds grid, its column set tabs in the footer, and the ColumnSetPanel
 * beside it, where a context panel would show it.
 */
const BondsTemplate = ({
  defaultColumnSets = NO_COLUMN_SETS,
  newColumnSet = false,
  quickFilters = true,
}: BondsTemplateProps) => {
  const { VuuDataSource } = useData();

  const initialConfig = useMemo<TableConfig>(
    () => ({
      columns:
        getActiveColumnSetColumns(defaultColumnSets, bondColumns) ??
        bondColumns.filter(({ name }) => pricing.columns.includes(name)),
      rowSeparators: true,
      zebraStripes: true,
    }),
    [defaultColumnSets],
  );

  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: initialConfig.columns.map(toColumnName),
        table: schema.table,
      }),
    [VuuDataSource, initialConfig],
  );

  const { columnModel, onTableConfigChange, tableConfig } = useTableConfig({
    availableColumns: bondColumns,
    config: initialConfig,
    dataSource,
  });

  // The host persists column sets, e.g. in user settings
  const handleColumnSetsChange = useCallback<ColumnSetsChangeHandler>(
    (state, reason) => {
      console.log("[ColumnSets]", reason, state);
    },
    [],
  );

  const columnSetModel = useColumnSetModel({
    columnModel,
    defaultColumnSets,
    onChange: handleColumnSetsChange,
  });
  useColumnSetsState(columnSetModel);

  useEffect(() => {
    if (quickFilters && columnSetModel.quickFilterColumns === undefined) {
      columnSetModel.setQuickFilterColumns(pricing.quickFilterColumns);
    }
  }, [columnSetModel, quickFilters]);

  // As if New had been clicked, once the table has its data.
  useEffect(() => {
    if (newColumnSet) {
      const startNewColumnSet = () => columnSetModel.startNewColumnSet();
      if (dataSource.status === "subscribed") {
        startNewColumnSet();
      } else {
        dataSource.on("subscribed", startNewColumnSet);
        return () => dataSource.removeListener("subscribed", startNewColumnSet);
      }
    }
  }, [columnSetModel, dataSource, newColumnSet]);

  return (
    <div
      style={{
        display: "flex",
        height: "100%",
        width: "100%",
      }}
    >
      <div
        style={{
          display: "flex",
          flex: "1 1 auto",
          flexDirection: "column",
          minWidth: 0,
        }}
      >
        {quickFilters ? (
          <FilterBar
            QuickFilterProps={{
              onChangeQuickFilterColumns: (columns) =>
                columnSetModel.setQuickFilterColumns(columns),
              quickFilterColumns:
                columnSetModel.quickFilterColumns ?? NO_QUICK_FILTERS,
            }}
            columnDescriptors={bondColumns}
            onApplyFilter={(filter) => dataSource.setFilter?.(filter)}
            onClearFilter={() => dataSource.clearFilter?.()}
            variant="quick-filters-only"
            vuuTable={schema.table}
          />
        ) : null}
        <div style={{ flex: "1 1 auto", minHeight: 0 }}>
          <Table
            config={tableConfig}
            dataSource={dataSource}
            onConfigChange={onTableConfigChange}
          />
        </div>
        <TableFooter>
          <ColumnSetTabs columnSetModel={columnSetModel} />
          <TableFooterTray>
            <DataSourceStats dataSource={dataSource} />
          </TableFooterTray>
        </TableFooter>
      </div>
      <ColumnSetPanel
        columnSetModel={columnSetModel}
        quickFilters={quickFilters}
        style={{
          borderLeft: "1px solid var(--salt-separable-primary-borderColor)",
          flex: "0 0 400px",
        }}
      />
    </div>
  );
};

/**
 * No column set saved yet: the panel is the column picker, with its quick
 * filters, and 'Save as column set…'. The footer has no tabs.
 */
export const NoColumnSets = () => <BondsTemplate />;

/**
 * One column set, Pricing, named in the panel and as the only footer tab.
 * New begins another set; nothing is edited, so Save and Revert are
 * disabled.
 */
export const OneColumnSet = () => (
  <BondsTemplate defaultColumnSets={onePricingSet} />
);

/**
 * Pricing edited: a column added and a quick filter removed. Save keeps
 * the edits, Revert restores the set as saved.
 */
export const EditedColumnSet = () => (
  <BondsTemplate defaultColumnSets={editedPricingSet} />
);

/**
 * A new column set, begun with New: every column is in view and there are
 * no quick filters. The set needs a name to be saved; Cancel goes back to
 * Pricing.
 */
export const NewColumnSet = () => (
  <BondsTemplate defaultColumnSets={onePricingSet} newColumnSet />
);

/**
 * Several column sets, switched with the footer tabs or the dropdown in the
 * panel. The two stay in step.
 */
export const SeveralColumnSets = () => (
  <BondsTemplate defaultColumnSets={severalSets} />
);

/**
 * A table without quick filters: the panel has no Quick filters tab, and
 * column sets save columns only.
 */
export const WithoutQuickFilters = () => (
  <BondsTemplate
    defaultColumnSets={severalSetsColumnsOnly}
    quickFilters={false}
  />
);
