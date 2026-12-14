import type {
  DataSource,
  DataSourceConfig,
  TableSchema,
} from "@vuu-ui/vuu-data-types";
import { useCallback, useEffect, useState } from "react";
import { useNotifications } from "@vuu-ui/vuu-notifications";
import { useData } from "@vuu-ui/core";
import { buildColumnMap, type ColumnMap } from "@vuu-ui/vuu-utils";
import type { VuuRpcServiceRequest } from "@vuu-ui/vuu-protocol-types";

type BasketTableState = {
  basketSchema: TableSchema;
  basketTradingMap: ColumnMap;
  dataSourceBasketTradingControl: DataSource;
  dataSourceBasketTradingSearch: DataSource;
  dataSourceBasketTradingConstituentJoin: DataSource;
};

const module = "BASKET";
const title = "Basket Trading";

const columnNames = ({ columns }: TableSchema) => columns.map((c) => c.name);

export const useBasketTradingDataSources = ({
  basketInstanceId,
}: {
  basketInstanceId?: string;
}) => {
  const [basketState, setBasketState] = useState<BasketTableState>();
  const { showNotification } = useNotifications();
  const { getServerAPI, VuuDataSource } = useData();

  useEffect(() => {
    let disposed = false;
    let dataSources: DataSource[] = [];

    const createDataSources = async () => {
      const serverAPI = await getServerAPI();
      const [
        basketSchema,
        basketTradingSchema,
        basketTradingConstituentJoinSchema,
      ] = await Promise.all([
        serverAPI.getTableSchema({ module, table: "basket" }),
        serverAPI.getTableSchema({ module, table: "basketTrading" }),
        serverAPI.getTableSchema({
          module,
          table: "basketTradingConstituentJoin",
        }),
      ]);

      if (disposed) {
        return;
      }

      const filterSpec: DataSourceConfig["filterSpec"] = basketInstanceId
        ? {
            filter: `instanceId = "${basketInstanceId}"`,
          }
        : undefined;

      const dataSourceBasketTradingControl = new VuuDataSource({
        bufferSize: 0,
        filterSpec,
        table: basketTradingSchema.table,
        columns: columnNames(basketTradingSchema),
        title,
      });

      const dataSourceBasketTradingSearch = new VuuDataSource({
        bufferSize: 100,
        table: basketTradingSchema.table,
        columns: columnNames(basketTradingSchema),
        title,
      });

      const dataSourceBasketTradingConstituentJoin = new VuuDataSource({
        bufferSize: 100,
        filterSpec,
        table: basketTradingConstituentJoinSchema.table,
        columns: columnNames(basketTradingConstituentJoinSchema),
        title,
      });

      dataSources = [
        dataSourceBasketTradingControl,
        dataSourceBasketTradingSearch,
        dataSourceBasketTradingConstituentJoin,
      ];

      setBasketState({
        basketSchema,
        basketTradingMap: buildColumnMap(
          dataSourceBasketTradingControl.columns,
        ),
        dataSourceBasketTradingControl,
        dataSourceBasketTradingSearch,
        dataSourceBasketTradingConstituentJoin,
      });
    };

    createDataSources();

    return () => {
      disposed = true;
      for (const dataSource of dataSources) {
        dataSource.unsubscribe();
      }
    };
  }, [VuuDataSource, basketInstanceId, getServerAPI]);

  const handleSendToMarket = useCallback(
    (basketInstanceId: string) => {
      basketState?.dataSourceBasketTradingControl
        .rpcRequest?.({
          params: { basketInstanceId },
          rpcName: "sendToMarket",
          type: "RPC_REQUEST",
        } as Omit<VuuRpcServiceRequest, "context">)
        .then((response) => {
          if (response?.type === "ERROR_RESULT") {
            showNotification({
              content: "Please contact your support team",
              header: "Failed to Send to market",
              status: "error",
              type: "toast",
            });
            console.error(response.errorMessage);
          }
        });
    },
    [basketState, showNotification],
  );

  const handleTakeOffMarket = useCallback(
    (basketInstanceId: string) => {
      basketState?.dataSourceBasketTradingControl
        .rpcRequest?.({
          params: { basketInstanceId },
          rpcName: "takeOffMarket",
          type: "RPC_REQUEST",
        } as Omit<VuuRpcServiceRequest, "context">)
        .then((response) => {
          if (response?.type === "ERROR_RESULT") {
            showNotification({
              content: "Please contact your support team",
              header: "Failed to take off market",
              status: "error",
              type: "toast",
            });
            console.error(response.errorMessage);
          }
        });
    },
    [basketState, showNotification],
  );

  return {
    ...basketState,
    onSendToMarket: handleSendToMarket,
    onTakeOffMarket: handleTakeOffMarket,
  };
};
