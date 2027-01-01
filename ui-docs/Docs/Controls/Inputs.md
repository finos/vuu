# Inputs

A Salt `Input` reports every key the user presses. Vuu inputs also have `onCommit`, which is called once the user has finished. That is the moment to validate the value, filter a table or send an edit to the server.

## VuuInput

Change the quantity and press Enter. Then try some letters:

```tsx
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
```

`VuuInput` takes the props of a Salt `Input`, and these:

| Prop                | Effect                                                                                       |
| ------------------- | -------------------------------------------------------------------------------------------- |
| `onCommit`          | Called with the event and the value, when the user presses Enter or leaves the input.        |
| `commitOnBlur`      | Set it to `false` to commit on Enter only. The default is `true`.                            |
| `commitWhenCleared` | Also commits when the user empties the input, without waiting for Enter.                     |
| `errorMessage`      | Shows an error icon in the input, with this message as its tooltip.                          |
| `type`              | The type of the value you get: `"string"`, the default, `"number"` or `"boolean"`.           |

`VuuInput` doesn't validate. Check the value in `onCommit`, and set `errorMessage` when it's wrong, as the example does.

Two things to know:

- With `type="number"`, text that isn't a number throws an error before `onCommit` is called. So does an empty input. When the user can type freely, keep the default type and convert the value yourself.
- `onBlur` and `endAdornment` have no effect, as the input uses both itself.

## Suggesting values

`VuuTypeaheadInput` suggests values from a column of a Vuu table. Click the input, or type a letter:

```tsx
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
```

The server finds the suggestions, so it works with any size of table. `useTypeaheadSuggestions` returns the `getSuggestions` function the input calls; it asks the server through the data source passed to it, or, without one, the data source of an enclosing `DataSourceProvider`.

| Prop                                     | Effect                                                                                   |
| ---------------------------------------- | ---------------------------------------------------------------------------------------- |
| `table`, `column`                        | Where the suggestions come from.                                                         |
| `onCommit`                               | Called with the event and the value.                                                     |
| `allowFreeInput`                         | Whether the user can commit text that isn't a suggestion. The default is `true`.         |
| `freeTextWarning`                        | What to say when they try and it isn't allowed.                                          |
| `minCharacterCountToTriggerSuggestions`  | How many characters to type before suggestions appear, from 0 to 3. The default is 1.    |
| `highlightFirstSuggestion`               | Highlights the first one, so that Enter picks it. The default is `true`.                 |
| `selectOnTab`                            | Lets Tab pick the highlighted one too.                                                   |

Clearing the input commits an empty string.

To filter a table by the value, the [filter components](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterComponents.md) do more of the work. [Typeahead](https://finos.github.io/vuu/ui-docs/Docs/Filtering/Typeahead.md) explains where the suggestions come from.

## Dates and times

```tsx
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
```

**`VuuDatePicker`** takes and gives a date as a number of milliseconds, which is how Vuu stores it. It commits when the user picks a day, presses Enter or leaves the input. It doesn't commit a date that hasn't changed, or an empty input. Set `timeZone` if your app doesn't use the browser's.

**`TimeInput`** takes and gives a time as text, such as `"09:30:00"`. Add `milliseconds` for more precision.

- Left and Right Arrow move between hours, minutes and seconds. Up and Down change them.
- It commits on Enter only. If the user leaves without pressing Enter, the new time stays on screen but `onCommit` isn't called.
- It doesn't take its label from a `FormField`, so give it an `aria-label`.

For dates and times in tables, filters and forms, see the [Dates and times guide](https://finos.github.io/vuu/ui-docs/Docs/DateTime.md).

## Inputs for editing data

To edit a row of a Vuu table in a form, don't connect these inputs by hand. [Edit forms](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditForms.md) choose an input for each column, send the edits to the server and show its errors.

### Best practices

- Do the work in `onCommit`, not `onChange`. Otherwise every key press can filter a table or call the server.
- Say how to fix the value in `errorMessage`: "Enter a whole number above 0", not "Invalid".
- Keep the user's text when it's wrong, so that they can correct it.
- Turn off `allowFreeInput` when only values in the table make sense.

## Next steps

- [Let the user pick from a list or a table](https://finos.github.io/vuu/ui-docs/Docs/Controls/Pickers.md).
- [Edit the rows of a table](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditableTables.md).
