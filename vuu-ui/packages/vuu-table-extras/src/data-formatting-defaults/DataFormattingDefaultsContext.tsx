import { createContext, type ReactNode, useContext, useMemo } from "react";
import type { DataFormattingDefaults } from "./dataFormattingDefaults";

export interface DataFormattingDefaultsContextValue {
  defaults: DataFormattingDefaults;
  /** Absent where the application offers no defaults. */
  onChange?: (defaults: DataFormattingDefaults) => void;
}

const NO_DEFAULTS: DataFormattingDefaultsContextValue = { defaults: {} };

const DataFormattingDefaultsContext =
  createContext<DataFormattingDefaultsContextValue>(NO_DEFAULTS);

export interface DataFormattingDefaultsProviderProps {
  children: ReactNode;
  defaults: DataFormattingDefaults;
  /** Invoked with the new defaults; the application keeps and saves them. */
  onChange: (defaults: DataFormattingDefaults) => void;
}

/**
 * Default formatting by data type, for the columns of every table below
 * that don't set their own.
 */
export const DataFormattingDefaultsProvider = ({
  children,
  defaults,
  onChange,
}: DataFormattingDefaultsProviderProps) => {
  const value = useMemo(() => ({ defaults, onChange }), [defaults, onChange]);
  return (
    <DataFormattingDefaultsContext.Provider value={value}>
      {children}
    </DataFormattingDefaultsContext.Provider>
  );
};

/** The default formatting by data type, empty without a provider. */
export const useDataFormattingDefaults = () =>
  useContext(DataFormattingDefaultsContext);
