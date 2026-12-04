import { useFormFieldProps } from "@salt-ds/core";
import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import { isValidNumber } from "@vuu-ui/vuu-utils";
import cx from "clsx";
import { type HTMLAttributes, useId } from "react";
import { type FlashStyle, TickingPriceBase } from "./TickingPriceBase";

import tickingPricePairCss from "./TickingPricePair.css";

const classBase = "vuuTickingPricePair";

export interface TickingPricePairProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  ask?: number;
  bid?: number;
  /** see TickingPrice */
  bigFigure?: boolean;
  /** Decimal places shown, zero padded. Default 2. */
  decimals?: number;
  /** see TickingPrice */
  flashStyle?: FlashStyle;
  /** Show the spread between bid and ask, in pips with bigFigure. Default true. */
  showSpread?: boolean;
}

const getSpread = (
  bid: number | undefined,
  ask: number | undefined,
  decimals: number,
  bigFigure: boolean,
) => {
  if (isValidNumber(bid) && isValidNumber(ask)) {
    const spread = ask - bid;
    return bigFigure
      ? (spread * 10 ** (decimals - 1)).toFixed(1)
      : spread.toFixed(decimals);
  }
  return "—";
};

/**
 * Best bid and ask, read as one quote. Each side flashes on its own.
 * Inside a Salt FormField it takes the field's label and helper text.
 */
export const TickingPricePair = ({
  ask,
  bid,
  bigFigure = false,
  className,
  decimals = 2,
  flashStyle,
  showSpread = true,
  ...htmlAttributes
}: TickingPricePairProps) => {
  const targetWindow = useWindow();
  useComponentCssInjection({
    testId: "vuu-ticking-price-pair",
    css: tickingPricePairCss,
    window: targetWindow,
  });
  const { a11yProps } = useFormFieldProps();
  const id = useId();

  return (
    <div
      {...a11yProps}
      {...htmlAttributes}
      className={cx(classBase, className, {
        [`${classBase}-formField`]: a11yProps !== undefined,
        [`${classBase}-bigFigure`]: bigFigure,
      })}
      role="group"
    >
      <div className={`${classBase}-side ${classBase}-bid`}>
        <span className={`${classBase}-label`} id={`${id}-bid`}>
          Bid
        </span>
        <TickingPriceBase
          aria-labelledby={`${id}-bid`}
          bigFigure={bigFigure}
          decimals={decimals}
          flashStyle={flashStyle}
          price={bid}
        />
      </div>
      {showSpread ? (
        <output
          aria-label="Spread"
          aria-live="off"
          className={`${classBase}-spread`}
        >
          {getSpread(bid, ask, decimals, bigFigure)}
        </output>
      ) : null}
      <div className={`${classBase}-side ${classBase}-ask`}>
        <span className={`${classBase}-label`} id={`${id}-ask`}>
          Ask
        </span>
        <TickingPriceBase
          aria-labelledby={`${id}-ask`}
          bigFigure={bigFigure}
          decimals={decimals}
          flashStyle={flashStyle}
          price={ask}
        />
      </div>
    </div>
  );
};
