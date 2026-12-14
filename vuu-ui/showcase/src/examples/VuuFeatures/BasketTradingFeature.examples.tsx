import {
  ContextPanel,
  type ContextPanelProps,
  ContextPanelProvider,
  type ShowContextPanel,
} from "@vuu-ui/core";
import { FlexItem, FlexLayout } from "@salt-ds/core";
import { LocalDataSourceProvider } from "@vuu-ui/vuu-data-test";
import { DragDropProvider } from "@vuu-ui/vuu-ui-controls";
import {
  type LookupTableProvider,
  ShellContext,
  type ShellContextProps,
} from "@vuu-ui/vuu-utils";
import { isValidElement, type ReactNode, useCallback, useState } from "react";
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

// Instruments can be dragged from the context panel to the basket.
const dragSources = {
  "basket-instruments": { dropTargets: "basket-constituents" },
};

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
    <ShellContext.Provider value={shellContext}>
      <DragDropProvider dragSources={dragSources}>
        <WithContextPanel>
          <FeaturePanel title="Basket Trading">
            <BasketTradingFeature />
          </FeaturePanel>
        </WithContextPanel>
      </DragDropProvider>
    </ShellContext.Provider>
  </LocalDataSourceProvider>
);
