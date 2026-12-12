import { LocalDataSourceProvider } from "@vuu-ui/vuu-data-test";
import { Feature, ShellContextProvider } from "@vuu-ui/vuu-shell";
import {
  DynamicFeatureProps,
  LookupTableProvider,
  registerComponent,
} from "@vuu-ui/vuu-utils";
import { useCallback } from "react";
import BasketTradingFeature from "../../features/BasketTrading.feature";
import { FeaturePanel } from "./FeaturePanel";

registerComponent("BasketTradingFeature", BasketTradingFeature, "view");

export const DefaultBasketTradingFeature = () => {
  const getLookupValues = useCallback<LookupTableProvider>((table) => {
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
  }, []);

  return (
    <LocalDataSourceProvider>
      <ShellContextProvider value={{ getLookupValues }}>
        <FeaturePanel title="Basket Trading" height={600} width={1260}>
          <BasketTradingFeature />
        </FeaturePanel>
      </ShellContextProvider>
    </LocalDataSourceProvider>
  );
};

type Environment = "development" | "production";
const env = process.env.NODE_ENV as Environment;
const featurePropsForEnv: Record<Environment, DynamicFeatureProps> = {
  development: {
    url: "/src/features/BasketTrading.feature",
  },
  production: {
    url: "/features/TableNext.feature.js",
    css: "/features/TableNext.feature.css",
  },
};

export const BasketTradingFeatureAsFeature = () => {
  const { url, css } = featurePropsForEnv[env];
  return (
    <LocalDataSourceProvider>
      <FeaturePanel title="Basket Trading" height={600} width={1260}>
        <Feature url={url} css={css} />
      </FeaturePanel>
    </LocalDataSourceProvider>
  );
};
BasketTradingFeatureAsFeature.displayName = "BasketTrading";
