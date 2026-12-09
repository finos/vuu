import { StatusIndicator, Text, type ValidationStatus } from "@salt-ds/core";
import {
  ConnectionManager,
  type ConnectionStatus,
} from "@vuu-ui/vuu-data-remote";
import { useEffect, useState } from "react";

const describe = (
  status: ConnectionStatus,
): { label: string; status: ValidationStatus } => {
  switch (status) {
    case "connected":
    case "reconnected":
      return { label: "Connected", status: "success" };
    case "connecting":
    case "websocket-open":
      return { label: "Connecting", status: "warning" };
    case "reconnecting":
      return { label: "Reconnecting", status: "warning" };
    default:
      return { label: "Disconnected", status: "error" };
  }
};

/** The state of the connection to the Vuu server, and its websocket url. */
export const ConnectionStatusPill = ({ url }: { url: string }) => {
  const [connectionStatus, setConnectionStatus] = useState(
    ConnectionManager.connectionStatus,
  );
  useEffect(() => {
    setConnectionStatus(ConnectionManager.connectionStatus);
    ConnectionManager.on("connection-status", setConnectionStatus);
    return () => {
      ConnectionManager.removeListener(
        "connection-status",
        setConnectionStatus,
      );
    };
  }, []);

  const { label, status } = describe(connectionStatus);
  return (
    <span
      aria-label={`Server connection: ${label}, ${url}`}
      className="vuuExplorerConnection"
      data-status={status}
      role="status"
    >
      <StatusIndicator status={status} />
      <Text styleAs="label">
        <strong>{label}</strong>
      </Text>
      <Text
        className="vuuExplorerConnection-url"
        color="secondary"
        styleAs="label"
      >
        {url}
      </Text>
    </span>
  );
};
