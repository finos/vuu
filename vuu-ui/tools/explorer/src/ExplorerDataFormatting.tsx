import { useApplicationState } from "@vuu-ui/core";
import {
  type DataFormattingDefaults,
  DataFormattingDefaultsProvider,
} from "@vuu-ui/vuu-table-extras";
import { type ReactNode, useCallback, useEffect, useState } from "react";

const KEY = "data-formatting-defaults";

/**
 * The user's default data formatting, kept in the application's saved
 * state and provided to every table.
 */
export const ExplorerDataFormatting = ({
  children,
}: {
  children: ReactNode;
}) => {
  const store = useApplicationState();
  const [defaults, setDefaults] = useState<DataFormattingDefaults>(
    () => (store.get(KEY) as DataFormattingDefaults | undefined) ?? {},
  );
  useEffect(() => {
    let current = true;
    store.ready.then(() => {
      const saved = store.get(KEY) as DataFormattingDefaults | undefined;
      if (current && saved) setDefaults(saved);
    });
    return () => {
      current = false;
    };
  }, [store]);

  const handleChange = useCallback(
    (updated: DataFormattingDefaults) => {
      setDefaults(updated);
      store.set(KEY, updated as never);
    },
    [store],
  );

  return (
    <DataFormattingDefaultsProvider defaults={defaults} onChange={handleChange}>
      {children}
    </DataFormattingDefaultsProvider>
  );
};
