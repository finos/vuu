import { getSchema } from "@vuu-ui/vuu-data-test";
import { Feature } from "@vuu-ui/vuu-shell";
import { DynamicFeatureProps, registerComponent } from "@vuu-ui/vuu-utils";
import { InstrumentTilesFeature } from "../../features/InstrumentTiles.feature";
import { FeaturePanel } from "./FeaturePanel";

registerComponent("InstrumentTilesFeature", InstrumentTilesFeature, "view");

export const DefaultInstrumentTilesFeature = () => {
  const schema = getSchema("instrumentPrices");

  return (
    <FeaturePanel title="Instruments" height={500} width={700}>
      <InstrumentTilesFeature instrumentPricesSchema={schema} />
    </FeaturePanel>
  );
};

type Environment = "development" | "production";
const env = process.env.NODE_ENV as Environment;
const featurePropsForEnv: Record<Environment, DynamicFeatureProps> = {
  development: {
    url: "/src/features/InstrumentTiles.feature",
  },
  production: {
    url: "/features/InstrumentTilesFeature.feature.js",
    css: "/features/InstrumentTilesFeature.feature.css",
  },
};

export const InstrumentTilesFeatureAsFeature = () => {
  const { url, css } = featurePropsForEnv[env];
  const instrumentPricesSchema = getSchema("instrumentPrices");

  return (
    <FeaturePanel title="Instruments" height={500} width={700}>
      <Feature
        ComponentProps={{ instrumentPricesSchema }}
        url={url}
        css={css}
      />
    </FeaturePanel>
  );
};
InstrumentTilesFeatureAsFeature.displayName = "InstrumentTiles";
