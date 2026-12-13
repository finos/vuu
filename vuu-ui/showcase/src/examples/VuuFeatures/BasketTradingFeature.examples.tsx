import { LocalDataSourceProvider } from "@vuu-ui/vuu-data-test";
import {
  type LookupTableProvider,
  ShellContext,
  type ShellContextProps,
} from "@vuu-ui/vuu-utils";
import BasketTradingFeature from "../../features/BasketTrading.feature";
import { FeaturePanel } from "./FeaturePanel";

const getLookupValues: LookupTableProvider = (table) => {
  if (table.table === "algoType") {
    return [
      { label: "Sniper", value: 0 },
      { label: "Dark Liquidity", value: 1 },
      { label: "VWAP", value: 2 },
      { label: "POV", value: 3 },
      { label: "Dynamic CLose", value: 4 },
    ];
  } else if (table.table === "priceStrategyType") {
    return [
      { label: "Peg to Near Touch", value: 0 },
      { label: "Far Touch", value: 1 },
      { label: "Limit", value: 2 },
      { label: "Algo", value: 3 },
    ];
  }
  return [];
};

const shellContext: ShellContextProps = { getLookupValues };

export const DefaultBasketTradingFeature = () => (
  <LocalDataSourceProvider>
    <ShellContext.Provider value={shellContext}>
      <FeaturePanel title="Basket Trading" height={600} width={1260}>
        <BasketTradingFeature />
      </FeaturePanel>
    </ShellContext.Provider>
  </LocalDataSourceProvider>
);
