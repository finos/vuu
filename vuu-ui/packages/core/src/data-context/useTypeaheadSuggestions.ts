import type { DataSource, SuggestionFetcher } from "@vuu-ui/vuu-data-types";
import type {
  TypeaheadParams,
  VuuRpcServiceRequest,
} from "@vuu-ui/vuu-protocol-types";
import { useDataSource } from "./DataSourceProvider";
import { useCallback } from "react";

/**
 * Fetches typeahead suggestions through a viewport: the data source passed,
 * otherwise the one from DataSourceProvider. The server takes the values from
 * the viewport's rows, so a filtered viewport suggests filtered values.
 */
export const useTypeaheadSuggestions = (dataSourceProp?: DataSource) => {
  const contextDataSource = useDataSource(false);
  const dataSource = dataSourceProp ?? contextDataSource;
  return useCallback<SuggestionFetcher>(
    async ([{ module, table }, column, starts]: TypeaheadParams) => {
      if (dataSource === undefined) {
        console.warn(
          `[useTypeaheadSuggestions] no dataSource provided (use DataSourceProvider)`,
        );
        return false;
      }
      const rpcMessage: Omit<VuuRpcServiceRequest, "context"> =
        starts === undefined
          ? {
              params: {
                column,
                module,
                table,
              },
              rpcName: "getUniqueFieldValues",
              type: "RPC_REQUEST",
            }
          : {
              params: {
                column,
                module,
                starts,
                table,
              },
              rpcName: "getUniqueFieldValuesStartingWith",
              type: "RPC_REQUEST",
            };

      try {
        // We don't just return rpcCall . In the case of an
        // error we will be returning the rejected promise, bypassing
        // the catch block below.
        const response = await dataSource.rpcRequest?.(rpcMessage);
        if (response?.type === "SUCCESS_RESULT") {
          return response.data as string[];
        } else {
          return false;
        }
      } catch (err) {
        return false;
      }
    },
    [dataSource],
  );
};
