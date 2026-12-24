import { Button } from "@salt-ds/core";
import {
  type ConnectionStatusSource,
  NotificationsProvider,
  useLostConnection,
} from "@vuu-ui/vuu-notifications";
import { EventEmitter } from "@vuu-ui/vuu-utils";
import { useState } from "react";

class SimulatedConnection
  extends EventEmitter<{ "connection-status": (status: string) => void }>
  implements ConnectionStatusSource
{
  connected = true;
}

const connection = new SimulatedConnection();

const LostConnectionMonitor = () => {
  useLostConnection(connection);
  return null;
};

const ConnectionButtons = () => {
  const [monitoring, setMonitoring] = useState(true);
  return (
    <>
      {monitoring ? <LostConnectionMonitor /> : null}
      <Button
        onClick={() => {
          connection.emit("connection-status", "disconnected");
          setTimeout(
            () => connection.emit("connection-status", "reconnected"),
            2000,
          );
        }}
      >
        Lose connection
      </Button>
      <Button onClick={() => setMonitoring(false)}>Stop monitoring</Button>
    </>
  );
};

/**
 * The button stands in for a connection to a Vuu server that is lost, and
 * returns after two seconds.
 */
export const LostConnection = () => (
  <NotificationsProvider>
    <ConnectionButtons />
  </NotificationsProvider>
);
