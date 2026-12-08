import type { VuuRowDataItemType } from "@vuu-ui/vuu-protocol-types";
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
} from "@vuu-ui/vuu-utils";
import {
  type ChangeEventHandler,
  type FocusEventHandler,
  type KeyboardEvent,
  type SyntheticEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type { LookupOption } from "../lookup-values/useLookupValues";
import type { TextFieldType } from "./EditField";

export interface EditFieldHookProps<
  T extends VuuRowDataItemType = VuuRowDataItemType,
> {
  column: Pick<
    RuntimeColumnDescriptor,
    "clientSideEditValidationCheck" | "label" | "name" | "required"
  >;
  value?: T;
  onEdit?: TableCellEditHandler;
  textType?: TextFieldType;
  type?: "string" | "number" | "boolean";
}

type EditState = {
  editing: boolean;
  message?: string;
  // Set once we commit an edit, cleared when edit session is ended.
  previousValue?: string;
  value: string;
};

const stringValueOf = (value?: VuuRowDataItemType) => value?.toString() ?? "";

export const useEditField = <T extends string | number | boolean = string>({
  column,
  value,
  onEdit,
  textType,
  type = "string",
}: EditFieldHookProps<T>) => {
  const [editState, setEditState] = useState<EditState>({
    editing: false,
    value: stringValueOf(value),
  });
  const initialValueRef = useRef<string>(value?.toString() ?? "");
  const isDirtyRef = useRef(false);
  const hasUnresolvedErrorRef = useRef(false);

  useEffect(() => {
    const nextValue = stringValueOf(value);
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
  }, [value]);

  const commit = useCallback(
    async (value = editState.value) => {
      const { current: initialValue } = initialValueRef;
      const previousValue = getTypedValue(initialValue, type);
      const isEmptyOptional = column?.required === false && value.trim() === "";
      const result = isEmptyOptional
        ? undefined
        : column.clientSideEditValidationCheck?.(value, "*");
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
            : getTypedValue(value, type, true);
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
            setEditState((state) => ({
              editing: false,
              previousValue:
                state.previousValue === value
                  ? undefined
                  : state.previousValue === undefined
                    ? initialValue
                    : state.previousValue,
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
    [column, editState, onEdit, type],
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
            onEdit?.(
              {
                editType: "cancel",
                isValid: true,
                previousValue,
                value:
                  getTypedValue(initialValueRef.current, type) ??
                  initialValueRef.current,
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
        }
      } else if (!cancel) {
        setEditState((editState) => ({ ...editState, editing: true }));
        input.select();
      }
    },
    [commit, editState, onEdit, type],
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
        if (editState.editing) {
          evt.stopPropagation();
        } else {
          // console.log(
          //   `[useEditableText] handleKeydown, arrowkey, not editing so let it bubble`,
          // );
          // evt.preventDefault();
        }
      } else if (evt.key === "Escape") {
        toggleActivation(input, true);
      }
    },
    [editState, toggleActivation],
  );

  const handleFocus = useCallback<FocusEventHandler<HTMLElement>>(
    (e) => {
      // If focus is transferred from enclosing cell element, we are explicitl entering edit mode
      const input = e.target as HTMLInputElement;
      const source = e.relatedTarget as HTMLElement;
      if (
        source?.classList.contains("vuuTableCell") &&
        source.contains(input)
      ) {
        toggleActivation(input);
      }
    },
    [toggleActivation],
  );

  const handleBlur = useCallback<FocusEventHandler<HTMLElement>>(async () => {
    if (editState.editing) {
      if (isDirtyRef.current || hasUnresolvedErrorRef.current) {
        await commit();
      }
      setEditState((editState) => ({ ...editState, editing: false }));
    }
  }, [commit, editState]);

  const handleChange = useCallback<ChangeEventHandler<HTMLInputElement>>(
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

  const handleDropdownSelectionChange = useCallback(
    (_evt: SyntheticEvent, [selectedOption]: LookupOption[]) => {
      if (!selectedOption) return;

      const value = String(selectedOption.value);
      isDirtyRef.current = value !== initialValueRef.current;
      setEditState((state) => ({
        ...state,
        editing: true,
        message: undefined,
        value,
      }));

      void commit(value).then((committed) => {
        if (committed) {
          setEditState((state) => ({
            ...state,
            editing: false,
            value,
          }));
        }
      });
    },
    [commit],
  );

  return {
    commit,
    editing: editState.editing,
    inputProps: {
      onBlur: handleBlur,
      onFocus: handleFocus,
      // onKeyDown: handleKeyDown,
      type: textType,
    },
    onKeyDown: handleKeyDown,
    previousValue: editState.previousValue,
    value: editState.value,
    warningMessage: editState.message,
    onChange: handleChange,
    onDropdownSelectionChange: handleDropdownSelectionChange,
  };
};
