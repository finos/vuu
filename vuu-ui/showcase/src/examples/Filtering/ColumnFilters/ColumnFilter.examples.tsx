import { Button, FormField, FormFieldLabel } from "@salt-ds/core";
import { useData } from "@vuu-ui/core";
import { getSchema } from "@vuu-ui/vuu-data-test";
import { TableSchemaTable } from "@vuu-ui/vuu-data-types";
import type {
  ColumnFilterChangeHandler,
  ColumnFilterCommitHandler,
  ColumnFilterValue,
  ColumnFilterOp,
  FilterContainerFilter,
} from "@vuu-ui/vuu-filter-types";
import {
  ColumnFilter,
  FilterContainer,
  ColumnFilterProps,
  FilterDisplay,
  FilterContainerProps,
  FilterContainerColumnFilter,
  FilterContainerColumnFilterProps,
  FilterAppliedHandler,
  FilterProvider,
  useSavedFilters,
} from "@vuu-ui/vuu-filters";
import { ColumnDescriptor } from "@vuu-ui/vuu-table-types";
import { useData } from "@vuu-ui/core";
import {
  DataSourceProvider,
  filterAsQuery,
  getColumnsByName,
} from "@vuu-ui/vuu-utils";
import { ReactNode, useCallback, useMemo, useState } from "react";
import {
  closePriceColumn,
  fxRateColumn,
  notionalColumn,
  sideColumn,
  tradeDateColumn,
  weightColumn,
} from "../instruments-extended-columns";

const instrumentsExtendedSchema = getSchema("instrumentsExtended");
const ordersSchema = getSchema("parentOrders");

const useCallbackRecorder = () => {
  const [records, setRecords] = useState<unknown[]>([]);
  const record = useCallback((...args: unknown[]) => {
    setRecords((current) => [...current, args]);
  }, []);
  const recorder = (
    <input
      hidden
      data-testid="callback-records"
      readOnly
      value={JSON.stringify(records)}
    />
  );
  return { record, recorder };
};

type ColumnFilterPassthroughProps = Partial<
  Pick<
    ColumnFilterProps,
    | "TypeaheadProps"
    | "onColumnFilterChange"
    | "onColumnRangeFilterChange"
    | "onCommit"
  >
>;

type FilterContainerPassthroughProps = Partial<
  Pick<FilterContainerProps, "onFilterApplied" | "onFilterCleared">
>;

type OperatorExampleProps = Pick<
  ColumnFilterProps,
  "InputProps" | "defaultOperator" | "operators" | "defaultValue"
> & {
  column?: ColumnDescriptor;
};

export const PriceFilterWithOperators = ({
  column = { name: "price", serverDataType: "double" },
  defaultValue = "",
  ...props
}: OperatorExampleProps) => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(
    () => new VuuDataSource({ table: instrumentsExtendedSchema.table }),
    [VuuDataSource],
  );
  const { record, recorder } = useCallbackRecorder();
  return (
    <DataSourceProvider dataSource={dataSource}>
      <ContainerTemplate>
        <FormField>
          <FormFieldLabel>
            {column.label ?? (column.name === "price" ? "Price" : column.name)}
          </FormFieldLabel>
          <ColumnFilter
            {...props}
            InputProps={{ placeholder: "Enter value", ...props.InputProps }}
            column={column}
            defaultValue={defaultValue}
            onCommit={(column, op, value) => record(column, op, value)}
            showOperatorPicker
            table={instrumentsExtendedSchema.table}
          />
        </FormField>
      </ContainerTemplate>
      {recorder}
    </DataSourceProvider>
  );
};

export const PriceFilterWithCustomOperators = () => (
  <PriceFilterWithOperators operators={["=", ">", "between-inclusive"]} />
);

export const ControlledPriceFilterWithOperators = () => {
  const [operator, setOperator] = useState<ColumnFilterOp>("=");
  const [value, setValue] = useState<ColumnFilterValue>("100");
  const { record, recorder } = useCallbackRecorder();
  return (
    <ContainerTemplate>
      <Button
        onClick={() => {
          setOperator("<");
          setValue("50");
        }}
      >
        Set less than
      </Button>
      <Button
        onClick={() => {
          setOperator("between");
          setValue(["10", "20"]);
        }}
      >
        Set range
      </Button>
      <ColumnFilter
        column={{ name: "price", serverDataType: "double" }}
        onColumnFilterChange={(value) =>
          setValue((current) =>
            Array.isArray(current) ? [`${value}`, current[1]] : value,
          )
        }
        onColumnRangeFilterChange={(value) =>
          setValue((current) =>
            Array.isArray(current) ? [current[0], `${value}`] : value,
          )
        }
        onCommit={(column, op, value) => {
          setValue(value);
          record(column, op, value);
        }}
        onOperatorChange={(_event, op) => setOperator(op)}
        operator={operator}
        operators={["=", "<", ">", "between"]}
        showOperatorPicker
        value={value}
      />
      {recorder}
    </ContainerTemplate>
  );
};

export const ContainerManagedPriceFilterWithOperators = ({
  filter: initialFilter,
  includeLotSize = false,
  operators = ["=", "!=", ">", ">=", "<", "<=", "between", "between-inclusive"],
}: Pick<FilterContainerProps, "filter"> &
  Pick<ColumnFilterProps, "operators"> & { includeLotSize?: boolean }) => {
  const [filter, setFilter] = useState(initialFilter);
  const { record, recorder } = useCallbackRecorder();
  return (
    <ContainerTemplate>
      <Button
        onClick={() => setFilter({ column: "price", op: "<=", value: 50 })}
      >
        Load less than
      </Button>
      <Button
        onClick={() =>
          setFilter({
            op: "and",
            filters: [
              { column: "price", op: ">=", value: 10 },
              { column: "price", op: "<=", value: 20 },
            ],
          })
        }
      >
        Load range
      </Button>
      <Button onClick={() => setFilter(undefined)}>Clear filter</Button>
      <FilterContainer
        filter={filter}
        onFilterApplied={(filter) => {
          setFilter(filter);
          record(filter);
        }}
        onFilterCleared={() => {
          setFilter(undefined);
          record("cleared");
        }}
      >
        <FormField>
          <FormFieldLabel>Price</FormFieldLabel>
          <FilterContainerColumnFilter
            column={{ name: "price", serverDataType: "double" }}
            operators={operators}
            showOperatorPicker
          />
        </FormField>
        {includeLotSize ? (
          <FormField>
            <FormFieldLabel>Lot size</FormFieldLabel>
            <FilterContainerColumnFilter
              column={{ name: "lotSize", serverDataType: "int" }}
            />
          </FormField>
        ) : null}
      </FilterContainer>
      <FilterDisplay filter={filter} />
      {recorder}
    </ContainerTemplate>
  );
};

const SavedPriceFilterContent = () => {
  const { currentFilter, setCurrentFilter, clearCurrentFilter } =
    useSavedFilters();
  return (
    <ContainerTemplate>
      <Button
        onClick={() =>
          setCurrentFilter({ column: "price", op: ">=", value: 100 })
        }
      >
        Load saved price
      </Button>
      <Button onClick={() => clearCurrentFilter()}>Clear saved price</Button>
      <FilterContainer
        filter={currentFilter.filter ?? undefined}
        onFilterApplied={(filter) => setCurrentFilter(filter)}
        onFilterCleared={() => clearCurrentFilter()}
      >
        <FilterContainerColumnFilter
          column={{ name: "price", serverDataType: "double" }}
          operators={["=", ">=", "between-inclusive"]}
          showOperatorPicker
        />
      </FilterContainer>
    </ContainerTemplate>
  );
};

export const SavedPriceFilterWithOperators = () => (
  <FilterProvider>
    <SavedPriceFilterContent />
  </FilterProvider>
);

const ContainerTemplate = ({
  children,
  flexDirection = "column",
  width = 330,
}: {
  children: ReactNode;
  flexDirection?: "column" | "row";
  width?: number;
}) => (
  <div
    style={{
      display: "flex",
      flexDirection,
      gap: 12,
      padding: 12,
      width,
    }}
  >
    {children}
  </div>
);

/** tags=data-consumer */
export const ControlledTextColumnFilter = ({
  TypeaheadProps,
  onColumnFilterChange,
  onCommit,
}: ColumnFilterPassthroughProps) => {
  const { VuuDataSource } = useData();
  const [value, setValue] = useState<ColumnFilterValue>("");
  const { record, recorder } = useCallbackRecorder();
  const dataSource = useMemo(() => {
    return new VuuDataSource({ table: instrumentsExtendedSchema.table });
  }, [VuuDataSource]);

  const handleCommit = useCallback<ColumnFilterCommitHandler>(
    (column, op, value) => {
      record(column, op, value);
      console.log(`commit ${value} ${column.name} ${op}`);
      setValue(value);
      onCommit?.(column, op, value);
    },
    [onCommit, record],
  );

  const handleColumnFilterChange = useCallback<ColumnFilterChangeHandler>(
    (value, column, op) => {
      record(value, column, op);
      console.log(`${value} ${column.name} ${op}`);
      setValue(value);
      onColumnFilterChange?.(value, column, op);
    },
    [onColumnFilterChange, record],
  );

  return (
    <DataSourceProvider dataSource={dataSource}>
      <ContainerTemplate>
        <FormField>
          <FormFieldLabel>BBG</FormFieldLabel>
          <ColumnFilter
            TypeaheadProps={TypeaheadProps}
            column={{ name: "bbg", serverDataType: "string" }}
            onColumnFilterChange={handleColumnFilterChange}
            onCommit={handleCommit}
            table={{ module: "SIMUL", table: "instrumentsExtended" }}
            value={value}
          />
        </FormField>
      </ContainerTemplate>
      {recorder}
    </DataSourceProvider>
  );
};

export const ShowSuggestionsWithNoTextInput = ({
  TypeaheadProps = { minCharacterCountToTriggerSuggestions: 0 },
  onColumnFilterChange,
  onCommit,
}: ColumnFilterPassthroughProps) => {
  return (
    <ControlledTextColumnFilter
      TypeaheadProps={TypeaheadProps}
      onColumnFilterChange={onColumnFilterChange}
      onCommit={onCommit}
    />
  );
};

/** tags=data-consumer */
export const ControlledTextColumnFilterPopulated = () => {
  const { VuuDataSource } = useData();
  const [value, setValue] = useState<ColumnFilterValue>("AAOP.N");
  const dataSource = useMemo(() => {
    return new VuuDataSource({ table: instrumentsExtendedSchema.table });
  }, [VuuDataSource]);
  const { record, recorder } = useCallbackRecorder();

  const handleCommit = useCallback<ColumnFilterCommitHandler>(
    (_column, _operator, value) => {
      setValue(value);
    },
    [],
  );

  return (
    <DataSourceProvider dataSource={dataSource}>
      <div style={{ display: "flex", gap: 5 }}>
        <Button onClick={() => setValue("AAOQ.OQ")}>AAOQ.OQ</Button>
        <Button onClick={() => setValue("AAOU.MI")}>AAOU.MI</Button>
      </div>
      <FormField>
        <FormFieldLabel>RIC</FormFieldLabel>
        <ColumnFilter
          column={{ name: "ric", serverDataType: "string" }}
          onColumnFilterChange={setValue}
          onCommit={handleCommit}
          table={{ module: "SIMUL", table: "instrumentsExtended" }}
          value={value}
        />
      </FormField>
    </DataSourceProvider>
  );
};

export const UnControlledTextColumnFilter = ({
  onColumnFilterChange,
  onCommit,
}: ColumnFilterPassthroughProps) => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(() => {
    return new VuuDataSource({ table: instrumentsExtendedSchema.table });
  }, [VuuDataSource]);
  const { record, recorder } = useCallbackRecorder();

  const handleColumnFilterChange = useCallback<ColumnFilterChangeHandler>(
    (value, column, op) => {
      record(value, column, op);
      console.log(
        `[ColumnFilter.examples] handleColumnFilterChange ${column.name} ${value}`,
      );
      onColumnFilterChange?.(value, column, op);
    },
    [onColumnFilterChange, record],
  );
  const handleCommit = useCallback<ColumnFilterCommitHandler>(
    (column, op, value) => {
      record(column, op, value);
      console.log(
        `[ColumnFilter.examples] handleCommit ${column.name} ${value}`,
      );
      onCommit?.(column, op, value);
    },
    [onCommit, record],
  );

  return (
    <DataSourceProvider dataSource={dataSource}>
      <ContainerTemplate>
        <FormField>
          <FormFieldLabel>BBG</FormFieldLabel>
          <ColumnFilter
            column={{ name: "bbg", serverDataType: "string" }}
            onColumnFilterChange={handleColumnFilterChange}
            onCommit={handleCommit}
            table={{ module: "SIMUL", table: "instrumentsExtended" }}
            defaultValue=""
          />
        </FormField>
      </ContainerTemplate>
      {recorder}
    </DataSourceProvider>
  );
};

export const UnControlledNumericColumnFilter = ({
  defaultValue = "",
  onColumnFilterChange,
  onCommit,
}: ColumnFilterPassthroughProps & { defaultValue?: string }) => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(() => {
    return new VuuDataSource({ table: instrumentsExtendedSchema.table });
  }, [VuuDataSource]);
  const { record, recorder } = useCallbackRecorder();

  const handleColumnFilterChange = useCallback<ColumnFilterChangeHandler>(
    (value, column, op) => {
      record(value, column, op);
      console.log(
        `[ColumnFilter.examples] handleColumnFilterChange ${column.name} ${value}`,
      );
      onColumnFilterChange?.(value, column, op);
    },
    [onColumnFilterChange, record],
  );
  const handleCommit = useCallback<ColumnFilterCommitHandler>(
    (column, op, value) => {
      record(column, op, value);
      console.log(`[ColumnFilter.examples] commit ${column.name} ${value}`);
      onCommit?.(column, op, value);
    },
    [onCommit, record],
  );

  return (
    <DataSourceProvider dataSource={dataSource}>
      <ContainerTemplate>
        <FormField>
          <FormFieldLabel>Price</FormFieldLabel>
          <ColumnFilter
            column={{ name: "price", serverDataType: "double" }}
            onColumnFilterChange={handleColumnFilterChange}
            onCommit={handleCommit}
            defaultValue={defaultValue}
          />
        </FormField>
      </ContainerTemplate>
      {recorder}
    </DataSourceProvider>
  );
};
export const UnControlledNumericColumnFilterBetween = () => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(() => {
    return new VuuDataSource({ table: instrumentsExtendedSchema.table });
  }, [VuuDataSource]);

  const handleColumnFilterChange = useCallback<ColumnFilterChangeHandler>(
    (value, column) => {
      console.log(`handleColumnFilterChange ${column.name} ${value}`);
    },
    [],
  );
  const handleColumnRangeFilterChange = useCallback<ColumnFilterChangeHandler>(
    (value, column) => {
      console.log(`handleColumnFilterChange ${column.name} ${value}`);
    },
    [],
  );
  const handleCommit = useCallback<ColumnFilterCommitHandler>(
    (column, operator, value) => {
      console.log(`commit ${column.name} ${value}`);
    },
    [],
  );

  return (
    <DataSourceProvider dataSource={dataSource}>
      <ContainerTemplate>
        <FormField>
          <FormFieldLabel>Price</FormFieldLabel>
          <ColumnFilter
            column={{ name: "price", serverDataType: "double" }}
            defaultValue={["", ""]}
            onColumnFilterChange={handleColumnFilterChange}
            onColumnRangeFilterChange={handleColumnRangeFilterChange}
            onCommit={handleCommit}
            operator="between"
          />
        </FormField>
      </ContainerTemplate>
    </DataSourceProvider>
  );
};

export const ControlledNumericRangeFilter = () => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(() => {
    return new VuuDataSource({ table: instrumentsExtendedSchema.table });
  }, [VuuDataSource]);
  const [value, setValue] = useState<[string, string]>(["35", "45.3"]);

  const handleColumnFilterChange = useCallback<ColumnFilterChangeHandler>(
    (value, column) => {
      console.log(`handleColumnFilterChange ${column.name} ${value}`);
      setValue(([, v2]) => [`${value}`, v2]);
    },
    [],
  );
  const handleColumnRangeFilterChange = useCallback<ColumnFilterChangeHandler>(
    (value, column) => {
      console.log(`handleColumnFilterChange ${column.name} ${value}`);
      setValue(([v1]) => [v1, `${value}`]);
    },
    [],
  );
  const handleCommit = useCallback<ColumnFilterCommitHandler>(
    (column, operator, value) => {
      if (Array.isArray(value)) {
        console.log(`commit ${column.name} ['${value[0]}':'${value[1]}']`);
      }
    },
    [],
  );

  return (
    <DataSourceProvider dataSource={dataSource}>
      <ContainerTemplate>
        <div style={{ display: "flex", gap: 5 }}>
          <Button
            onClick={() => setValue(["10.96", "20.12"])}
          >{`[10.96, 20.12]`}</Button>
          <Button
            onClick={() => setValue(["100", "200"])}
          >{`[100, 200]`}</Button>
        </div>

        <FormField>
          <FormFieldLabel>Price</FormFieldLabel>
          <ColumnFilter
            column={{ name: "price", serverDataType: "double" }}
            onColumnFilterChange={handleColumnFilterChange}
            onColumnRangeFilterChange={handleColumnRangeFilterChange}
            onCommit={handleCommit}
            operator="between"
            value={value}
          />
        </FormField>
      </ContainerTemplate>
    </DataSourceProvider>
  );
};
const timeColumn: ColumnDescriptor = {
  name: "vuuCreatedTimestamp",
  serverDataType: "long",
  type: "time",
};

const timeColumnMilliseconds: ColumnDescriptor = {
  name: "vuuCreatedTimestamp",
  serverDataType: "long",
  type: { name: "time", formatting: { pattern: { time: "hh:mm:ss.ms" } } },
};

export const ControlledTimeRangeFilter = ({
  column = timeColumn,
  onColumnFilterChange,
  onColumnRangeFilterChange,
  onCommit,
  value: valueProp = ["00:00:00", "23:59:59"],
}: ColumnFilterPassthroughProps & {
  column?: ColumnDescriptor;
  value?: [string, string];
}) => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(() => {
    return new VuuDataSource({ table: instrumentsExtendedSchema.table });
  }, [VuuDataSource]);
  const [value, setValue] = useState<[string, string]>(valueProp);
  const { record, recorder } = useCallbackRecorder();

  const handleColumnFilterChange = useCallback<ColumnFilterChangeHandler>(
    (value, column, op) => {
      record(value, column, op);
      console.log(
        `[ColumnFilter.examples] handleColumnFilterChange ${column.name} ${value}`,
      );
      setValue(([, v2]) => [`${value}`, v2]);
      onColumnFilterChange?.(value, column, op);
    },
    [onColumnFilterChange, record],
  );
  const handleColumnRangeFilterChange = useCallback<ColumnFilterChangeHandler>(
    (value, column, op) => {
      record(value, column, op);
      console.log(
        `[ColumnFilter.examples]  handleColumnFilterChange ${column.name} ${value}`,
      );
      setValue(([v1]) => [v1, `${value}`]);
      onColumnRangeFilterChange?.(value, column, op);
    },
    [onColumnRangeFilterChange, record],
  );
  const handleCommit = useCallback<ColumnFilterCommitHandler>(
    (column, op, value) => {
      record(column, op, value);
      if (Array.isArray(value)) {
        console.log(`commit ${column.name} ['${value[0]}':'${value[1]}']`);
        onCommit?.(column, op, value);
      }
    },
    [onCommit, record],
  );

  return (
    <DataSourceProvider dataSource={dataSource}>
      <ContainerTemplate>
        <FormField>
          <FormFieldLabel>Price</FormFieldLabel>
          <ColumnFilter
            column={column}
            onColumnFilterChange={handleColumnFilterChange}
            onColumnRangeFilterChange={handleColumnRangeFilterChange}
            onCommit={handleCommit}
            operator="between"
            value={value}
          />
        </FormField>
      </ContainerTemplate>
      {recorder}
    </DataSourceProvider>
  );
};

export const ControlledTimeRangeFilterMilliseconds = (
  props: ColumnFilterPassthroughProps & { value?: [string, string] },
) => (
  <ControlledTimeRangeFilter
    {...props}
    column={timeColumnMilliseconds}
    value={props.value ?? ["00:00:00.000", "23:59:59.999"]}
  />
);

export const ControlledToggleFilter = ({
  labels,
}: Pick<ColumnFilterProps, "labels">) => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(() => {
    return new VuuDataSource({ table: ordersSchema.table });
  }, [VuuDataSource]);
  const [value, setValue] = useState<ColumnFilterValue>("all");

  const handleCommit = useCallback<ColumnFilterCommitHandler>(
    (_column, _operator, value) => {
      setValue(value);
      console.log();
    },
    [],
  );

  return (
    <DataSourceProvider dataSource={dataSource}>
      <ContainerTemplate>
        <FormField>
          <FormFieldLabel>Side</FormFieldLabel>
          <ColumnFilter
            TypeaheadProps={{ minCharacterCountToTriggerSuggestions: 0 }}
            column={{
              name: "side",
              serverDataType: "string",
            }}
            labels={labels}
            onColumnFilterChange={setValue}
            onCommit={handleCommit}
            table={ordersSchema.table}
            value={value}
            values={["BUY", "SELL"]}
            variant="toggle"
          />
        </FormField>
      </ContainerTemplate>
    </DataSourceProvider>
  );
};

export const ControlledToggleFilterWithLabels = () => (
  <ControlledToggleFilter labels={["Long", "Short"]} />
);

export const ContainerManagedTextColumnFilter = ({
  onFilterApplied,
  onFilterCleared,
}: FilterContainerPassthroughProps) => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(() => {
    return new VuuDataSource({ table: instrumentsExtendedSchema.table });
  }, [VuuDataSource]);
  const { record, recorder } = useCallbackRecorder();

  const handleFilterApplied = useCallback<
    FilterAppliedHandler<FilterContainerFilter>
  >(
    (filter) => {
      record(filter);
      console.log(
        `[ColumnFilter.examples] filterApplied ${JSON.stringify(filter)}`,
      );
      onFilterApplied?.(filter);
    },
    [onFilterApplied, record],
  );

  const handleFilterCleared = useCallback(() => {
    record("filter cleared");
    console.log("[ColumnFilter.examples] filterCleared");
    onFilterCleared?.();
  }, [onFilterCleared, record]);

  return (
    <DataSourceProvider dataSource={dataSource}>
      <ContainerTemplate>
        <FilterContainer
          onFilterApplied={handleFilterApplied}
          onFilterCleared={handleFilterCleared}
        >
          <FormField>
            <FormFieldLabel>BBG</FormFieldLabel>
            <FilterContainerColumnFilter
              column={{ name: "bbg", serverDataType: "string" }}
              table={{ module: "SIMUL", table: "instrumentsExtended" }}
              defaultValue=""
            />
          </FormField>
        </FilterContainer>
      </ContainerTemplate>
      {recorder}
    </DataSourceProvider>
  );
};

/** tags=data-consumer */
export const ContainerManagedTextColumnFilterLoadOnFocus = ({
  onFilterApplied,
  onFilterCleared,
}: FilterContainerPassthroughProps) => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(() => {
    const ds = new VuuDataSource({ table: ordersSchema.table });
    ds.subscribe({ columns: ["side"] }, (msg) => {
      console.log(JSON.stringify(msg));
    });
    return ds;
  }, [VuuDataSource]);

  const handleFilterApplied = useCallback<
    FilterAppliedHandler<FilterContainerFilter>
  >(
    (filter) => {
      console.log(
        `[ColumnFilter.examples] filterApplied ${JSON.stringify(filter)}`,
      );
      onFilterApplied?.(filter);
    },
    [onFilterApplied],
  );

  const handleFilterCleared = useCallback(() => {
    console.log("[ColumnFilter.examples] filterCleared");
    onFilterCleared?.();
  }, [onFilterCleared]);

  return (
    <DataSourceProvider dataSource={dataSource}>
      <ContainerTemplate>
        <FilterContainer
          onFilterApplied={handleFilterApplied}
          onFilterCleared={handleFilterCleared}
        >
          <FormField>
            <FormFieldLabel>Side</FormFieldLabel>
            <FilterContainerColumnFilter
              TypeaheadProps={{ minCharacterCountToTriggerSuggestions: 0 }}
              column={{ name: "side", serverDataType: "string" }}
              table={{ module: "SIMUL", table: "parentOrders" }}
              defaultValue=""
            />
          </FormField>
        </FilterContainer>
      </ContainerTemplate>
    </DataSourceProvider>
  );
};

export const ContainerManagedNumericColumnFilter = ({
  column = { name: "lotSize", serverDataType: "int" },
  filter: filterProp,
  label = "Lot size",
  onFilterApplied,
  onFilterCleared,
  showQuery = false,
}: FilterContainerPassthroughProps &
  Pick<FilterContainerProps, "filter"> & {
    column?: ColumnDescriptor;
    label?: string;
    /** Show the Vuu filter query created from the filter */
    showQuery?: boolean;
  }) => {
  const { VuuDataSource } = useData();
  const [filter, setFilter] = useState<FilterContainerFilter | undefined>(
    filterProp,
  );
  const { record, recorder } = useCallbackRecorder();
  const handleFilterApplied = useCallback<
    FilterAppliedHandler<FilterContainerFilter>
  >(
    (filter) => {
      record(filter);
      console.log(
        `[ColumnFilter.examples] filterApplied ${JSON.stringify(filter)}`,
      );
      setFilter(filter);
      onFilterApplied?.(filter);
    },
    [onFilterApplied, record],
  );

  const handleFilterCleared = useCallback(() => {
    record("filter cleared");
    console.log("[ColumnFilter.examples] filterCleared");
    setFilter(undefined);
    onFilterCleared?.();
  }, [onFilterCleared, record]);

  const dataSource = useMemo(() => {
    return new VuuDataSource({ table: instrumentsExtendedSchema.table });
  }, [VuuDataSource]);

  return (
    <DataSourceProvider dataSource={dataSource}>
      <ContainerTemplate flexDirection="row" width={700}>
        <FilterContainer
          filter={filter}
          onFilterCleared={handleFilterCleared}
          onFilterApplied={handleFilterApplied}
        >
          <FormField>
            <FormFieldLabel>{label}</FormFieldLabel>
            <FilterContainerColumnFilter
              column={column}
              table={{ module: "SIMUL", table: "instrumentsExtended" }}
            />
          </FormField>
        </FilterContainer>
        <FilterDisplay columns={[column]} filter={filter} />
      </ContainerTemplate>
      {showQuery ? (
        <pre data-testid="vuu-filter-query">
          {filter
            ? filterAsQuery(filter, {
                columnsByName: getColumnsByName([column]),
              })
            : ""}
        </pre>
      ) : null}
      {recorder}
    </DataSourceProvider>
  );
};

/**
 * FX rate is a scaleddecimal6, displayed with 2 decimal places. A value entered
 * with 2 decimals matches every value that displays as that value.
 */
export const ContainerManagedScaledDecimalColumnFilter = ({
  column = fxRateColumn,
  filter,
}: Pick<FilterContainerProps, "filter"> & { column?: ColumnDescriptor }) => (
  <ContainerManagedNumericColumnFilter
    column={column}
    filter={filter}
    label={`${column.label} (${column.serverDataType})`}
    showQuery
  />
);

export const ContainerManagedScaledDecimalColumnFilterWithFilter = () => (
  <ContainerManagedScaledDecimalColumnFilter
    filter={{
      column: "fxRate",
      op: "=",
      value: "1.23",
      extendedOptions: {
        type: "ScaledDecimal",
        scale: 6,
        decimals: 2,
        roundingRule: "round",
      },
    }}
  />
);

/** scaleddecimal2, displayed with every decimal place, matched exactly */
export const ContainerManagedScaledDecimal2ColumnFilter = () => (
  <ContainerManagedScaledDecimalColumnFilter column={notionalColumn} />
);

/** scaleddecimal4, displayed with 2 decimal places */
export const ContainerManagedScaledDecimal4ColumnFilter = () => (
  <ContainerManagedScaledDecimalColumnFilter column={closePriceColumn} />
);

/** scaleddecimal8, displayed with 4 decimal places */
export const ContainerManagedScaledDecimal8ColumnFilter = () => (
  <ContainerManagedScaledDecimalColumnFilter column={weightColumn} />
);

/** A char column, filtered with a toggle */
export const ContainerManagedCharToggleFilter = () => {
  const { VuuDataSource } = useData();
  const [filter, setFilter] = useState<FilterContainerFilter | undefined>();
  const { record, recorder } = useCallbackRecorder();
  const dataSource = useMemo(
    () => new VuuDataSource({ table: instrumentsExtendedSchema.table }),
    [VuuDataSource],
  );
  return (
    <DataSourceProvider dataSource={dataSource}>
      <ContainerTemplate flexDirection="row" width={700}>
        <FilterContainer
          filter={filter}
          onFilterApplied={(filter) => {
            record(filter);
            setFilter(filter);
          }}
          onFilterCleared={() => {
            record("filter cleared");
            setFilter(undefined);
          }}
        >
          <FormField>
            <FormFieldLabel>Side (char)</FormFieldLabel>
            <FilterContainerColumnFilter
              column={sideColumn}
              labels={["Buy", "Sell"]}
              values={["B", "S"]}
              variant="toggle"
            />
          </FormField>
        </FilterContainer>
        <FilterDisplay columns={[sideColumn]} filter={filter} />
      </ContainerTemplate>
      {recorder}
    </DataSourceProvider>
  );
};

/** An epochtimestamp column displaying a date */
export const ContainerManagedDateColumnFilter = () => (
  <ContainerManagedNumericColumnFilter
    column={tradeDateColumn}
    label="Trade date (epochtimestamp)"
    showQuery
  />
);

export const ContainerManagedNumericColumnFilterWithFilter = () => (
  <ContainerManagedNumericColumnFilter
    filter={{ column: "lotSize", op: "=", value: 100 }}
  />
);

export const ContainerManagedNumericRangeFilter = ({
  filter: filterProp,
}: Pick<FilterContainerProps, "filter">) => {
  const { VuuDataSource } = useData();
  const [filter, setFilter] = useState<FilterContainerFilter | undefined>(
    filterProp,
  );
  const clearFilter = () => setFilter(undefined);

  const dataSource = useMemo(() => {
    return new VuuDataSource({ table: instrumentsExtendedSchema.table });
  }, [VuuDataSource]);

  const handleColumnFilterChange = useCallback<ColumnFilterChangeHandler>(
    (value, column) => {
      console.log(`commit ${column.name} ${value}`);
    },
    [],
  );

  return (
    <DataSourceProvider dataSource={dataSource}>
      <ContainerTemplate flexDirection="row" width={700}>
        <FilterContainer
          filter={filter}
          onFilterCleared={clearFilter}
          onFilterApplied={setFilter}
        >
          <FormField>
            <FormFieldLabel>Lot Size</FormFieldLabel>
            <FilterContainerColumnFilter
              column={{ name: "lotSize", serverDataType: "int" }}
              onColumnFilterChange={handleColumnFilterChange}
              operator="between"
              table={{ module: "SIMUL", table: "instrumentsExtended" }}
            />
          </FormField>
        </FilterContainer>
        <FilterDisplay filter={filter} />
      </ContainerTemplate>
    </DataSourceProvider>
  );
};

export const ContainerManagedNumericRangeFilterWithFilter = () => (
  <ContainerManagedNumericRangeFilter
    filter={{
      op: "and",
      filters: [
        { column: "lotSize", op: ">", value: 100 },
        { column: "lotSize", op: "<", value: 200 },
      ],
    }}
  />
);

export const ContainerManagedToggleFilter = ({
  filter: filterProp,
  labels,
}: Pick<FilterContainerProps, "filter"> &
  Pick<FilterContainerColumnFilterProps, "labels">) => {
  const { VuuDataSource } = useData();
  const [filter, setFilter] = useState<FilterContainerFilter | undefined>(
    filterProp,
  );
  const clearFilter = () => setFilter(undefined);

  const dataSource = useMemo(() => {
    return new VuuDataSource({ table: ordersSchema.table });
  }, [VuuDataSource]);

  const column: ColumnDescriptor = {
    label: "Side",
    name: "side",
    serverDataType: "string",
  };

  return (
    <DataSourceProvider dataSource={dataSource}>
      <ContainerTemplate flexDirection="row" width={700}>
        <FilterContainer
          filter={filter}
          onFilterCleared={clearFilter}
          onFilterApplied={setFilter}
        >
          <FormField>
            <FormFieldLabel>Side</FormFieldLabel>
            <FilterContainerColumnFilter
              column={column}
              labels={labels}
              table={{ module: "SIMUL", table: "parentOrders" }}
              values={["BUY", "SELL"]}
              variant="toggle"
            />
          </FormField>
        </FilterContainer>
        <FilterDisplay columns={[column]} filter={filter} />
      </ContainerTemplate>
    </DataSourceProvider>
  );
};

export const ContainerManagedToggleFilterWithFilter = () => (
  <ContainerManagedToggleFilter
    filter={{ column: "side", op: "=", value: "BUY" }}
  />
);

export const ContainerManagedToggleFilterWithLabels = () => (
  <ContainerManagedToggleFilter labels={["Long", "Short"]} />
);

export const ContainerManagedToggleFilterWithLabelsAndFilter = () => (
  <ContainerManagedToggleFilter
    filter={{ column: "side", op: "=", value: "SELL" }}
    labels={["Long", "Short"]}
  />
);

export const ContainerManagedBooleanToggleFilter = ({
  filter: filterProp,
  labels,
  values,
}: Pick<FilterContainerProps, "filter"> &
  Pick<FilterContainerColumnFilterProps, "labels" | "values">) => {
  const { VuuDataSource } = useData();
  const [filter, setFilter] = useState<FilterContainerFilter | undefined>(
    filterProp,
  );
  const { record, recorder } = useCallbackRecorder();

  const handleFilterApplied = useCallback<
    FilterAppliedHandler<FilterContainerFilter>
  >(
    (filter) => {
      record(filter);
      setFilter(filter);
    },
    [record],
  );

  const handleFilterCleared = useCallback(() => {
    record("filter cleared");
    setFilter(undefined);
  }, [record]);

  const dataSource = useMemo(() => {
    return new VuuDataSource({ table: instrumentsExtendedSchema.table });
  }, [VuuDataSource]);

  const column: ColumnDescriptor = {
    label: "Supported",
    name: "supported",
    serverDataType: "boolean",
  };

  return (
    <DataSourceProvider dataSource={dataSource}>
      <ContainerTemplate flexDirection="row" width={700}>
        <FilterContainer
          filter={filter}
          onFilterCleared={handleFilterCleared}
          onFilterApplied={handleFilterApplied}
        >
          <FormField>
            <FormFieldLabel>Supported</FormFieldLabel>
            <FilterContainerColumnFilter
              column={column}
              labels={labels}
              table={{ module: "SIMUL", table: "instrumentsExtended" }}
              values={values}
              variant="toggle"
            />
          </FormField>
        </FilterContainer>
        <FilterDisplay columns={[column]} filter={filter} />
      </ContainerTemplate>
      {recorder}
    </DataSourceProvider>
  );
};

export const ContainerManagedBooleanToggleFilterWithLabels = () => (
  <ContainerManagedBooleanToggleFilter
    labels={["Yes", "No"]}
    values={[true, false]}
  />
);

export const ContainerManagedBooleanToggleFilterWithFilter = () => (
  <ContainerManagedBooleanToggleFilter
    filter={{ column: "supported", op: "=", value: false }}
  />
);

const createdTimeColumn: ColumnDescriptor = {
  name: "vuuCreatedTime",
  serverDataType: "long",
  type: "time",
};

const createdTimeColumnMilliseconds: ColumnDescriptor = {
  name: "vuuCreatedTime",
  serverDataType: "long",
  type: { name: "time", formatting: { pattern: { time: "hh:mm:ss.ms" } } },
};

export const ContainerManagedBetweenColumnTimeFilter = ({
  column = createdTimeColumn,
  filter: filterProp,
  op = "between",
}: {
  column?: ColumnDescriptor;
  filter?: FilterContainerFilter;
  op?: "between" | "between-inclusive";
}) => {
  const { VuuDataSource } = useData();
  const [filter, setFilter] = useState<FilterContainerFilter | undefined>(
    filterProp,
  );
  const { record, recorder } = useCallbackRecorder();
  const handleFilterApplied = useCallback<
    FilterAppliedHandler<FilterContainerFilter>
  >(
    (filter) => {
      record(filter, filterAsQuery(filter));
      setFilter(filter);
    },
    [record],
  );
  const clearFilter = useCallback(() => {
    record("filter cleared");
    setFilter(undefined);
  }, [record]);

  const dataSource = useMemo(() => {
    return new VuuDataSource({ table: instrumentsExtendedSchema.table });
  }, [VuuDataSource]);

  const handleColumnFilterChange = useCallback<ColumnFilterChangeHandler>(
    (value, column) => {
      console.log(`commit ${column.name} ${value}`);
    },
    [],
  );

  return (
    <DataSourceProvider dataSource={dataSource}>
      <ContainerTemplate flexDirection="row" width={700}>
        <FilterContainer
          filter={filter}
          onFilterCleared={clearFilter}
          onFilterApplied={handleFilterApplied}
        >
          <FormField>
            <FormFieldLabel>Created time</FormFieldLabel>
            <FilterContainerColumnFilter
              column={column}
              extendedFilterOptions={{ date: "today", type: "TimeString" }}
              onColumnFilterChange={handleColumnFilterChange}
              operator={op}
              table={{ module: "SIMUL", table: "instrumentsExtended" }}
            />
          </FormField>
        </FilterContainer>
        <FilterDisplay filter={filter} />
      </ContainerTemplate>
      {recorder}
    </DataSourceProvider>
  );
};

export const ContainerManagedBetweenColumnTimeFilterWithFilter = () => (
  <ContainerManagedBetweenColumnTimeFilter
    filter={{
      op: "and",
      filters: [
        {
          column: "vuuCreatedTime",
          op: ">=",
          value: "12:00:00",
          extendedOptions: { date: "today", type: "TimeString" },
        },
        {
          column: "vuuCreatedTime",
          op: "<=",
          value: "13:00:00",
          extendedOptions: { date: "today", type: "TimeString" },
        },
      ],
    }}
  />
);

export const ContainerManagedBetweenInclusiveColumnTimeFilter = () => (
  <ContainerManagedBetweenColumnTimeFilter op="between-inclusive" />
);

export const ContainerManagedTimeRangeFilterMilliseconds = ({
  filter,
}: {
  filter?: FilterContainerFilter;
}) => (
  <ContainerManagedBetweenColumnTimeFilter
    column={createdTimeColumnMilliseconds}
    filter={filter}
  />
);

export const ContainerManagedTimeRangeFilterMillisecondsWithFilter = () => (
  <ContainerManagedTimeRangeFilterMilliseconds
    filter={{
      op: "and",
      filters: [
        {
          column: "vuuCreatedTime",
          op: ">=",
          value: "12:00:00.250",
          extendedOptions: { date: "today", type: "TimeString" },
        },
        {
          column: "vuuCreatedTime",
          op: "<=",
          value: "13:00:00.750",
          extendedOptions: { date: "today", type: "TimeString" },
        },
      ],
    }}
  />
);

export const ContainerManagedMultipleColumnFilters = () => {
  const { VuuDataSource } = useData();
  const [filter, setFilter] = useState<FilterContainerFilter | undefined>(
    undefined,
  );
  const clearFilter = () => setFilter(undefined);
  const dataSource = useMemo(() => {
    return new VuuDataSource({ table: instrumentsExtendedSchema.table });
  }, [VuuDataSource]);

  const table = useMemo<TableSchemaTable>(
    () => ({ module: "SIMUL", table: "instrumentsExtended" }),
    [],
  );

  if (filter) {
    console.log(filterAsQuery(filter));
  }

  return (
    <DataSourceProvider dataSource={dataSource}>
      <ContainerTemplate flexDirection="row" width={700}>
        <FilterContainer
          onFilterCleared={clearFilter}
          onFilterApplied={setFilter}
        >
          <FormField>
            <FormFieldLabel>BBG</FormFieldLabel>
            <FilterContainerColumnFilter
              column={{ name: "bbg", serverDataType: "string" }}
              table={table}
            />
          </FormField>
          <FormField>
            <FormFieldLabel>Currency</FormFieldLabel>
            <FilterContainerColumnFilter
              column={{ name: "currency", serverDataType: "string" }}
              table={table}
            />
          </FormField>
          <FormField>
            <FormFieldLabel>Exchange</FormFieldLabel>
            <FilterContainerColumnFilter
              column={{ name: "exchange", serverDataType: "string" }}
              table={table}
            />
          </FormField>
          <FormField>
            <FormFieldLabel>Price (filter set as numeric)</FormFieldLabel>
            <FilterContainerColumnFilter
              column={{ name: "price", serverDataType: "double" }}
              operator="="
            />
          </FormField>
          <FormField>
            <FormFieldLabel>
              Price (filter set as string, with typeahead)
            </FormFieldLabel>
            <FilterContainerColumnFilter
              column={{ name: "price", serverDataType: "string" }}
              table={table}
              operator="="
            />
          </FormField>
          <FormField>
            <FormFieldLabel>
              Price (filter set as string, without typeahead)
            </FormFieldLabel>
            <FilterContainerColumnFilter
              column={{
                name: "price",
                serverDataType: "string",
                type: "decimal",
              }}
              table={table}
              operator="="
            />
          </FormField>
          <FormField>
            <FormFieldLabel>Price Range</FormFieldLabel>
            <FilterContainerColumnFilter
              column={{ name: "price", serverDataType: "double" }}
              operator="between"
            />
          </FormField>
        </FilterContainer>
        <FilterDisplay filter={filter} />
      </ContainerTemplate>
    </DataSourceProvider>
  );
};
