import {
  Button,
  FlowLayout,
  FormField,
  FormFieldHelperText,
  FormFieldLabel,
  Input,
  StackLayout,
  Text,
} from "@salt-ds/core";
import { getSchema } from "@vuu-ui/vuu-data-test";
import type { TableSchema } from "@vuu-ui/vuu-data-types";
import { dataRowFactory } from "@vuu-ui/vuu-table";
import type { DataRow } from "@vuu-ui/vuu-table-types";
import { TickingPrice, TickingPricePair } from "./ticking-price";
import { useData } from "@vuu-ui/core";
import { numericFormatter, Range } from "@vuu-ui/vuu-utils";
import { useEffect, useState } from "react";

const instrumentPrices = getSchema("instrumentPrices");
const priceColumns = ["ric", "description", "bid", "ask", "last"];

const formatPrice = numericFormatter({
  type: { name: "number", formatting: { decimals: 2, zeroPad: true } },
});

/** Displays one value, formatted. It re-renders whenever the value changes. */
const UpdatingValue = ({ value }: { value?: number }) => (
  <span style={{ fontVariantNumeric: "tabular-nums" }}>
    {formatPrice(value)}
  </span>
);

/**
 * The simplest example: a single price that updates as it ticks. The bid
 * from one instrumentPrices row is passed to a component that does nothing
 * but format it. useVuuRow, below, makes the Vuu subscription.
 */
export const SingleUpdatingPrice = () => {
  const row = useVuuRow(instrumentPrices, priceColumns);
  return (
    <div style={{ padding: "var(--salt-spacing-300)" }}>
      <UpdatingValue value={row?.bid as number} />
    </div>
  );
};

/**
 * Subscribes to one row of a Vuu table and returns it as a DataRow, whose
 * properties are the row's columns by name. The row is replaced on every
 * update from the server, so a component that renders a value from it
 * re-renders when that value ticks.
 *
 * DataRow also converts scaleddecimal values, which the server sends as
 * scaled integers ("1874200" for 187.42 as scaleddecimal4), into decimal
 * strings ("187.4200"), as the Table does.
 *
 * columns must not change between renders: declare them outside the
 * component.
 */
const useVuuRow = (schema: TableSchema, columns: string[], rowIndex = 0) => {
  const { VuuDataSource } = useData();
  const [row, setRow] = useState<DataRow>();

  useEffect(() => {
    const dataSource = new VuuDataSource({ columns, table: schema.table });
    const [createDataRow] = dataRowFactory(dataSource.columns, schema.columns);
    dataSource.subscribe(
      { range: Range(rowIndex, rowIndex + 1) },
      (message) => {
        if (message.type === "viewport-update" && message.rows?.length) {
          setRow(createDataRow(message.rows[0]));
        }
      },
    );
    return () => dataSource.unsubscribe();
  }, [VuuDataSource, columns, rowIndex, schema]);

  return row;
};

const instrumentsExtended = getSchema("instrumentsExtended");
const closePriceColumns = ["ric", "closePrice"];

const formatScaledDecimal4 = numericFormatter({
  serverDataType: "scaleddecimal4",
  type: { name: "number", formatting: { decimals: 4, zeroPad: true } },
});

/**
 * The simplest connection: no TickingPrice, no flash. closePrice is a
 * scaleddecimal4 column. useVuuRow gives it as a decimal string, which is
 * formatted as it is, never converted to a float. (The first rows of
 * instrumentsExtended hold edge case values, so this uses row 6.)
 */
export const PlainFormattedPrice = () => {
  const row = useVuuRow(instrumentsExtended, closePriceColumns, 6);
  const closePrice = formatScaledDecimal4(row?.closePrice);
  return (
    <StackLayout
      gap={2}
      style={{ padding: "var(--salt-spacing-300)", width: 280 }}
    >
      <Text>{row?.ric}</Text>
      <FormField readOnly>
        <FormFieldLabel>Close price</FormFieldLabel>
        <Input readOnly textAlign="right" value={closePrice} />
      </FormField>
    </StackLayout>
  );
};

/**
 * One ticking price. The value from the row is passed straight to
 * TickingPrice, which works out the direction of each move itself.
 * (In the local test data bid and ask tick, last does not.)
 */
export const TickingBid = () => {
  const row = useVuuRow(instrumentPrices, priceColumns);
  return (
    <StackLayout gap={1} style={{ padding: "var(--salt-spacing-300)" }}>
      <Text>{row?.ric}</Text>
      <TickingPrice price={row?.bid as number} style={{ fontSize: 32 }} />
    </StackLayout>
  );
};

/** Best bid and ask from the same subscription. */
export const TickingBidAsk = () => {
  const row = useVuuRow(instrumentPrices, priceColumns);
  return (
    <StackLayout gap={1} style={{ padding: "var(--salt-spacing-300)" }}>
      <Text>{row?.ric}</Text>
      <TickingPricePair
        ask={row?.ask as number}
        bid={row?.bid as number}
        style={{ fontSize: 32 }}
      />
    </StackLayout>
  );
};

/**
 * Prices from a Vuu subscription in a form. Within a FormField the
 * controls take the field's label and helper text.
 */
export const InFormField = () => {
  const row = useVuuRow(instrumentPrices, priceColumns);
  return (
    <StackLayout
      as="form"
      gap={2}
      style={{ padding: "var(--salt-spacing-300)", width: 360 }}
    >
      <FormField readOnly>
        <FormFieldLabel>Instrument</FormFieldLabel>
        <Input
          readOnly
          value={`${row?.ric ?? ""} · ${row?.description ?? ""}`}
        />
      </FormField>
      <FormField readOnly>
        <FormFieldLabel>Best bid / ask</FormFieldLabel>
        <TickingPricePair
          ask={row?.ask as number}
          bid={row?.bid as number}
          style={{ fontSize: 24 }}
        />
        <FormFieldHelperText>SIMUL instrumentPrices</FormFieldHelperText>
      </FormField>
      <FormField readOnly>
        <FormFieldLabel>Last</FormFieldLabel>
        <TickingPrice price={row?.last as number} />
      </FormField>
      <FlowLayout gap={2} style={{ flexWrap: "nowrap" }}>
        <FormField>
          <FormFieldLabel>Quantity</FormFieldLabel>
          <Input defaultValue="25,000" textAlign="right" />
        </FormField>
        <FormField>
          <FormFieldLabel>Limit price</FormFieldLabel>
          <Input textAlign="right" />
        </FormField>
      </FlowLayout>
      <FlowLayout gap={1} style={{ flexWrap: "nowrap" }}>
        <Button sentiment="positive" style={{ flex: 1 }}>
          Buy
        </Button>
        <Button sentiment="negative" style={{ flex: 1 }}>
          Sell
        </Button>
      </FlowLayout>
    </StackLayout>
  );
};
