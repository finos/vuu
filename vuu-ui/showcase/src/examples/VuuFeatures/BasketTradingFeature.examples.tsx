import {
  ContextPanel,
  type ContextPanelProps,
  ContextPanelProvider,
  type ShowContextPanel,
} from "@vuu-ui/core";
import { FlexItem, FlexLayout } from "@salt-ds/core";
import { LocalDataSourceProvider } from "@vuu-ui/vuu-data-test";
import { DragDropProvider } from "@vuu-ui/vuu-utils/react";
import { isValidElement, type ReactNode, useCallback, useState } from "react";
import BasketTradingFeature from "../../features/BasketTrading.feature";
import { FeaturePanel } from "./FeaturePanel";

const WithContextPanel = ({ children }: { children: ReactNode }) => {
  const [panel, setPanel] = useState<ContextPanelProps>();
  const showContextPanel = useCallback<ShowContextPanel>((content, title) => {
    if (isValidElement(content)) {
      setPanel({ content, expanded: true, title });
    }
  }, []);
  const hideContextPanel = useCallback(() => setPanel(undefined), []);

  return (
    <ContextPanelProvider
      hideContextPanel={hideContextPanel}
      showContextPanel={showContextPanel}
    >
      <FlexLayout gap={0} style={{ height: 600, width: 1260 }}>
        <FlexItem grow={1} style={{ minWidth: 0 }}>
          {children}
        </FlexItem>
        <ContextPanel {...panel} />
      </FlexLayout>
    </ContextPanelProvider>
  );
};

export const DefaultBasketTradingFeature = () => (
  <LocalDataSourceProvider>
    {/* Instruments can be dragged from the context panel to the basket. */}
    <DragDropProvider>
      <WithContextPanel>
        <FeaturePanel title="Basket Trading">
          <BasketTradingFeature />
        </FeaturePanel>
      </WithContextPanel>
    </DragDropProvider>
  </LocalDataSourceProvider>
);
