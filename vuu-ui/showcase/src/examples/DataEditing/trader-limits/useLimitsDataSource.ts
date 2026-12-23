import { useData } from "@vuu-ui/vuu-utils";
import { useMemo } from "react";
import {
  LIMIT_DEFINITIONS_TABLE,
  limitColumnNames,
  limitsSessionConfig,
} from "./trader-limits-config";

/**
 * The limit definitions table, on local or remote data, as chosen in the
 * showcase. Edit mode edits a session table, configured by
 * `limitsSessionConfig`.
 */
export const useLimitsDataSource = () => {
  const { VuuDataSource } = useData();
  return useMemo(
    () =>
      new VuuDataSource({
        columns: limitColumnNames,
        session: limitsSessionConfig,
        table: LIMIT_DEFINITIONS_TABLE,
      }),
    [VuuDataSource],
  );
};
