import type { Mode } from "@salt-ds/core";
import { useCallback, useState } from "react";

/** The light or dark mode chosen by a user, kept in the browser. */
export const useThemeMode = (username: string) => {
  const storageKey = `app-vuu-example:${username}:theme-mode`;
  const [themeMode, setThemeMode] = useState<Mode>(() =>
    localStorage.getItem(storageKey) === "dark" ? "dark" : "light",
  );
  const toggleThemeMode = useCallback(() => {
    const newMode = themeMode === "dark" ? "light" : "dark";
    localStorage.setItem(storageKey, newMode);
    setThemeMode(newMode);
  }, [storageKey, themeMode]);
  return { themeMode, toggleThemeMode };
};
