import { Button } from "@salt-ds/core";
import { limitsModule } from "@vuu-ui/vuu-data-test";
import { useTableEditor } from "@vuu-ui/vuu-table-extras";
import { useData } from "@vuu-ui/vuu-utils";
import { useEffect } from "react";

declare global {
  interface Window {
    /**
     * Simulates the start of the next business day: Pending limits take
     * effect. Defined while a limits page runs on local data. On remote data
     * the server's admin api does this instead.
     */
    activatePendingLimits?: () => void;
  }
}

/**
 * Simulates the start of the next business day, when Pending limits become
 * Active. It is a showcase aid, not part of the limits page: on local data it
 * defines `window.activatePendingLimits`, which it calls, and which devtools
 * or a test can call too. It renders nothing on remote data. Disabled while
 * editing.
 */
export const NextBusinessDayButton = () => {
  const { isLocalData } = useData();
  const { isEditing } = useTableEditor() ?? {};
  useEffect(() => {
    if (!isLocalData) return;
    window.activatePendingLimits = () => limitsModule.activatePendingLimits();
    return () => {
      delete window.activatePendingLimits;
    };
  }, [isLocalData]);

  return isLocalData ? (
    <Button
      data-testid="next-business-day"
      disabled={isEditing}
      onClick={() => window.activatePendingLimits?.()}
    >
      Next business day
    </Button>
  ) : null;
};
