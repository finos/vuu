import { limitsModule } from "@vuu-ui/vuu-data-test";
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
 * Defines `window.activatePendingLimits` while the page runs on local data,
 * and returns whether it is available. It is not part of the Vuu api, so it
 * is reached through window, e.g. from a button, devtools or a test.
 */
export const useNextBusinessDay = () => {
  const { isLocalData } = useData();
  useEffect(() => {
    if (!isLocalData) return;
    window.activatePendingLimits = () => limitsModule.activatePendingLimits();
    return () => {
      delete window.activatePendingLimits;
    };
  }, [isLocalData]);
  return isLocalData;
};

export const activatePendingLimits = () => window.activatePendingLimits?.();
