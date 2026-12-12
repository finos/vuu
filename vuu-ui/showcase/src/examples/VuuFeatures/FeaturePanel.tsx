import { GridLayout, GridLayoutItem } from "@vuu-ui/grid-layout";
import { type ReactElement, useId } from "react";

export interface FeaturePanelProps {
  children: ReactElement;
  height?: number | string;
  title: string;
  width?: number | string;
}

/** A GridLayout with a single item, hosting a feature below a title. */
export const FeaturePanel = ({
  children,
  height = "100%",
  title,
  width = "100%",
}: FeaturePanelProps) => {
  const id = useId();
  return (
    <GridLayout
      colsAndRows={{ cols: ["1fr"], rows: ["1fr"] }}
      id={`feature-panel-${id}`}
      style={{ height, width }}
    >
      <GridLayoutItem
        header
        id={`feature-${id}`}
        style={{ gridArea: "1/1/2/2" }}
        title={title}
      >
        {children}
      </GridLayoutItem>
    </GridLayout>
  );
};
