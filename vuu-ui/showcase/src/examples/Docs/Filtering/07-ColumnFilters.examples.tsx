import { FormField, FormFieldLabel, Text } from "@salt-ds/core";
import type {
  ColumnFilterCommitHandler,
  Filter,
} from "@vuu-ui/vuu-filter-types";
import { ColumnFilter, InlineFilter } from "@vuu-ui/vuu-filters";
import { Table } from "@vuu-ui/vuu-table";
import { DataSourceProvider } from "@vuu-ui/vuu-utils";
import { useMemo, useState } from "react";
import {
  config,
  currency,
  price,
  supported,
  table,
  tradeDate,
  useInstruments,
} from "./sample-data";

export const OneFilterPerType = () => {
  const dataSource = useInstruments();
  const [message, setMessage] = useState("Nothing committed yet");

  const handleCommit: ColumnFilterCommitHandler = (column, op, value) =>
    setMessage(`${column.name} ${op} ${value}`);

  return (
    <DataSourceProvider dataSource={dataSource}>
      <div className="docs-filter-fields">
        <FormField>
          <FormFieldLabel>Currency</FormFieldLabel>
          <ColumnFilter
            column={currency}
            onCommit={handleCommit}
            table={table}
            variant="pick"
          />
        </FormField>
        <FormField>
          <FormFieldLabel>Price</FormFieldLabel>
          <ColumnFilter column={price} onCommit={handleCommit} />
        </FormField>
        <FormField>
          <FormFieldLabel>Trade date</FormFieldLabel>
          <ColumnFilter column={tradeDate} onCommit={handleCommit} />
        </FormField>
      </div>
      <Text aria-live="polite">{message}</Text>
    </DataSourceProvider>
  );
};

export const ChooseAnOperator = () => {
  const [message, setMessage] = useState("Nothing committed yet");

  return (
    <>
      <FormField style={{ width: 320 }}>
        <FormFieldLabel>Price</FormFieldLabel>
        <ColumnFilter
          column={price}
          defaultOperator=">"
          onCommit={(_column, op, value) =>
            setMessage(
              Array.isArray(value)
                ? `price ${op} ${value[0]} and ${value[1]}`
                : `price ${op} ${value}`,
            )
          }
          operators={["=", ">", "<", "between-inclusive"]}
          showOperatorPicker
        />
      </FormField>
      <Text aria-live="polite">{message}</Text>
    </>
  );
};

export const ToggleValues = () => {
  const dataSource = useInstruments();

  const handleCommit: ColumnFilterCommitHandler = (column, _op, value) => {
    if (value === "") {
      dataSource.clearFilter?.();
    } else {
      dataSource.setFilter?.({
        column: column.name,
        op: "=",
        value: value === "true",
      });
    }
  };

  return (
    <>
      <ColumnFilter
        column={supported}
        labels={["Supported", "Not supported"]}
        onCommit={handleCommit}
        values={[true, false]}
        variant="toggle"
      />
      <Table config={config} dataSource={dataSource} height={280} width={640} />
    </>
  );
};

export const FiltersUnderTheHeaders = () => {
  const dataSource = useInstruments();

  const inlineFilter = useMemo(
    () => (
      <InlineFilter
        onFilterApplied={(filter: Filter) => dataSource.setFilter?.(filter)}
        onFilterCleared={() => dataSource.clearFilter?.()}
        table={table}
      />
    ),
    [dataSource],
  );

  return (
    <DataSourceProvider dataSource={dataSource}>
      <Table
        config={config}
        customHeader={inlineFilter}
        dataSource={dataSource}
        height={340}
        width={640}
      />
    </DataSourceProvider>
  );
};
