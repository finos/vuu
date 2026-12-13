import { getSchema } from "@vuu-ui/vuu-data-test";
import { InstrumentTilesFeature } from "../../features/InstrumentTiles.feature";
import { FeaturePanel } from "./FeaturePanel";

export const DefaultInstrumentTilesFeature = () => {
  const schema = getSchema("instrumentPrices");

  return (
    <FeaturePanel title="Instruments" height={500} width={700}>
      <InstrumentTilesFeature instrumentPricesSchema={schema} />
    </FeaturePanel>
  );
};
