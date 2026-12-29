import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { type Levers, leversToCss, parseLevers } from "./levers";

const LEVERS_KEY = "vuu-explorer:linen-levers";

interface LinenLeversContextProps {
  levers: Levers;
  onChange: (levers: Levers) => void;
}

const LinenLeversContext = createContext<LinenLeversContextProps | undefined>(
  undefined,
);

/** The levers and how to change them, while Linen is the theme. */
export const useLinenLevers = () => useContext(LinenLeversContext);

/** The levers chosen, kept in the browser. */
export const useStoredLevers = (): LinenLeversContextProps => {
  const [levers, setLevers] = useState(() =>
    parseLevers(localStorage.getItem(LEVERS_KEY)),
  );
  const onChange = useCallback((updated: Levers) => {
    localStorage.setItem(LEVERS_KEY, JSON.stringify(updated));
    setLevers(updated);
  }, []);
  return useMemo(() => ({ levers, onChange }), [levers, onChange]);
};

/** Applies the levers to the Linen theme and lets the user menu offer them. */
export const LinenLevers = ({
  children,
  value,
}: {
  children: ReactNode;
  /** Undefined when another theme is chosen. */
  value?: LinenLeversContextProps;
}) => {
  const levers = value?.levers;
  const css = useMemo(() => levers && leversToCss(levers), [levers]);
  return (
    <LinenLeversContext.Provider value={value}>
      {css ? <style>{css}</style> : null}
      {children}
    </LinenLeversContext.Provider>
  );
};
