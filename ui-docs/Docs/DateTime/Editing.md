# Editing

Temporal values are edited in the column time zone and committed in the column encoding: a `number` of epoch milliseconds for `epochtimestamp`, a `string` of epoch nanoseconds for `epochtimestampnano`. Parts of the value that the user does not edit are kept, so editing the date of a timestamp keeps its time of day, and editing the time keeps its date.

## Table cells

An editable temporal column uses the `temporal-input-cell` renderer, registered by `@vuu-ui/vuu-table`, instead of the generic `input-cell`.

- **Display.** While editing, the value is shown in a fixed format that does not depend on locale, in the column time zone:
  - `date`: `yyyy-mm-dd`
  - `datetime`: `yyyy-mm-dd hh:mm:ss[.fffffffff]`
  - `time`: `hh:mm:ss[.fffffffff]`

  Sub-second digits appear only when non-zero, up to the precision of the encoding, so nanosecond values are not changed by an edit that does not touch them.
- **Input.** The user can also type a raw epoch value (9 or more digits). Missing parts are taken from the existing value. Invalid input is reported as a validation error on the cell.
- **Commit.** Edits are committed through the `TableEditSession` provided by `DataEditingProvider`.

Bulk edit uses the same cell.

```ts
{
  name: "execTime",
  serverDataType: "epochtimestampnano",
  type: { name: "date/time", formatting: { timeZone: "UTC" } },
  editable: true,
}
```

## Forms and edit controls

`getDataItemEditControl` (in `@vuu-ui/vuu-data-editing`) chooses a control with `getTemporalInfo`:

- **`date` and `datetime`** use a `VuuDatePicker`. Picking a date keeps the existing time of day (including nanoseconds) of a `datetime` value.
- **`time`** uses a `VuuTimePicker`, in milliseconds mode when the column uses the `hh:mm:ss.ms` pattern. When editing an existing timestamp, the new time is applied to that timestamp's date. When there is no timestamp, as in a filter, it commits a time string.

`getTypedValue` (in `@vuu-ui/vuu-utils`) converts a value entered as text to the wire value for `epochtimestamp`, `epochtimestampnano`, `date/time` and `date` fields.

```tsx
/**
 * getDataItemEditControl provides the control used by forms (and filters)
 * to edit a value. Temporal fields are edited with a date picker or a time
 * picker, according to their kind.
 */
export const TemporalEditControls = () => (
  <ExampleLayout
    title="Temporal edit controls (forms)"
    notes={
      <>
        Date and date/time fields use VuuDatePicker. Choosing a date for a
        date/time field preserves its time of day (and sub-millisecond nanos).
        Time fields use VuuTimePicker, the edited time is applied to the date of
        the existing value. Committed values are in the wire encoding.
      </>
    }
  >
    <div
      style={{
        alignItems: "center",
        display: "grid",
        gap: "8px 16px",
        gridTemplateColumns: "220px 220px 260px auto",
      }}
    >
      <strong>field</strong>
      <strong>control</strong>
      <strong>formatted</strong>
      <strong>committed wire value</strong>
      {formFields.map((field) => (
        <EditControlRow field={field} key={field.name} />
      ))}
    </div>
  </ExampleLayout>
);
```

## VuuDatePicker

| Prop                         | Type                        | Description                                                                                                                                    |
| ---------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `value`                      | `EpochTimestamp \| number`  | The current value. The calendar date is derived in `timeZone`.                                                                                  |
| `timeZone`                   | `TimeZoneSpec`              | Defaults to the application default time zone.                                                                                                 |
| `onCommit(evt, epochMillis)` | function                    | Called when a date is picked, or when a valid date is typed and Enter pressed or focus leaves the input. Not called when the date is unchanged. Receives the start of the day in `timeZone`, in epoch millis. |

`VuuDatePicker` is a Salt `DatePicker` from `@salt-ds/date-components`. Other props are passed to its `DatePickerSingleInput`.

The same date can be a different instant in different time zones:

```tsx
/**
 * VuuDatePicker commits the start of the selected day, in its timeZone.
 */
export const DatePickerTimeZones = () => {
  const [values, setValues] = useState<Record<string, number>>(() =>
    Object.fromEntries(pickerTimeZones.map((tz) => [tz, lateEvening])),
  );
  return (
    <ExampleLayout
      title="VuuDatePicker and time zones"
      notes={
        <>
          The same timestamp (2024-03-15T23:30:00Z) presented in different time
          zones. In Asia/Tokyo it is already the 16th. Selecting a date commits
          epoch millis at the start of that day, in the picker time zone.
        </>
      }
    >
      <div
        style={{
          alignItems: "center",
          display: "grid",
          gap: "8px 16px",
          gridTemplateColumns: "160px 200px auto",
        }}
      >
        {pickerTimeZones.map((timeZone) => (
          <Fragment key={timeZone}>
            <span>{timeZone}</span>
            <VuuDatePicker
              onCommit={(_e, value) =>
                setValues((v) => ({ ...v, [timeZone]: value }))
              }
              timeZone={timeZone}
              value={values[timeZone]}
            />
            <span style={{ fontFamily: "monospace", fontSize: 12 }}>
              {values[timeZone]} ={" "}
              {EpochTimestamp.fromMillis(values[timeZone]).toString()}
            </span>
          </Fragment>
        ))}
      </div>
    </ExampleLayout>
  );
};
```

## TimeInput and VuuTimePicker

Both controls work with time strings (`hh:mm:ss`), or with `hh:mm:ss.SSS` when the `milliseconds` prop is set. They are not time zone aware: callers convert to and from timestamps using the column's `TemporalInfo`, as `getDataItemEditControl` does.
