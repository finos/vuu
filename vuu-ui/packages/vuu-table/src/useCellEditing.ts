import { isCharacterKey, queryClosest } from "@vuu-ui/vuu-utils";
import {
  FocusEventHandler,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent,
  useCallback,
  useRef,
} from "react";
import { cellIsTextInput, getCellDropdown } from "./table-dom-utils";
import type { TableEditOptions } from "./Table";

/**
 * The edit control, a text field or dropdown, the event target is in, and
 * the table cell it is in.
 */
const getCellEditControl = (target: EventTarget | null) => {
  const control = queryClosest(
    target,
    ".vuuTableInputCell,.vuuTableDropdownCell",
  );
  const cell = queryClosest<HTMLElement>(control, ".vuuTableCell");
  return control && cell ? { cell, control } : undefined;
};

/**
 * Re-dispatch a keydown on a control that has just received focus, so the
 * control handles the key that moved focus into it.
 */
const forwardKeyDown = (
  target: HTMLElement,
  { key, code, shiftKey }: ReactKeyboardEvent<HTMLElement>,
) => {
  target.dispatchEvent(
    new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      code,
      key,
      shiftKey,
    }),
  );
};

/**
 * Set the value of an input as typing would, so React's onChange handles it.
 */
const setInputValue = (input: HTMLInputElement, value: string) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(
    input,
    value,
  );
  input.dispatchEvent(new Event("input", { bubbles: true }));
};

const isPasteKey = ({
  altKey,
  ctrlKey,
  key,
  metaKey,
  shiftKey,
}: ReactKeyboardEvent<HTMLElement>) =>
  key.toLowerCase() === "v" && (ctrlKey || metaKey) && !altKey && !shiftKey;

const isDeleteKey = ({
  altKey,
  ctrlKey,
  key,
  metaKey,
}: ReactKeyboardEvent<HTMLElement>) =>
  (key === "Backspace" || key === "Delete") && !altKey && !ctrlKey && !metaKey;

/** F2 starts editing, as Enter does, for users who know it from Excel */
const isEditKey = ({ key }: ReactKeyboardEvent<HTMLElement>) =>
  key === "Enter" || key === "F2";

type CommitNavigationKey = "ArrowDown" | "ArrowUp";

export interface CellEditingHookProps
  extends Pick<TableEditOptions, "clickAction"> {
  navigate: (key?: CommitNavigationKey) => void;
}

export const useCellEditing = ({
  clickAction = "focus",
  navigate,
}: CellEditingHookProps) => {
  /**
   * Where focus moves after a commit: up a row when the commit came from
   * Shift+Enter, otherwise down.
   */
  const commitNavigationKeyRef = useRef<CommitNavigationKey>("ArrowDown");

  const commitHandler = useCallback(() => {
    navigate(commitNavigationKeyRef.current);
    commitNavigationKeyRef.current = "ArrowDown";
  }, [navigate]);

  const editInput = useCallback(
    (evt: MouseEvent<HTMLElement> | ReactKeyboardEvent<HTMLElement>) => {
      const cellEl = evt.target as HTMLDivElement;
      const input = cellEl.matches("input")
        ? (cellEl as HTMLInputElement)
        : cellEl.querySelector("input");

      if (input) {
        input.focus();
      }
    },
    [],
  );

  const focusInput = useCallback(
    (evt: MouseEvent<HTMLElement> | ReactKeyboardEvent<HTMLElement>) => {
      const cellEl = evt.target as HTMLDivElement;
      const input = cellEl.querySelector("input");
      if (input) {
        input.focus();
      }
    },
    [],
  );

  // Backspace or Delete on a focused cell clears the value and starts editing
  const clearInput = useCallback((e: ReactKeyboardEvent<HTMLElement>) => {
    const input = (e.target as HTMLElement).querySelector("input");
    if (input && !input.readOnly) {
      e.preventDefault();
      input.focus();
      setInputValue(input, "");
    }
  }, []);

  /**
   * Paste on a focused cell starts editing. Focus moves to the input, with
   * its value selected, before the browser pastes, so the pasted text
   * replaces the value. It is committed, as typed text is, by Enter, Tab or
   * moving focus away.
   */
  const pasteIntoInput = useCallback((e: ReactKeyboardEvent<HTMLElement>) => {
    const input = (e.target as HTMLElement).querySelector("input");
    if (input && !input.readOnly) {
      input.focus();
    }
  }, []);

  const handleKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLElement>) => {
      const el = e.target as HTMLElement;
      commitNavigationKeyRef.current =
        e.key === "Enter" && e.shiftKey ? "ArrowUp" : "ArrowDown";
      if (cellIsTextInput(el)) {
        // Shortcuts, e.g. Cmd+C, are not typing
        if (isCharacterKey(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
          editInput(e);
        } else if (isEditKey(e)) {
          focusInput(e);
        } else if (isDeleteKey(e)) {
          clearInput(e);
        } else if (isPasteKey(e)) {
          pasteIntoInput(e);
        }
      } else if (el.role === "cell") {
        const dropdown = getCellDropdown(el);
        if (dropdown) {
          if (isEditKey(e)) {
            // The Dropdown opens when it receives focus from its cell
            dropdown.focus();
          } else if (
            isCharacterKey(e.key) &&
            !e.ctrlKey &&
            !e.metaKey &&
            !e.altKey
          ) {
            // As typing in an input cell starts editing, typing in a dropdown
            // cell opens the Dropdown at the first matching option.
            e.preventDefault();
            dropdown.focus();
            forwardKeyDown(dropdown, e);
          }
        }
      }
    },
    [clearInput, editInput, focusInput, pasteIntoInput],
  );

  /**
   * With clickAction `focus`, a press on a text field or dropdown that does
   * not have focus gives focus to its cell instead.
   */
  const handleMouseDown = useCallback(
    (e: MouseEvent) => {
      commitNavigationKeyRef.current = "ArrowDown";
      if (clickAction === "focus" && e.button === 0) {
        const editControl = getCellEditControl(e.target);
        if (
          editControl &&
          !editControl.control.contains(document.activeElement)
        ) {
          e.preventDefault();
          editControl.cell.tabIndex = 0;
          editControl.cell.focus();
        }
      }
    },
    [clickAction],
  );

  const handleDoubleClick = useCallback(
    (e: MouseEvent<HTMLElement>) => {
      const el = e.target as HTMLElement;
      if (el.matches("input") || el.querySelector("input")) {
        editInput(e);
        e.stopPropagation();
      } else {
        const cell = queryClosest(el, ".vuuTableCell");
        const dropdown = cell ? getCellDropdown(cell) : null;
        if (dropdown && dropdown !== document.activeElement) {
          // The Dropdown opens when it receives focus from its cell
          dropdown.focus();
          e.stopPropagation();
        }
      }
    },
    [editInput],
  );

  const handleBlur = useCallback<FocusEventHandler>(
    (e) => {
      const el = e.target as HTMLElement;
      el.removeEventListener("vuu-commit", commitHandler, true);
    },
    [commitHandler],
  );

  const handleFocus = useCallback<FocusEventHandler>(
    (e) => {
      const el = e.target as HTMLElement;
      el.addEventListener("vuu-commit", commitHandler, true);
    },
    [commitHandler],
  );

  return {
    onBlur: handleBlur,
    onDoubleClick: handleDoubleClick,
    onFocus: handleFocus,
    onKeyDown: handleKeyDown,
    onMouseDown: handleMouseDown,
  };
};
