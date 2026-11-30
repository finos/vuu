import { Prompt, type PromptProps } from "@vuu-ui/vuu-ui-controls";
import { type ReactNode, useCallback, useRef, useState } from "react";

/** The text, icon and className of a confirmation Prompt. */
export interface ConfirmPromptProps {
  /** @default "Cancel" */
  cancelButtonLabel?: string;
  /** Added to the Prompt's className. */
  className?: string;
  /** @default "Confirm" */
  confirmButtonLabel?: string;
  /** Name of a Vuu icon, shown in the header. An empty string shows none. */
  icon?: string;
  message?: ReactNode;
  title?: string;
}

export interface PromptRequest<T> {
  resolve: (confirmed: boolean) => void;
  value: T;
}

/**
 * A pending request to confirm something. `ask` opens it, with a value for
 * the Prompt to show, and resolves once the user answers. Render the Prompt
 * while there is a `request`, and answer with `settle`. `ask` can be passed
 * as a `confirmSubmit` function; see `ConfirmSubmitPrompt`.
 */
export const usePromptRequest = <T,>() => {
  const [request, setRequest] = useState<PromptRequest<T>>();
  const requestRef = useRef(request);
  requestRef.current = request;

  const ask = useCallback(
    (value: T) =>
      new Promise<boolean>((resolve) => {
        setRequest({ resolve, value });
      }),
    [],
  );

  // settled once, by whichever of confirm, cancel or close comes first
  const settle = useCallback((confirmed: boolean) => {
    const current = requestRef.current;
    if (current) {
      requestRef.current = undefined;
      setRequest(undefined);
      current.resolve(confirmed);
    }
  }, []);

  return { ask, request, settle };
};

/** `Prompt` props, with a single `onSettle` in place of its callbacks. */
export interface ConfirmPromptBaseProps
  extends Omit<
    PromptProps,
    "onCancel" | "onClose" | "onConfirm" | "onOpenChange" | "open"
  > {
  /** Called once per answer: true for Confirm, false for Cancel or close. */
  onSettle: (confirmed: boolean) => void;
}

/** A Vuu `Prompt` that settles a confirmation request. */
export const ConfirmPrompt = ({
  children,
  icon,
  initialFocusedItem,
  onSettle,
  ...promptProps
}: ConfirmPromptBaseProps) => (
  <Prompt
    {...promptProps}
    icon={icon || undefined}
    initialFocusedItem={initialFocusedItem}
    onConfirm={() => {
      onSettle(true);
      // stops the Prompt closing itself, which would settle again
      return false;
    }}
    onOpenChange={(open) => {
      // Cancel, the close button and Escape all close the Prompt
      if (!open) {
        onSettle(false);
      }
    }}
    open
  >
    {children}
  </Prompt>
);
