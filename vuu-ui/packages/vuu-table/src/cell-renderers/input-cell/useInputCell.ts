import type {
  VuuColumnDataType,
  VuuRowDataItemType,
} from "@vuu-ui/vuu-protocol-types";
import type { DataValueTypeSimple } from "@vuu-ui/vuu-data-types";
import type {
  RuntimeColumnDescriptor,
  TableCellEditHandler,
} from "@vuu-ui/vuu-table-types";
import {
  DataValidationError,
  dispatchCustomEvent,
  getTypedValue,
  isRpcError,
  isRpcSuccess,
  queryClosest,
} from "@vuu-ui/vuu-utils";
import {
  type FocusEventHandler,
  type FormEventHandler,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

export interface InputCellHookProps<
  T extends VuuRowDataItemType = VuuRowDataItemType,
> {
  column: Pick<
    RuntimeColumnDescriptor,
    "clientSideEditValidationCheck" | "label" | "name" | "required"
  >;
  value?: T;
  onEdit?: TableCellEditHandler;
  type?: VuuColumnDataType | DataValueTypeSimple;
  /**
   * Convert the value to the string presented for editing. Default is toString.
   */
  formatValue?: (value?: T) => string;
  /**
   * Convert the edited string back to a typed value. Default uses getTypedValue
   * with type. Should throw a DataValidationError if throwIfInvalid and value is
   * not valid.
   */
  parseValue?: (
    value: string,
    throwIfInvalid: boolean,
  ) => VuuRowDataItemType | undefined;
  /**
   * Checks typed text before it is committed, after the column's own
   * validation. Resolves with the value to commit, which may differ from the
   * text (e.g. in case), or a message saying why it can't be committed. Not
   * called for an empty optional value, or a value passed to commitValue.
   */
  checkValue?: (value: string) => Promise<CheckValueResult>;
}

export type CheckValueResult =
  { ok: true; value: string } | { ok: false; message: string };

type EditState = {
  editing: boolean;
  message?: string;
  // Set once we commit an edit, cleared when edit session is ended.
  previousValue?: string;
  value: string;
};

const stringValueOf = (value?: VuuRowDataItemType) => value?.toString() ?? "";

/**
 * The input has focus only while editing. Leaving edit state without
 * moving to another cell returns focus to the enclosing cell.
 */
const focusCell = (input: HTMLInputElement) =>
  queryClosest<HTMLElement>(input, ".vuuTableCell")?.focus();

/**
 * Move the caret to the start (Home) or end (End) of the input, Shift
 * extending the selection. On macOS the browser would otherwise scroll the
 * table, not move the caret.
 */
const moveCaret = (
  input: HTMLInputElement,
  key: "Home" | "End",
  extendSelection: boolean,
) => {
  const position = key === "Home" ? 0 : input.value.length;
  if (extendSelection) {
    const { selectionDirection, selectionEnd, selectionStart } = input;
    const anchor =
      (selectionDirection === "backward" ? selectionEnd : selectionStart) ??
      position;
    input.setSelectionRange(
      Math.min(anchor, position),
      Math.max(anchor, position),
      position < anchor ? "backward" : "forward",
    );
  } else {
    input.setSelectionRange(position, position);
  }
};

export const useInputCell = <T extends string | number | boolean = string>({
  column,
  value,
  onEdit,
  type = "string",
  formatValue = stringValueOf,
  parseValue: parseValueProp,
  checkValue,
}: InputCellHookProps<T>) => {
  const parseValue = useCallback(
    (value: string, throwIfInvalid: boolean) =>
      parseValueProp
        ? parseValueProp(value, throwIfInvalid)
        : throwIfInvalid
          ? getTypedValue(value, type, true)
          : getTypedValue(value, type),
    [parseValueProp, type],
  );
  const [editState, setEditState] = useState<EditState>({
    editing: false,
    value: formatValue(value),
  });
  const initialValueRef = useRef<string>(formatValue(value));
  const isDirtyRef = useRef(false);
  const hasUnresolvedErrorRef = useRef(false);

  useEffect(() => {
    const nextValue = formatValue(value);
    if (initialValueRef.current !== nextValue) {
      initialValueRef.current = nextValue;
      isDirtyRef.current = false;
      hasUnresolvedErrorRef.current = false;
      setEditState((editState) => ({
        ...editState,
        message: undefined,
        value: nextValue,
      }));
    }
  }, [formatValue, value]);

  /**
   * Commits value, by default the text being edited. A value that is already
   * known to be valid, e.g. one chosen from a list, skips checkValue.
   */
  const commit = useCallback(
    async (valueToCommit = editState.value, skipCheck = false) => {
      let value = valueToCommit;
      const { current: initialValue } = initialValueRef;
      // an optional cell that was empty had no value: null
      const previousValue =
        column?.required === false && initialValue.trim() === ""
          ? null
          : parseValue(initialValue, false);
      const isEmptyOptional = column?.required === false && value.trim() === "";
      const result = isEmptyOptional
        ? undefined
        : column.clientSideEditValidationCheck?.(value, "*");
      const checked =
        result?.ok === false || isEmptyOptional || skipCheck
          ? undefined
          : await checkValue?.(value);
      if (checked?.ok === false) {
        hasUnresolvedErrorRef.current = true;
        setEditState((state) => ({ ...state, message: checked.message }));
        await onEdit?.(
          {
            editType: "commit",
            isValid: false,
            previousValue,
            value,
          },
          "commit",
        );
        return false;
      } else if (checked?.ok) {
        value = checked.value;
      }
      if (result?.ok === false) {
        hasUnresolvedErrorRef.current = true;
        setEditState((state) => ({
          ...state,
          message: result?.messages?.join(","),
        }));
        await onEdit?.(
          {
            editType: "commit",
            isValid: false,
            previousValue,
            value,
          },
          "commit",
        );
        return false;
      } else {
        //save initial value,it could be reset by time async operation completes
        try {
          const typedValue = isEmptyOptional
            ? null
            : (parseValue(value, true) as VuuRowDataItemType);
          const response = await onEdit?.(
            {
              editType: "commit",
              isValid: true,
              previousValue,
              value: typedValue,
            },
            "commit",
          );
          if (isRpcSuccess(response)) {
            isDirtyRef.current = false;
            hasUnresolvedErrorRef.current = false;
            setEditState(({ previousValue }) => ({
              editing: false,
              previousValue:
                previousValue === value
                  ? undefined
                  : previousValue === undefined
                    ? initialValue
                    : previousValue,
              value,
            }));
          } else if (isRpcError(response)) {
            hasUnresolvedErrorRef.current = true;
            setEditState((state) => ({
              ...state,
              message: response.errorMessage,
            }));
            return false;
          }
          initialValueRef.current = value;
          return true;
        } catch (e) {
          if (e instanceof DataValidationError) {
            hasUnresolvedErrorRef.current = true;
            const { actualType, expectedType, message } = e;
            if (column) {
              const { name, label = name } = column;
              const message = `${label} is a ${expectedType} value, data entered is ${actualType} `;
              setEditState((state) => ({
                ...state,
                message,
              }));
              await onEdit?.(
                {
                  editType: "commit",
                  isValid: false,
                  previousValue,
                  value,
                },
                "commit",
              );
            } else {
              setEditState((state) => ({
                ...state,
                message,
              }));
            }
          }
        }
      }
      return false;
    },
    [checkValue, column, editState.value, onEdit, parseValue],
  );

  /**
   * Depending on the current state (editing or not, dirty or not) activation will either be
   * entering into edit state, leaving edit state or commiting edited value.
   */
  const toggleActivation = useCallback(
    async (input: HTMLInputElement, cancel = false) => {
      if (editState.editing) {
        if (isDirtyRef.current || hasUnresolvedErrorRef.current) {
          if (cancel) {
            const { value: previousValue } = editState;
            isDirtyRef.current = false;
            hasUnresolvedErrorRef.current = false;
            setEditState({
              editing: false,
              value: initialValueRef.current,
              message: undefined,
            });
            focusCell(input);
            onEdit?.(
              {
                editType: "cancel",
                isValid: true,
                previousValue,
                value: (parseValue(initialValueRef.current, false) ??
                  initialValueRef.current) as VuuRowDataItemType,
              },
              "commit",
            );
          } else {
            const commitSuccessful = await commit();
            if (commitSuccessful) {
              setEditState((editState) => ({ ...editState, editing: false }));
              dispatchCustomEvent(input, "vuu-commit");
            }
          }
        } else {
          setEditState((editState) => ({ ...editState, editing: false }));
          focusCell(input);
        }
      } else if (!cancel) {
        setEditState((editState) => ({ ...editState, editing: true }));
        input.select();
      }
    },
    [commit, editState, onEdit, parseValue],
  );

  const handleKeyDown = useCallback(
    async (evt: KeyboardEvent<HTMLElement>) => {
      const { key, target } = evt;
      const input = target as HTMLInputElement;
      if (key === "Enter") {
        toggleActivation(input);
      } else if (
        key === "ArrowRight" ||
        key === "ArrowLeft" ||
        key === "ArrowUp" ||
        key === "ArrowDown"
      ) {
        // While editing, these move the caret, not the table focus
        if (editState.editing) {
          evt.stopPropagation();
        }
      } else if (key === "Home" || key === "End") {
        if (editState.editing) {
          evt.preventDefault();
          evt.stopPropagation();
          moveCaret(input, key, evt.shiftKey);
        }
      } else if (evt.key === "Escape") {
        toggleActivation(input, true);
      }
    },
    [editState, toggleActivation],
  );

  /**
   * The input has focus only while editing. Focus from the enclosing cell
   * (Enter or typing) selects the value. Focus from a click leaves the caret
   * where the click put it.
   */
  const handleFocus = useCallback<FocusEventHandler<HTMLElement>>(
    (e) => {
      const input = e.target as HTMLInputElement;
      const source = e.relatedTarget as HTMLElement;
      if (input.readOnly || editState.editing) {
        return;
      }
      if (
        source?.classList.contains("vuuTableCell") &&
        source.contains(input)
      ) {
        toggleActivation(input);
      } else {
        setEditState((editState) => ({ ...editState, editing: true }));
      }
    },
    [editState.editing, toggleActivation],
  );

  const handleBlur = useCallback<FocusEventHandler<HTMLElement>>(async () => {
    if (editState.editing) {
      if (isDirtyRef.current || hasUnresolvedErrorRef.current) {
        const commitSuccessful = await commit();
        console.log({ commitSuccessful });
      }
      setEditState((editState) => ({ ...editState, editing: false }));
    }
  }, [commit, editState]);

  /**
   * Commits a value chosen rather than typed, e.g. from a list of
   * suggestions, then moves focus on as a commit by Enter does. A value
   * unchanged leaves edit state, focus returning to the cell.
   */
  const commitValue = useCallback(
    async (input: HTMLInputElement, value: string) => {
      setEditState((state) => ({ ...state, value }));
      if (value === initialValueRef.current) {
        isDirtyRef.current = false;
        setEditState((state) => ({ ...state, editing: false }));
        focusCell(input);
      } else if (await commit(value, true)) {
        dispatchCustomEvent(input, "vuu-commit");
      }
    },
    [commit],
  );

  const handleChange = useCallback<FormEventHandler>(
    (evt) => {
      const { value } = evt.target as HTMLInputElement;
      isDirtyRef.current = value !== initialValueRef.current;
      const result = column.clientSideEditValidationCheck?.(value, "change");
      setEditState({ editing: true, value });

      onEdit?.(
        {
          editType: "change",
          isValid: result?.ok !== false,
          previousValue: initialValueRef.current,
          value,
        },
        "change",
      );
      if (result?.ok === false) {
        setEditState({
          editing: true,
          value,
          message: result.messages?.join(","),
        });
      }
    },
    [column, onEdit],
  );

  // console.log(
  //   `[useEditableText] edited = ${
  //     editState.previousValue !== undefined &&
  //     editState.previousValue !== editState.value
  //   }
  //   editState.previousValue ${editState.previousValue}
  //   editState.value ${editState.value}
  //   `,
  // );

  return {
    commitValue,
    editing: editState.editing,
    inputProps: {
      onBlur: handleBlur,
      onFocus: handleFocus,
      onKeyDown: handleKeyDown,
    },
    onChange: handleChange,
    previousValue: editState.previousValue,
    value: editState.value,
    warningMessage: editState.message,
  };
};
