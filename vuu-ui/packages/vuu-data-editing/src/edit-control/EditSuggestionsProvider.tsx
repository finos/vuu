import type { DataSource } from "@vuu-ui/vuu-data-types";
import { DataSourceProvider } from "@vuu-ui/vuu-utils";
import { type ReactNode, useEffect, useState } from "react";
import { useEditSession } from "../DataEditingProvider";

/**
 * The unfiltered viewport of an active edit session that holds every row of
 * its source table, the copy source. Typeahead suggestions taken from it
 * include values outside the table's filter.
 */
export const useEditSuggestionsSource = () => {
  const editSession = useEditSession();
  const [copySource, setCopySource] = useState<DataSource | undefined>(
    editSession?.copySource,
  );

  useEffect(() => {
    if (!editSession) {
      return;
    }
    const handleLifecycle = () => setCopySource(editSession.copySource);
    handleLifecycle();
    editSession.on("lifecycle", handleLifecycle);
    return () => {
      editSession.removeListener("lifecycle", handleLifecycle);
    };
  }, [editSession]);

  return copySource;
};

/**
 * While an edit session that holds every row of its source table is active,
 * typeahead suggestions inside come from its unfiltered viewport, so a value
 * outside the table's filter can be chosen.
 */
export const EditSuggestionsProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const copySource = useEditSuggestionsSource();
  return copySource ? (
    <DataSourceProvider dataSource={copySource}>{children}</DataSourceProvider>
  ) : (
    children
  );
};
