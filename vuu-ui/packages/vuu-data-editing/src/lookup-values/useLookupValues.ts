import type { VuuTable } from "@vuu-ui/vuu-protocol-types";
import { useEffect } from "react";
import type { OptionMap } from "./lookup-utils";
import { MAX_LOOKUP_ROWS } from "./LookupStore";
import { useLookupOptions } from "./useLookupOptions";

export {
  lookupOptionsFromRows,
  type LookupOption,
  type OptionMap,
} from "./lookup-utils";

export interface LookupValuedHookProps {
  enabled: boolean;
  optionMap?: OptionMap;
  table?: VuuTable;
}

export const useLookupValues = ({
  enabled,
  optionMap,
  table,
}: LookupValuedHookProps) => {
  if (enabled && (optionMap === undefined || table === undefined)) {
    throw Error("[useLookupValues] optionsMap and Table must be provided");
  }

  const { error, options } = useLookupOptions({
    enabled,
    maxRows: MAX_LOOKUP_ROWS,
    optionMap,
    table,
  });

  useEffect(() => {
    if (error) {
      console.error(error.message);
    }
  }, [error]);

  return options;
};
