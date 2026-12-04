import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import { isValidNumber, numericFormatter } from "@vuu-ui/vuu-utils";
import cx from "clsx";
import { type HTMLAttributes, memo, useMemo } from "react";
import { Icon } from "../icon-button";
import { usePriceMove } from "./usePriceMove";

import tickingPriceCss from "./TickingPrice.css";

const classBase = "vuuTickingPrice";

export type FlashStyle = "background" | "text" | "arrow";

export interface TickingPriceProps
  extends Omit<HTMLAttributes<HTMLOutputElement>, "children"> {
  /**
   * Splits an FX rate the way dealers read it: the last digit (fractional
   * pip) is raised, the two before it (the pips) are large.
   */
  bigFigure?: boolean;
  /**
   * Decimal places shown, zero padded. A move smaller than this does not
   * flash. Default 2.
   */
  decimals?: number;
  /**
   * How a move shows. background (default): the price flashes the colour of
   * the move, then holds that colour as text. text: the price takes the
   * colour of the move, no flash. arrow: only the arrow is coloured.
   */
  flashStyle?: FlashStyle;
  price?: number;
}

const flashStyleClass: Record<FlashStyle, string> = {
  background: `${classBase}-flashBackground`,
  text: `${classBase}-flashText`,
  arrow: `${classBase}-flashArrow`,
};

const getFormatter = (decimals: number) =>
  numericFormatter({
    type: {
      name: "number",
      formatting: { decimals, zeroPad: true },
    },
  });

const splitBigFigure = (formattedPrice: string) => {
  const end = formattedPrice.length;
  return [
    formattedPrice.slice(0, end - 3),
    formattedPrice.slice(end - 3, end - 1),
    formattedPrice.slice(end - 1),
  ];
};

export interface TickingPriceBaseProps extends TickingPriceProps {
  /** sits on the read-only surface of a FormField */
  inFormField?: boolean;
}

/**
 * TickingPrice without FormField awareness, so a TickingPricePair can hold
 * two of them in one FormField.
 */
export const TickingPriceBase = memo(function TickingPriceBase({
  bigFigure = false,
  className,
  decimals = 2,
  flashStyle = "background",
  inFormField = false,
  price,
  ...htmlAttributes
}: TickingPriceBaseProps) {
  const targetWindow = useWindow();
  useComponentCssInjection({
    testId: "vuu-ticking-price",
    css: tickingPriceCss,
    window: targetWindow,
  });

  const { direction, flash, hot } = usePriceMove(price, decimals);
  const format = useMemo(() => getFormatter(decimals), [decimals]);

  const hasPrice = isValidNumber(price);
  const formattedPrice = hasPrice ? format(price) : "—";

  return (
    <output
      aria-live="off"
      {...htmlAttributes}
      className={cx(classBase, className, flashStyleClass[flashStyle], {
        [`${classBase}-formField`]: inFormField,
        [`${classBase}-noPrice`]: !hasPrice,
        [`${classBase}-${direction}`]: direction,
        [`${classBase}-${flash}`]: flash && flashStyle === "background",
        [`${classBase}-hot`]: hot && flashStyle === "background",
      })}
    >
      <Icon aria-hidden className={`${classBase}-arrow`} name="price-arrow" />
      {bigFigure && hasPrice ? (
        <BigFigure formattedPrice={formattedPrice} />
      ) : (
        <span className={`${classBase}-value`}>{formattedPrice}</span>
      )}
    </output>
  );
});

const BigFigure = ({ formattedPrice }: { formattedPrice: string }) => {
  const [handle, pips, fractionalPip] = splitBigFigure(formattedPrice);
  return (
    <span className={`${classBase}-value ${classBase}-bigFigure`}>
      <span className={`${classBase}-handle`}>{handle}</span>
      <span className={`${classBase}-pips`}>{pips}</span>
      <span className={`${classBase}-fractionalPip`}>{fractionalPip}</span>
    </span>
  );
};
