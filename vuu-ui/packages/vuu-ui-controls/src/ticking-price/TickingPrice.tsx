import { useFormFieldProps } from "@salt-ds/core";
import type { TickingPriceProps } from "./TickingPriceBase";
import { TickingPriceBase } from "./TickingPriceBase";

export type { FlashStyle, TickingPriceProps } from "./TickingPriceBase";

/**
 * A live price that shows how it last moved. Standalone, for use outside a
 * Table. Inside a Salt FormField it takes the field's label and helper text.
 */
export const TickingPrice = (props: TickingPriceProps) => {
  const { a11yProps } = useFormFieldProps();
  return (
    <TickingPriceBase
      {...a11yProps}
      {...props}
      inFormField={a11yProps !== undefined}
    />
  );
};
