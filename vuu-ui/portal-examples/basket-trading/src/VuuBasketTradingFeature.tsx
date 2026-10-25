import { FlexItem, StackLayout } from "@salt-ds/core";
import { SlotContextPanelProvider } from "@vuu-ui/core";
import { DragDropProvider } from "@vuu-ui/vuu-ui-controls";
import { BasketTableEdit } from "./basket-table-edit";
import { BasketTableLive } from "./basket-table-live";
import { BasketToolbar } from "./basket-toolbar";
import { EmptyBasketsPanel } from "./empty-baskets-panel";
import { BasketConstituentsContext } from "./basket-session";
import { useBasketTrading } from "./useBasketTrading";
import { ActiveBasketContext } from "./cell-renderers/col-header-add-symbol/ConstituentSearch";

import "./VuuBasketTradingFeature.css";

const classBase = "vuuBasketTradingFeature";

export type BasketStatus = "design" | "on-market";
const basketStatus: [BasketStatus, BasketStatus] = ["design", "on-market"];
const dragSources = {
  "basket-instruments": { dropTargets: "basket-constituents" },
};

const VuuBasketTradingFeature = () => {
  const basketTradingProps = useBasketTrading();
  if (basketTradingProps === undefined) {
    return null;
  }
  const {
    basket,
    basketCount,
    basketDesignContextMenuConfig,
    basketSelectorProps,
    dataSourceBasketConstituents,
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
  } = basketTradingProps;

  if (
    basketCount === -1 ||
    dataSourceBasketTradingConstituentJoin === undefined ||
    dataSourceBasketConstituents === undefined ||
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

  const activeTabIndex = basket?.status === "ON_MARKET" ? 1 : 0;

  return (
    <ActiveBasketContext.Provider value={basket?.instanceId}>
      <BasketConstituentsContext.Provider value={dataSourceBasketConstituents}>
        <SlotContextPanelProvider>
          <StackLayout className={classBase} gap={0} style={{ height: "100%" }}>
            <BasketToolbar
              basket={basket}
              BasketSelectorProps={basketSelectorProps}
              basketStatus={basketStatus[activeTabIndex]}
              onCommit={onCommitBasketChange}
              onSendToMarket={onSendToMarket}
              onTakeOffMarket={onTakeOffMarket}
            />
            <FlexItem className={`${classBase}-stack`} grow={1}>
              {activeTabIndex === 1 ? (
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
        </SlotContextPanelProvider>
      </BasketConstituentsContext.Provider>
    </ActiveBasketContext.Provider>
  );
};

const BasketTradingWithDragDrop = () => (
  <DragDropProvider dragSources={dragSources}>
    <VuuBasketTradingFeature />
  </DragDropProvider>
);

export default BasketTradingWithDragDrop;
