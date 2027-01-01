import type { DataSource } from "@vuu-ui/vuu-data-types";
import { useEffect, useState } from "react";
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
