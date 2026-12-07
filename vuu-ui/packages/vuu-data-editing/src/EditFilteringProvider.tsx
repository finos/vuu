import { createContext, type ReactNode, useContext } from "react";

const EditFilteringContext = createContext(false);

/**
 * Internal: rendered by `FilterProvider`. An edit session started inside
 * copies every row of the source table, not just those that pass its
 * filter, so the filter can be widened or cleared while editing.
 */
export const EditFilteringProvider = ({
  children,
}: {
  children: ReactNode;
}) => (
  <EditFilteringContext.Provider value={true}>
    {children}
  </EditFilteringContext.Provider>
);

/** True inside a `FilterProvider`. */
export const useEditFiltering = () => useContext(EditFilteringContext);
