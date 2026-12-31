import type { RpcResponseHandler } from "@vuu-ui/vuu-data-types";
import type {
  DefaultColumnConfiguration,
  DefaultTableConfiguration,
} from "@vuu-ui/vuu-table-types";
import { createContext, useContext } from "react";

export interface ShellContextProps {
  getDefaultColumnConfig?: DefaultColumnConfiguration;
  getDefaultTableConfig?: DefaultTableConfiguration;
  handleRpcResponse?: RpcResponseHandler;
}

const defaultConfig = {};

export const ShellContext = createContext<ShellContextProps>(defaultConfig);

export const useShellContext = () => {
  return useContext(ShellContext);
};
