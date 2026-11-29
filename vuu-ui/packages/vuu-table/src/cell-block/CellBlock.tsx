import { Input, useForkRef } from "@salt-ds/core";
import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import type { RpcResult } from "@vuu-ui/vuu-protocol-types";
import { isArrowKey, isCharacterKey, isRpcError } from "@vuu-ui/vuu-utils";
import cx from "clsx";
import {
  type HTMLAttributes,
  type KeyboardEvent,
  type KeyboardEventHandler,
  type MouseEventHandler,
  forwardRef,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import cellBlockCss from "./CellBlock.css";

const classBase = "vuuCellBlock";

export interface CellBlockProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "onCopy"> {
  /** True when the block has a cell that can be edited. */
  canEdit?: () => boolean;
  debugName?: string;
  onCopy?: () => void;
  /** Called when an arrow key moves away from the block. */
  onDismiss?: () => void;
  /**
   * Sets every editable cell of the block to value, or clears them, when
   * value is null.
   */
  onEdit?: (value: string | null) => Promise<RpcResult>;
  /** Called when a pasted value becomes pending, or stops being pending. */
  onPendingChange?: (value?: string) => void;
}

type EditorState = { error?: string; value: string };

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
 * When its cells can be edited, pasting a single value puts every editable
 * cell in edit state, with that value. Enter or Tab sets them, as one
 * change; Escape or Cmd+Z (Ctrl+Z) discards the paste. Typing opens an
 * editor in the block, and Enter sets every editable cell to the value
 * typed, as one change; Delete or Backspace clears them. If a change is
 * rejected, the editor shows the value and the error.
 */
export const CellBlock = forwardRef<HTMLDivElement, CellBlockProps>(
  function CellBlock(
    {
      canEdit,
      className,
      onCopy,
      onDismiss,
      onEdit,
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
    const [editor, setEditor] = useState<EditorState | undefined>();
    const [pending, setPending] = useState<string | undefined>();
    const blockRef = useRef<HTMLDivElement>(null);

    const changePending = useCallback(
      (value?: string) => {
        setPending(value);
        onPendingChange?.(value);
      },
      [onPendingChange],
    );

    /** Resolves to true when every cell was edited. */
    const edit = useCallback(
      async (value: string | null) => {
        const response = await onEdit?.(value);
        if (response && isRpcError(response)) {
          setEditor({ error: response.errorMessage, value: value ?? "" });
          return false;
        }
        setEditor(undefined);
        return true;
      },
      [onEdit],
    );

    // With focus on the block, which is not editable, the browser's paste
    // event targets the document body.
    useEffect(() => {
      const handlePaste = (evt: ClipboardEvent) => {
        const { current: block } = blockRef;
        if (
          block !== null &&
          block === document.activeElement &&
          editor === undefined &&
          canEdit?.()
        ) {
          const value = singleValue(evt.clipboardData?.getData("text") ?? "");
          if (value !== undefined) {
            evt.preventDefault();
            changePending(value);
          }
        }
      };
      document.addEventListener("paste", handlePaste);
      return () => document.removeEventListener("paste", handlePaste);
    }, [canEdit, changePending, editor]);

    const handleKeyDown = useCallback<KeyboardEventHandler>(
      async (evt) => {
        const key = evt.key.toLowerCase();
        const shortcut = (evt.metaKey || evt.ctrlKey) && !evt.altKey;
        if (shortcut && key === "c") {
          onCopy?.();
        } else if (pending !== undefined && (key === "enter" || key === "tab")) {
          evt.preventDefault();
          evt.stopPropagation();
          changePending(undefined);
          edit(pending);
        } else if (
          pending !== undefined &&
          (key === "escape" || (shortcut && !evt.shiftKey && key === "z"))
        ) {
          // Cmd+Z discards the paste, not the table's latest change
          evt.preventDefault();
          evt.stopPropagation();
          changePending(undefined);
        } else if (editor === undefined && isArrowKey(evt.key)) {
          // the table moves the focused cell; the block goes
          if (!evt.shiftKey) onDismiss?.();
        } else if (editor === undefined && canEdit?.()) {
          // keys that edit the block are not for the table's focused cell
          if (evt.key === "Delete" || evt.key === "Backspace") {
            evt.preventDefault();
            evt.stopPropagation();
            changePending(undefined);
            edit(null);
          } else if (
            isCharacterKey(evt.key) &&
            !evt.ctrlKey &&
            !evt.metaKey &&
            !evt.altKey
          ) {
            evt.preventDefault();
            evt.stopPropagation();
            changePending(undefined);
            setEditor({ value: evt.key });
          }
        }
      },
      [canEdit, changePending, edit, editor, onCopy, onDismiss, pending],
    );

    const handleEditorKeyDown = useCallback(
      (evt: KeyboardEvent<HTMLInputElement>) => {
        // keys typed in the editor are for the editor, not the table
        evt.stopPropagation();
        if (evt.key === "Enter") {
          const cellBlock = evt.currentTarget.closest<HTMLElement>(
            `.${classBase}`,
          );
          edit(evt.currentTarget.value).then((edited) => {
            if (edited) cellBlock?.focus();
          });
        } else if (evt.key === "Escape") {
          setEditor(undefined);
          (evt.currentTarget.closest(`.${classBase}`) as HTMLElement)?.focus();
        }
      },
      [edit],
    );

    const onContextMenu = useCallback<MouseEventHandler>(() => {
      console.log("on cvontext menu");
    }, []);

    return (
      <div
        {...htmlAttributes}
        className={cx(classBase, className)}
        ref={useForkRef(blockRef, forwardedRef)}
        onContextMenu={onContextMenu}
        onKeyDown={handleKeyDown}
        tabIndex={0}
      >
        {editor ? (
          <Input
            bordered
            className={`${classBase}-editor`}
            inputProps={{
              "aria-label": "Value for the selected cells",
              autoFocus: true,
              onKeyDown: handleEditorKeyDown,
              title: editor.error,
            }}
            onChange={(evt) =>
              setEditor({ value: (evt.target as HTMLInputElement).value })
            }
            validationStatus={editor.error ? "error" : undefined}
            value={editor.value}
          />
        ) : null}
      </div>
    );
  },
);
