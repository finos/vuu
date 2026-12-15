import { Input, useForkRef } from "@salt-ds/core";
import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import type { RpcResult } from "@vuu-ui/vuu-protocol-types";
import {
  type ArrowKey,
  isArrowKey,
  isCharacterKey,
  isRpcError,
} from "@vuu-ui/vuu-utils";
import cx from "clsx";
import {
  type FocusEventHandler,
  type HTMLAttributes,
  type KeyboardEvent,
  type KeyboardEventHandler,
  type MouseEventHandler,
  forwardRef,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import type { PendingCellEdit } from "./PendingCellEditContext";

import cellBlockCss from "./CellBlock.css";

const classBase = "vuuCellBlock";

export interface CellBlockProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "onCopy"> {
  /** True when the block has a cell that can be edited. */
  canEdit?: () => boolean;
  debugName?: string;
  /**
   * True while the table moves focus to a cell and back, as it does when a
   * cell is added to the selection. The edit then goes on.
   */
  isAddingCells?: () => boolean;
  /**
   * True when cells are selected one by one, or in several blocks. An arrow
   * key then moves the focused cell and the selection stays.
   */
  multiple?: boolean;
  /** Called when Escape clears the selection. */
  onClear?: () => void;
  onCopy?: () => void;
  /** Called when an arrow key moves away from the block. */
  onDismiss?: () => void;
  /**
   * Sets every editable cell of the selection to value, or clears them, when
   * value is null.
   */
  onEdit?: (value: string | null) => Promise<RpcResult>;
  /** Called when Shift and an arrow key extend the block, or reduce it. */
  onExtend?: (key: ArrowKey) => void;
  /** Called when an edit starts or the editor opens, so the block can be scrolled into view. */
  onEditStart?: () => void;
  /** Called as an edit starts and changes, and with undefined at its end. */
  onPendingChange?: (pendingEdit?: PendingCellEdit) => void;
}

/**
 * An edit that is not yet committed. Enter starts one with no value, pasting
 * one with the pasted value. Typing opens the editor.
 */
type CellBlockEdit = PendingCellEdit & { editor?: true };

/**
 * Pasted text that is a single value, without the line break a value
 * copied from a spreadsheet ends with. Text of more than one value, on
 * more than one line or tab separated, is undefined.
 */
const singleValue = (text: string) => {
  const value = text.replace(/\r?\n$/, "");
  return /[\t\r\n]/.test(value) ? undefined : value;
};

/**
 * The selected block of cells. Copy copies its cells as tab separated text.
 * When its cells can be edited, Enter or F2 puts every editable cell in edit
 * state, with its text selected. Shift and the arrow keys extend the block,
 * also while it is edited. Typing opens an editor in the block, and
 * every editable cell shows the value as it is typed; pasting a single value
 * does the same without the editor. Enter, Tab or moving focus away commits
 * the value, as one change; Escape discards it. Delete or Backspace clears
 * the cells. If a change is rejected, the editor shows the value and the
 * error. With no edit to discard, Escape clears the selection.
 */
export const CellBlock = forwardRef<HTMLDivElement, CellBlockProps>(
  function CellBlock(
    {
      canEdit,
      className,
      isAddingCells,
      multiple = false,
      onClear,
      onCopy,
      onDismiss,
      onEdit,
      onEditStart,
      onExtend,
      onPendingChange,
      ...htmlAttributes
    },
    forwardedRef,
  ) {
    const targetWindow = useWindow();
    useComponentCssInjection({
      testId: "vuu-cell-block",
      css: cellBlockCss,
      window: targetWindow,
    });
    const [edit, setEdit] = useState<CellBlockEdit | undefined>();
    // Events that end an edit can follow one another before a render
    const editRef = useRef<CellBlockEdit | undefined>(undefined);
    const committingRef = useRef(false);
    const blockRef = useRef<HTMLDivElement>(null);
    const editorRef = useRef<HTMLInputElement>(null);

    useEffect(
      () => () => {
        editRef.current = undefined;
      },
      [],
    );

    const changeEdit = useCallback(
      (edit?: CellBlockEdit) => {
        const { current: previous } = editRef;
        if (edit && (!previous || (edit.editor && !previous.editor))) {
          onEditStart?.();
        }
        editRef.current = edit;
        setEdit(edit);
        onPendingChange?.(edit && { error: edit.error, value: edit.value });
      },
      [onEditStart, onPendingChange],
    );

    /** Ends the edit, unless its value is rejected. */
    const commit = useCallback(async () => {
      const { current: edit } = editRef;
      if (edit === undefined || committingRef.current) return;
      if (edit.value !== undefined) {
        committingRef.current = true;
        const response = await onEdit?.(edit.value);
        committingRef.current = false;
        // ended, or typed in, meanwhile
        if (editRef.current !== edit) return;
        if (response && isRpcError(response)) {
          changeEdit({
            editor: true,
            error: response.errorMessage,
            value: edit.value,
          });
          return;
        }
      }
      const hasFocus = blockRef.current?.contains(document.activeElement);
      changeEdit(undefined);
      if (hasFocus) blockRef.current?.focus({ preventScroll: true });
    }, [changeEdit, onEdit]);

    const discard = useCallback(() => {
      changeEdit(undefined);
      blockRef.current?.focus({ preventScroll: true });
    }, [changeEdit]);

    const clearCells = useCallback(async () => {
      const response = await onEdit?.(null);
      if (response && isRpcError(response)) {
        changeEdit({ editor: true, error: response.errorMessage, value: "" });
      }
    }, [changeEdit, onEdit]);

    // With focus on the block, which is not editable, the browser's paste
    // event targets the document body.
    useEffect(() => {
      const handlePaste = (evt: ClipboardEvent) => {
        const { current: block } = blockRef;
        if (
          block !== null &&
          block === document.activeElement &&
          !editRef.current?.editor &&
          canEdit?.()
        ) {
          const value = singleValue(evt.clipboardData?.getData("text") ?? "");
          if (value !== undefined) {
            evt.preventDefault();
            changeEdit({ value });
          }
        }
      };
      document.addEventListener("paste", handlePaste);
      return () => document.removeEventListener("paste", handlePaste);
    }, [canEdit, changeEdit]);

    const handleKeyDown = useCallback<KeyboardEventHandler>(
      (evt) => {
        const { current: edit } = editRef;
        // the editor handles its own keys
        if (edit?.editor) return;
        const key = evt.key.toLowerCase();
        const shortcut = (evt.metaKey || evt.ctrlKey) && !evt.altKey;
        const isPlainKey = !evt.ctrlKey && !evt.metaKey && !evt.altKey;
        const consume = () => {
          evt.preventDefault();
          evt.stopPropagation();
        };
        if (shortcut && key === "c") {
          onCopy?.();
        } else if (edit && isPlainKey && (key === "enter" || key === "tab")) {
          consume();
          commit();
        } else if (
          edit &&
          (key === "escape" || (shortcut && !evt.shiftKey && key === "z"))
        ) {
          // Cmd+Z discards the edit, not the table's latest change
          consume();
          discard();
        } else if (isArrowKey(evt.key)) {
          if (evt.shiftKey) {
            // an edit goes on, with the cells added
            consume();
            onExtend?.(evt.key);
          } else if (multiple) {
            // the table moves the focused cell
            commit();
          } else {
            // it does so here too, and the block goes
            onDismiss?.();
          }
        } else if (key === "escape") {
          consume();
          onClear?.();
        } else if (isPlainKey && canEdit?.()) {
          // keys that edit the block are not for the table's focused cell
          if (key === "enter" || key === "f2") {
            consume();
            if (edit === undefined) changeEdit({});
          } else if (key === "delete" || key === "backspace") {
            consume();
            if (edit) {
              changeEdit({ editor: true, value: "" });
            } else {
              clearCells();
            }
          } else if (isCharacterKey(evt.key)) {
            consume();
            changeEdit({ editor: true, value: evt.key });
          }
        }
      },
      [
        canEdit,
        changeEdit,
        clearCells,
        commit,
        discard,
        multiple,
        onClear,
        onCopy,
        onDismiss,
        onExtend,
      ],
    );

    const handleEditorKeyDown = useCallback(
      (evt: KeyboardEvent<HTMLInputElement>) => {
        // keys typed in the editor are for the editor, not the table
        evt.stopPropagation();
        if (evt.key === "Enter" || evt.key === "Tab") {
          evt.preventDefault();
          commit();
        } else if (evt.key === "Escape") {
          discard();
        }
      },
      [commit, discard],
    );

    // The table scrolls to the block, so focus must not
    const isEditorOpen = edit?.editor === true;
    useLayoutEffect(() => {
      if (isEditorOpen) editorRef.current?.focus({ preventScroll: true });
    }, [isEditorOpen]);

    const handleFocus = useCallback<FocusEventHandler>((evt) => {
      if (evt.target === blockRef.current && editRef.current?.editor) {
        editorRef.current?.focus({ preventScroll: true });
      }
    }, []);

    /** Moving focus away commits the edit, as it does for a single cell. */
    const handleBlur = useCallback<FocusEventHandler>(
      (evt) => {
        const { current: block } = blockRef;
        if (
          !isAddingCells?.() &&
          !block?.contains(evt.relatedTarget) &&
          // when the window loses focus, the block is still the active element
          !block?.contains(document.activeElement)
        ) {
          commit();
        }
      },
      [commit, isAddingCells],
    );

    const onContextMenu = useCallback<MouseEventHandler>(() => {
      console.log("on cvontext menu");
    }, []);

    return (
      <div
        {...htmlAttributes}
        className={cx(classBase, className)}
        data-editing={edit ? "true" : undefined}
        data-multiple={multiple ? "true" : undefined}
        ref={useForkRef(blockRef, forwardedRef)}
        onBlur={handleBlur}
        onContextMenu={onContextMenu}
        onFocus={handleFocus}
        onKeyDown={handleKeyDown}
        tabIndex={0}
      >
        {edit?.editor ? (
          <Input
            bordered
            className={`${classBase}-editor`}
            inputProps={{
              "aria-label": "Value for the selected cells",
              onKeyDown: handleEditorKeyDown,
              title: edit.error,
            }}
            inputRef={editorRef}
            onChange={(evt) =>
              changeEdit({
                editor: true,
                value: (evt.target as HTMLInputElement).value,
              })
            }
            validationStatus={edit.error ? "error" : undefined}
            value={edit.value}
          />
        ) : null}
      </div>
    );
  },
);
