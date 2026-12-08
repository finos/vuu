import { Tooltip } from "@salt-ds/core";
import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import { useCallback, useEffect, useRef, useState } from "react";

import copiedTooltipCss from "./CopiedTooltip.css";

const classBase = "vuuCopiedTooltip";

/** How long the confirmation shows, in milliseconds. */
const DISPLAY_TIME = 1000;

/** Longest copied text shown in full; longer text is cut short. */
const MAX_TEXT_LENGTH = 40;

/** The message for a copied value, showing the value. */
export const copiedTextMessage = (text: string) =>
  text.length > MAX_TEXT_LENGTH
    ? `Copied "${text.slice(0, MAX_TEXT_LENGTH - 1)}…"`
    : `Copied "${text}"`;

type Anchor = Pick<DOMRect, "height" | "left" | "top" | "width"> & {
  message: string;
};

/**
 * A brief "Copied" tooltip, shown above the cell or cell block whose
 * content has just been copied to the clipboard. With enabled false,
 * nothing is shown.
 */
export const useCopiedTooltip = (enabled = true) => {
  const targetWindow = useWindow();
  useComponentCssInjection({
    testId: "vuu-copied-tooltip",
    css: copiedTooltipCss,
    window: targetWindow,
  });

  const [anchor, setAnchor] = useState<Anchor | undefined>();
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const showCopied = useCallback(
    (el: HTMLElement, message = "Copied") => {
      if (!enabled) return;
      const { height, left, top, width } = el.getBoundingClientRect();
      clearTimeout(timerRef.current);
      setAnchor({ height, left, message, top, width });
      timerRef.current = setTimeout(() => setAnchor(undefined), DISPLAY_TIME);
    },
    [enabled],
  );

  const copiedTooltip = anchor ? (
    <Tooltip
      className={classBase}
      content={anchor.message}
      disableFocusListener
      disableHoverListener
      hideArrow
      hideIcon
      open
      placement="top"
    >
      <span
        aria-hidden
        className={`${classBase}-anchor`}
        style={{
          height: anchor.height,
          left: anchor.left,
          pointerEvents: "none",
          position: "fixed",
          top: anchor.top,
          width: anchor.width,
        }}
      />
    </Tooltip>
  ) : null;

  return { copiedTooltip, showCopied };
};
