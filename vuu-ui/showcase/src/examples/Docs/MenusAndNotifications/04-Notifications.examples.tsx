import { Button, Text, type ValidationStatus } from "@salt-ds/core";
import {
  isToastNotification,
  type NotificationInterceptor,
  NotificationOriginProvider,
  NotificationsProvider,
  useNotifications,
} from "@vuu-ui/vuu-notifications";
import { useCallback, useRef, useState } from "react";
import "./menu-examples.css";

const statuses: ValidationStatus[] = ["success", "info", "warning", "error"];

const ToastButtons = () => {
  const { showNotification } = useNotifications();

  return (
    <div className="docs-row">
      {statuses.map((status) => (
        <Button
          key={status}
          onClick={() =>
            showNotification({
              content: "Order 1001, AAPL.OQ",
              header: `This is ${status}`,
              status,
              type: "toast",
            })
          }
        >
          {status}
        </Button>
      ))}
    </div>
  );
};

export const Toasts = () => (
  <NotificationsProvider>
    <ToastButtons />
  </NotificationsProvider>
);

const ConnectionButtons = () => {
  const { hideNotification, showNotification } = useNotifications();
  const toastId = useRef<string>(undefined);

  const disconnect = () => {
    if (toastId.current === undefined) {
      toastId.current = showNotification({
        content: "Prices are not updating",
        dismissal: "manual",
        header: "Connection lost",
        status: "error",
        type: "toast",
      });
    }
  };

  const reconnect = () => {
    if (toastId.current !== undefined) {
      hideNotification(toastId.current);
      toastId.current = undefined;
    }
  };

  return (
    <div className="docs-row">
      <Button onClick={disconnect}>Lose connection</Button>
      <Button onClick={reconnect}>Reconnect</Button>
    </div>
  );
};

export const StayUntilHidden = () => (
  <NotificationsProvider>
    <ConnectionButtons />
  </NotificationsProvider>
);

const WorkspaceButtons = () => {
  const { hideNotification, showNotification } = useNotifications();

  const showMaintenance = () =>
    showNotification({
      content: (
        <div className="docs-row">
          <Text>Trading is closed for maintenance.</Text>
          <Button onClick={() => hideNotification()}>Close</Button>
        </div>
      ),
      status: "info",
      type: "workspace",
    });

  return (
    <>
      <Button onClick={showMaintenance}>Start maintenance</Button>
      <div className="docs-workspace" id="vuu-workspace-container">
        The workspace
      </div>
    </>
  );
};

export const CoverTheWorkspace = () => (
  <NotificationsProvider>
    <WorkspaceButtons />
  </NotificationsProvider>
);

const FillOrderButton = ({ label }: { label: string }) => {
  const { showNotification } = useNotifications();
  return (
    <Button
      onClick={() =>
        showNotification({
          header: `Filled in ${label}`,
          status: "success",
          type: "toast",
        })
      }
    >
      Fill an order in {label}
    </Button>
  );
};

/** Every notification goes in the history. Those from Research aren't shown. */
export const NotificationHistory = () => {
  const [history, setHistory] = useState<string[]>([]);

  const interceptor = useCallback<NotificationInterceptor>((notification) => {
    if (isToastNotification(notification)) {
      const moduleId = notification.origin?.moduleId;
      setHistory((items) => [...items, `${moduleId}: ${notification.header}`]);
      return moduleId === "research" ? "suppress" : "present";
    }
    return "present";
  }, []);

  return (
    <NotificationsProvider interceptor={interceptor}>
      <div className="docs-row">
        <NotificationOriginProvider moduleId="trading">
          <FillOrderButton label="Trading" />
        </NotificationOriginProvider>
        <NotificationOriginProvider moduleId="research">
          <FillOrderButton label="Research" />
        </NotificationOriginProvider>
      </div>
      <ol aria-label="History">
        {history.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ol>
    </NotificationsProvider>
  );
};
