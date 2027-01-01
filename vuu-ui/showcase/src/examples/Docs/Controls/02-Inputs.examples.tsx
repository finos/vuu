import { FormField, FormFieldLabel, Text } from "@salt-ds/core";
import { useData } from "@vuu-ui/core";
import { getSchema } from "@vuu-ui/vuu-data-test";
import {
  TimeInput,
  VuuDatePicker,
  VuuInput,
  VuuTypeaheadInput,
} from "@vuu-ui/vuu-ui-controls";
import {
  type CommitHandler,
  EpochTimestamp,
  type TimeString,
  useTypeaheadSuggestions,
} from "@vuu-ui/vuu-utils";
import { useMemo, useState } from "react";
import "./controls-examples.css";
import "./inputs-examples.css";

const getQuantityError = (text: string) =>
  /^\d+$/.test(text) && Number(text) > 0
    ? undefined
    : "Enter a whole number above 0";

export const CommitAQuantity = () => {
  const [text, setText] = useState("100");
  const [quantity, setQuantity] = useState(100);
  const [errorMessage, setErrorMessage] = useState<string>();

  const handleCommit: CommitHandler = (_evt, value) => {
    const error = getQuantityError(`${value}`);
    setErrorMessage(error);
    if (error === undefined) {
      setQuantity(Number(value));
    }
  };

  return (
    <>
      <FormField style={{ width: 200 }}>
        <FormFieldLabel>Quantity</FormFieldLabel>
        <VuuInput
          bordered
          errorMessage={errorMessage}
          onChange={(evt) => setText((evt.target as HTMLInputElement).value)}
          onCommit={handleCommit}
          value={text}
        />
      </FormField>
      <Text aria-live="polite">Quantity is {quantity}</Text>
    </>
  );
};

const { table } = getSchema("instruments");

export const PickACurrency = () => {
  const { VuuDataSource } = useData();
  const [currency, setCurrency] = useState("");
  const dataSource = useMemo(
    () => new VuuDataSource({ columns: ["ric", "currency"], table }),
    [VuuDataSource],
  );
  const getSuggestions = useTypeaheadSuggestions(dataSource);

  return (
    <>
      <FormField style={{ width: 200 }}>
        <FormFieldLabel>Currency</FormFieldLabel>
        <VuuTypeaheadInput
          allowFreeInput={false}
          column="currency"
          freeTextWarning="Pick a currency from the list"
          getSuggestions={getSuggestions}
          minCharacterCountToTriggerSuggestions={0}
          onCommit={(_evt, value) => setCurrency(`${value}`)}
          table={table}
        />
      </FormField>
      <Text aria-live="polite">Currency is {currency || "not set"}</Text>
    </>
  );
};

export const DateAndTime = () => {
  const [date, setDate] = useState(() => Date.now());
  const [time, setTime] = useState<TimeString>("09:30:00");

  return (
    <>
      <div className="docs-fields">
        <FormField>
          <FormFieldLabel>Settlement date</FormFieldLabel>
          <VuuDatePicker
            bordered
            onCommit={(_evt, value) => setDate(value)}
            value={date}
          />
        </FormField>
        <FormField>
          <FormFieldLabel>Start time</FormFieldLabel>
          <TimeInput
            aria-label="Start time"
            defaultValue={time}
            onCommit={(_evt, value) => setTime(value)}
          />
        </FormField>
      </div>
      <Text aria-live="polite">
        {`${EpochTimestamp.fromMillis(date)}, starting at ${time}`}
      </Text>
    </>
  );
};
