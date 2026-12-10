import { Text, type ValidationStatus } from "@salt-ds/core";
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

const hostOf = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};

/**
 * The state of the connection to the Vuu server and the server's label, or
 * its host; the full websocket url is in the tooltip. Compact shows the
 * status dot alone.
 */
export const ConnectionStatusPill = ({
  compact = false,
  label: serverLabel,
  url,
}: {
  compact?: boolean;
  label?: string;
  url: string;
}) => {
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
  const dot = <span aria-hidden className="vuuExplorerConnection-dot" />;
  return (
    <span
      aria-label={`Server connection: ${label}, ${serverLabel ?? url}`}
      className="vuuExplorerConnection"
      data-status={status}
      role="status"
      title={url}
    >
      {compact ? (
        dot
      ) : (
        <>
          {/* The dot is in the text, centred on its lowercase letters. */}
          <Text className="vuuExplorerConnection-state" styleAs="label">
            {dot}
            <strong>{label}</strong>
          </Text>
          <Text
            className="vuuExplorerConnection-url"
            color="secondary"
            styleAs="label"
          >
            {serverLabel ?? hostOf(url)}
          </Text>
        </>
      )}
    </span>
  );
};
