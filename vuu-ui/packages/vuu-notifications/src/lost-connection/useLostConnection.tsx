import { useEffect, useRef } from "react";
import { NotificationType } from "../NotificationsContext";
import { useNotifications } from "../NotificationsProvider";
import { LostConnectionIndicator } from "./LostConnectionIndicator";

type ConnectionStatusListener = (status: string) => void;

/**
 * Reports the status of a connection to a Vuu server. The Vuu
 * ConnectionManager is one.
 */
export interface ConnectionStatusSource {
  readonly connected: boolean;
  on(event: "connection-status", listener: ConnectionStatusListener): void;
  removeListener(
    event: "connection-status",
    listener: ConnectionStatusListener,
  ): void;
}

/**
 * Shows a workspace notification while the connection to the server is lost,
 * and hides it when the connection returns. Use it once per application.
 */
export const useLostConnection = (source: ConnectionStatusSource) => {
  const { hideNotification, showNotification } = useNotifications();
  const isConnectedRef = useRef(source.connected);

  useEffect(() => {
    const handleConnectionStatus: ConnectionStatusListener = (status) => {
      const wasConnected = isConnectedRef.current;
      isConnectedRef.current =
        status === "connected" || status === "reconnected";

      if (wasConnected && status === "disconnected") {
        showNotification({
          content: <LostConnectionIndicator />,
          status: "error",
          type: NotificationType.Workspace,
        });
      } else if (!wasConnected && isConnectedRef.current) {
        hideNotification();
      }
    };
    source.on("connection-status", handleConnectionStatus);
    return () => {
      source.removeListener("connection-status", handleConnectionStatus);
    };
  }, [hideNotification, showNotification, source]);
};
