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
import type { DataSourceRow } from "@vuu-ui/vuu-data-types";
import {
  TickingPrice,
  TickingPricePair,
  type FlashStyle,
} from "@vuu-ui/vuu-ui-controls";
import {
  buildColumnMap,
  type ColumnMap,
  numericFormatter,
  Range,
  useData,
} from "@vuu-ui/vuu-utils";
import { useEffect, useState } from "react";

/**
 * Moves a price by one tick at a time, at irregular intervals between
 * minDelay and maxDelay ms. Short intervals show the 'hot' state, longer
 * ones a flash.
 */
const useRandomWalk = (
  start: number,
  tickSize: number,
  minDelay = 150,
  maxDelay = 2500,
) => {
  const [price, setPrice] = useState(start);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const ticks = Math.ceil(Math.random() * 3) * (Math.random() < 0.5 ? -1 : 1);
      setPrice((p) => p + ticks * tickSize);
      timer = setTimeout(tick, minDelay + Math.random() * (maxDelay - minDelay));
    };
    timer = setTimeout(tick, maxDelay * Math.random());
    return () => clearTimeout(timer);
  }, [maxDelay, minDelay, tickSize]);
  return price;
};

/** best bid and ask that move independently, ask always above bid */
const useRandomQuote = (start: number, tickSize: number) => {
  const bid = useRandomWalk(start, tickSize);
  const spreadTicks = useRandomWalk(4, 1, 300, 3000);
  const ask = bid + Math.max(1, Math.abs(spreadTicks % 6)) * tickSize;
  return { bid, ask };
};

const Caption = ({ children }: { children: string }) => (
  <Text styleAs="label" color="secondary">
    {children}
  </Text>
);

const formatScaledDecimal4 = numericFormatter({
  serverDataType: "scaleddecimal4",
  type: { name: "number", formatting: { decimals: 4, zeroPad: true } },
});

/**
 * The simplest solution: no flash, no arrow, no TickingPrice. A Vuu
 * scaleddecimal value arrives as a decimal string and is only formatted.
 * The formatter rounds the string itself, it is never converted to a float.
 */
export const PlainFormattedPrice = () => {
  // a scaleddecimal4 value as it arrives from the server
  const price = useRandomWalk(187.42, 0.0001).toFixed(4);
  const formattedPrice = formatScaledDecimal4(price);
  return (
    <StackLayout
      gap={3}
      style={{ padding: "var(--salt-spacing-300)", width: 280 }}
    >
      <Text styleAs="h2">{formattedPrice}</Text>
      <FormField readOnly>
        <FormFieldLabel>Last price</FormFieldLabel>
        <Input readOnly textAlign="right" value={formattedPrice} />
      </FormField>
    </StackLayout>
  );
};

export const LastPrice = () => {
  const price = useRandomWalk(187.42, 0.01);
  const flashStyles: FlashStyle[] = ["background", "text", "arrow"];
  return (
    <StackLayout gap={4} style={{ padding: "var(--salt-spacing-300)" }}>
      <FlowLayout gap={4} align="end">
        {[14, 20, 32, 48].map((fontSize) => (
          <StackLayout gap={1} key={fontSize}>
            <TickingPrice price={price} style={{ fontSize }} />
            <Caption>{`${fontSize}px`}</Caption>
          </StackLayout>
        ))}
      </FlowLayout>
      <FlowLayout gap={4}>
        {flashStyles.map((flashStyle) => (
          <StackLayout gap={1} key={flashStyle}>
            <TickingPrice
              flashStyle={flashStyle}
              price={price}
              style={{ fontSize: 28 }}
            />
            <Caption>{`flashStyle ${flashStyle}`}</Caption>
          </StackLayout>
        ))}
      </FlowLayout>
      <StackLayout gap={1}>
        <TickingPrice style={{ fontSize: 28 }} />
        <Caption>No price</Caption>
      </StackLayout>
    </StackLayout>
  );
};

export const BidAskPair = () => {
  const equity = useRandomQuote(187.41, 0.01);
  const fx = useRandomQuote(1.08418, 0.00001);
  return (
    <StackLayout gap={4} style={{ padding: "var(--salt-spacing-300)" }}>
      <StackLayout gap={1}>
        <TickingPricePair {...equity} style={{ fontSize: 32 }} />
        <Caption>Equity, 2 decimals</Caption>
      </StackLayout>
      <StackLayout gap={1}>
        <TickingPricePair {...fx} bigFigure decimals={5} style={{ fontSize: 48 }} />
        <Caption>FX, big figure, spread in pips</Caption>
      </StackLayout>
      <StackLayout gap={1}>
        <TickingPricePair {...equity} showSpread={false} style={{ fontSize: 20 }} />
        <Caption>No spread</Caption>
      </StackLayout>
    </StackLayout>
  );
};

export const InFormField = () => {
  const { bid, ask } = useRandomQuote(72.44, 0.01);
  const last = useRandomWalk(72.46, 0.01);
  return (
    <StackLayout
      as="form"
      gap={2}
      style={{ padding: "var(--salt-spacing-300)", width: 360 }}
    >
      <FormField readOnly>
        <FormFieldLabel>Instrument</FormFieldLabel>
        <Input readOnly value="VOD.L · Vodafone Group" />
        <FormFieldHelperText>LSE · GBX</FormFieldHelperText>
      </FormField>
      <FormField readOnly>
        <FormFieldLabel>Best bid / ask</FormFieldLabel>
        <TickingPricePair ask={ask} bid={bid} style={{ fontSize: 24 }} />
        <FormFieldHelperText>Level 1 · live</FormFieldHelperText>
      </FormField>
      <FlowLayout gap={2} style={{ flexWrap: "nowrap" }}>
        <FormField>
          <FormFieldLabel>Quantity</FormFieldLabel>
          <Input defaultValue="25,000" textAlign="right" />
        </FormField>
        <FormField>
          <FormFieldLabel>Limit price</FormFieldLabel>
          <Input defaultValue="72.45" textAlign="right" />
        </FormField>
      </FlowLayout>
      <FormField readOnly>
        <FormFieldLabel>Last</FormFieldLabel>
        <TickingPrice price={last} />
      </FormField>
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

export const InFormFieldLabelLeft = () => {
  const { bid, ask } = useRandomQuote(187.41, 0.01);
  const last = useRandomWalk(187.44, 0.01);
  return (
    <StackLayout gap={2} style={{ padding: "var(--salt-spacing-300)", width: 400 }}>
      <FormField labelPlacement="left" readOnly>
        <FormFieldLabel>Last price</FormFieldLabel>
        <TickingPrice price={last} />
      </FormField>
      <FormField labelPlacement="left" readOnly>
        <FormFieldLabel>Bid / ask</FormFieldLabel>
        <TickingPricePair ask={ask} bid={bid} />
      </FormField>
      <FormField labelPlacement="left" readOnly>
        <FormFieldLabel>Close</FormFieldLabel>
        <TickingPrice />
        <FormFieldHelperText>Market open</FormFieldHelperText>
      </FormField>
    </StackLayout>
  );
};

const instrumentPrices = getSchema("instrumentPrices");
const columns = ["description", "bid", "ask", "last"];

/** first row of the instrumentPrices table, from a Vuu DataSource */
export const WithVuuData = () => {
  const { VuuDataSource } = useData();
  const [row, setRow] = useState<DataSourceRow>();
  const [columnMap, setColumnMap] = useState<ColumnMap>({});

  useEffect(() => {
    const dataSource = new VuuDataSource({
      columns,
      table: instrumentPrices.table,
    });
    setColumnMap(buildColumnMap(dataSource.columns));
    dataSource.subscribe({ range: Range(0, 1) }, (message) => {
      if (message.type === "viewport-update" && message.rows?.length) {
        setRow(message.rows[0]);
      }
    });
    return () => dataSource.unsubscribe();
  }, [VuuDataSource]);

  return (
    <StackLayout gap={2} style={{ padding: "var(--salt-spacing-300)", width: 360 }}>
      <Text styleAs="h3">{row?.[columnMap.description] as string}</Text>
      <FormField readOnly>
        <FormFieldLabel>Best bid / ask</FormFieldLabel>
        <TickingPricePair
          ask={row?.[columnMap.ask] as number}
          bid={row?.[columnMap.bid] as number}
          style={{ fontSize: 24 }}
        />
      </FormField>
      <FormField readOnly>
        <FormFieldLabel>Last</FormFieldLabel>
        <TickingPrice price={row?.[columnMap.last] as number} />
      </FormField>
    </StackLayout>
  );
};
