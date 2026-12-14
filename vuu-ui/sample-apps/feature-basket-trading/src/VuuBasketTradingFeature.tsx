import { FlexItem, StackLayout } from "@salt-ds/core";
import { ContextPanelProvider } from "@vuu-ui/vuu-ui-controls";
import { BasketTableEdit } from "./basket-table-edit";
import { BasketTableLive } from "./basket-table-live";
import { BasketToolbar } from "./basket-toolbar";
import { EmptyBasketsPanel } from "./empty-baskets-panel";
import { useBasketTrading } from "./useBasketTrading";

import "./VuuBasketTradingFeature.css";

const classBase = "VuuBasketTradingFeature";

export type BasketStatus = "design" | "on-market";

export interface VuuBasketTradingFeatureProps {
  /** Identifies the saved state of the feature, in a @vuu-ui/workspace. */
  componentId?: string;
}

const VuuBasketTradingFeature = ({
  componentId,
}: VuuBasketTradingFeatureProps) => {
  const {
    basket,
    basketCount,
    basketDesignContextMenuConfig,
    basketSelectorProps,
    dataSourceBasketTradingConstituentJoin,
    dialog,
    editConfig,
    liveConfig,
    onClickAddBasket,
    onCommitBasketChange,
    onConfigChangeEdit,
    onConfigChangeLive,
    onDropInstrument,
    onSendToMarket,
    onTakeOffMarket,
  } = useBasketTrading(componentId);

  if (
    basketCount === -1 ||
    dataSourceBasketTradingConstituentJoin === undefined ||
    basketSelectorProps === undefined
  ) {
    // TODO loading
    return null;
  } else if (basketCount === 0) {
    return (
      <>
        <EmptyBasketsPanel onClickAddBasket={onClickAddBasket} />
        {dialog}
      </>
    );
  }

  const basketStatus: BasketStatus =
    basket?.status === "ON_MARKET" ? "on-market" : "design";

  return (
    <ContextPanelProvider>
      <StackLayout className={classBase} gap={0} style={{ height: "100%" }}>
        <BasketToolbar
          basket={basket}
          BasketSelectorProps={basketSelectorProps}
          basketStatus={basketStatus}
          onCommit={onCommitBasketChange}
          onSendToMarket={onSendToMarket}
          onTakeOffMarket={onTakeOffMarket}
        />
        <FlexItem grow={1} style={{ minHeight: 0 }}>
          {basketStatus === "on-market" ? (
            <BasketTableLive
              config={liveConfig}
              dataSource={dataSourceBasketTradingConstituentJoin}
              onConfigChange={onConfigChangeLive}
            />
          ) : (
            <BasketTableEdit
              config={editConfig}
              contextMenuConfig={basketDesignContextMenuConfig}
              dataSource={dataSourceBasketTradingConstituentJoin}
              onConfigChange={onConfigChangeEdit}
              onDrop={onDropInstrument}
            />
          )}
        </FlexItem>
      </StackLayout>
      {dialog}
    </ContextPanelProvider>
  );
};

export default VuuBasketTradingFeature;
