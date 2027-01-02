import VuuInstrumentTilesFeature from "feature-vuu-instrument-tiles";
import { FeaturePanel } from "./FeaturePanel";

export const DefaultInstrumentTilesFeature = () => {
  return (
    <FeaturePanel title="Instruments" height={500} width={700}>
      <VuuInstrumentTilesFeature />
    </FeaturePanel>
  );
};
