import { ComboBox, Option, Tooltip } from "@salt-ds/core";
import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import {
  getVuuEditMessage,
  useEditRowReadOnly,
  useEditSuggestionsSource,
} from "@vuu-ui/vuu-data-editing";
import type { TypeaheadEditor } from "@vuu-ui/vuu-data-types";
import {
  type CheckValueResult,
  useInputCell,
  usePendingCellEdit,
  useTableContext,
} from "@vuu-ui/vuu-table";
import type {
  RuntimeColumnDescriptor,
  TableCellRendererProps,
} from "@vuu-ui/vuu-table-types";
import { Icon } from "@vuu-ui/vuu-ui-controls";
import { useTypeaheadSuggestions } from "@vuu-ui/core";
import { isTypeDescriptor, registerComponent } from "@vuu-ui/vuu-utils";
import cx from "clsx";
import {
  type FocusEventHandler,
  type KeyboardEvent,
  type MouseEventHandler,
  type SyntheticEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import typeaheadCellCss from "./TypeaheadCell.css";

const classBase = "vuuTableTypeaheadCell";

const NO_SELECTION: string[] = [];

type TypeaheadOptions = Pick<
  TypeaheadEditor,
  "allowFreeText" | "minCharacterCountToTriggerSuggestions"
>;

/** The options of the column's typeahead editor */
const getTypeaheadOptions = ({
  type,
}: RuntimeColumnDescriptor): TypeaheadOptions => {
  if (isTypeDescriptor(type) && type.renderer) {
    const { allowFreeText, minCharacterCountToTriggerSuggestions } =
      type.renderer as TypeaheadOptions;
    return { allowFreeText, minCharacterCountToTriggerSuggestions };
  }
  return {};
};

/**
 * Edits a string value as an InputCell does, suggesting values already in
 * the column as text is typed. With minCharacterCountToTriggerSuggestions
 * 0, it opens like a dropdown: starting an edit lists the column's values
 * before any text is typed. Suggestions come from the edit session's
 * unfiltered viewport where it has one, so they include values outside the
 * table's filter, otherwise from the table's own data source. Unless the
 * column's editor sets allowFreeText, typed text is committed only if it is
 * one of the column's values.
 */
export const TypeaheadCell = ({
  column,
  dataRow,
  editedDuringCurrentSession,
  onEdit,
}: TableCellRendererProps) => {
  const targetWindow = useWindow();
  useComponentCssInjection({
    testId: "vuu-typeahead-cell",
    css: typeaheadCellCss,
    window: targetWindow,
  });

  const dataValue = dataRow[column.name] as string;
  const readOnly = useEditRowReadOnly(dataRow);
  const { align = "left", label = column.name } = column;
  const { allowFreeText = false, minCharacterCountToTriggerSuggestions = 1 } =
    getTypeaheadOptions(column);

  const { dataSource } = useTableContext();
  const suggestionsSource = useEditSuggestionsSource() ?? dataSource;
  const getSuggestions = useTypeaheadSuggestions(suggestionsSource);
  const { table } = suggestionsSource;

  /**
   * Typed text is committed if it is one of the column's values, in the
   * case it has there. The server matches the start of a value regardless
   * of case and returns at most 10 values.
   */
  const checkValue = useCallback(
    async (value: string): Promise<CheckValueResult> => {
      if (allowFreeText) {
        return { ok: true, value };
      }
      const suggestions =
        table && value ? await getSuggestions([table, column.name, value]) : [];
      const match = suggestions
        ? (suggestions.find((s) => s === value) ??
          suggestions.find((s) => s.toLowerCase() === value.toLowerCase()))
        : undefined;
      return match === undefined
        ? { ok: false, message: `${value} is not a value of ${label}` }
        : { ok: true, value: match };
    },
    [allowFreeText, column.name, getSuggestions, label, table],
  );

  const {
    commitValue,
    editing,
    inputProps: { onBlur, onFocus, onKeyDown },
    onChange: onInputChange,
    previousValue = "",
    value,
    warningMessage,
  } = useInputCell({
    checkValue,
    column,
    onEdit,
    type: "string",
    value: dataValue,
  });

  const inputRef = useRef<HTMLInputElement>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  // Whether text has been typed since the edit began
  const [typed, setTyped] = useState(false);
  const listOnEdit = minCharacterCountToTriggerSuggestions === 0;

  const onChange = useCallback<typeof onInputChange>(
    (e) => {
      setTyped(true);
      onInputChange(e);
    },
    [onInputChange],
  );

  useEffect(() => {
    if (!editing) {
      setTyped(false);
    } else if (listOnEdit) {
      setOpen(true);
    }
  }, [editing, listOnEdit]);

  /**
   * Suggestions follow the text typed. Until text is typed, an edit that
   * lists values on edit suggests all of them.
   */
  const searchText = listOnEdit && !typed ? "" : value;
  useEffect(() => {
    if (
      !editing ||
      table === undefined ||
      searchText.length < minCharacterCountToTriggerSuggestions
    ) {
      setSuggestions([]);
      return;
    }
    let current = true;
    getSuggestions(
      searchText ? [table, column.name, searchText] : [table, column.name],
    ).then((values) => {
      if (current) {
        setSuggestions(values === false ? [] : values);
      }
    });
    return () => {
      current = false;
    };
  }, [
    column.name,
    editing,
    getSuggestions,
    minCharacterCountToTriggerSuggestions,
    searchText,
    table,
  ]);

  const handleOpenChange = useCallback((isOpen: boolean) => {
    setOpen(isOpen);
  }, []);

  /**
   * Keys go to the InputCell editing first. With the list open, Enter on a
   * highlighted suggestion is left to the ComboBox, which selects it, and
   * Escape closes the list but keeps the text.
   */
  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      const listOpen = open && suggestions.length > 0;
      if (listOpen && e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      } else if (
        listOpen &&
        e.key === "Enter" &&
        e.currentTarget.getAttribute("aria-activedescendant")
      ) {
        e.stopPropagation();
      } else {
        onKeyDown(e);
      }
    },
    [onKeyDown, open, suggestions.length],
  );

  // Focus moves into the input only; the ComboBox root can take it on a click
  const handleFocus = useCallback<FocusEventHandler<HTMLElement>>(
    (e) => {
      if (e.target === inputRef.current) {
        onFocus(e);
      }
    },
    [onFocus],
  );

  /**
   * A click edits only if its press gave the input focus. The table stops a
   * press giving focus when its editOptions clickAction is focus; the click
   * then must not open the list, which would move focus into the input.
   */
  const handleClickCapture = useCallback<MouseEventHandler>((e) => {
    if (inputRef.current !== document.activeElement) {
      e.stopPropagation();
    }
  }, []);

  /**
   * Until text is typed, the current value is the selected option, so the
   * list opens with it highlighted. Choosing it again deselects it, which
   * keeps the value.
   */
  const selected = editing && !typed && value ? [value] : NO_SELECTION;

  const handleSelectionChange = useCallback(
    (_evt: SyntheticEvent, [newSelected = value]: string[]) => {
      const { current: input } = inputRef;
      setOpen(false);
      if (input) {
        commitValue(input, newSelected);
      }
    },
    [commitValue, value],
  );

  const editRejectedMessage = getVuuEditMessage(dataRow, column, previousValue);
  // An edit of several cells together, not yet committed
  const pendingEdit = usePendingCellEdit(dataRow, column);
  const invalidMessage = pendingEdit?.error ?? warningMessage;
  const errorMessage = invalidMessage ?? editRejectedMessage;

  const errorAdornment = errorMessage ? (
    <Tooltip
      content={errorMessage}
      placement={align === "right" ? "left" : "right"}
    >
      <Icon className={`${classBase}-icon`} name="error" />
    </Tooltip>
  ) : undefined;

  // A cell that lists its values on edit shows a caret, as a dropdown does
  const caret =
    listOnEdit && !readOnly ? (
      <span aria-hidden className={`${classBase}-caret`} />
    ) : undefined;

  return (
    <ComboBox
      bordered
      className={cx(classBase, "vuuTableInputCell", {
        [`${classBase}-edited`]: editedDuringCurrentSession === true,
        [`${classBase}-error`]: invalidMessage !== undefined,
        [`${classBase}-warning`]:
          invalidMessage === undefined && editRejectedMessage !== undefined,
        vuuEditing: editing,
        [`${classBase}-pending`]: pendingEdit !== undefined,
        [`${classBase}-textSelected`]:
          pendingEdit !== undefined && pendingEdit.value === undefined,
      })}
      endAdornment={
        errorAdornment || caret ? (
          <>
            {errorAdornment}
            {caret}
          </>
        ) : undefined
      }
      inputProps={{
        "aria-invalid": errorMessage ? true : undefined,
        "aria-label": column.label ?? column.name,
      }}
      inputRef={inputRef}
      onBlur={onBlur}
      onChange={onChange}
      onClickCapture={handleClickCapture}
      onFocus={handleFocus}
      onKeyDown={handleKeyDown}
      onOpenChange={handleOpenChange}
      onSelectionChange={handleSelectionChange}
      open={editing && open}
      readOnly={readOnly}
      selectOnTab={false}
      selected={selected}
      value={pendingEdit?.value ?? value}
    >
      {suggestions.map((suggestion) => (
        <Option key={suggestion} value={suggestion} />
      ))}
    </ComboBox>
  );
};

registerComponent("typeahead-cell", TypeaheadCell, "cell-renderer", {
  userCanAssign: false,
});
