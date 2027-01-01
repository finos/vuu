import {
  VuuTypeaheadInput,
  type VuuTypeaheadInputProps,
} from "@vuu-ui/vuu-ui-controls";
import { useTypeaheadSuggestions } from "@vuu-ui/vuu-utils";
import { useEditSuggestionsSource } from "./useEditSuggestionsSource";

export interface EditControlTypeaheadProps
  extends Omit<VuuTypeaheadInputProps, "getSuggestions"> {
  /**
   * With "edit", while an edit session that holds every row of its source
   * table is active, suggestions come from its unfiltered viewport, so a
   * value outside the table's filter can be chosen. With "filter", they
   * stay those of the filtered table. Defaults to "filter".
   */
  purpose?: "edit" | "filter";
}

/**
 * A typeahead whose suggestions come from the Vuu server, through the data
 * source of the enclosing DataSourceProvider or, for an edit, the edit
 * session's unfiltered viewport.
 */
export const EditControlTypeahead = ({
  purpose = "filter",
  ...props
}: EditControlTypeaheadProps) => {
  const editSource = useEditSuggestionsSource();
  const getSuggestions = useTypeaheadSuggestions(
    purpose === "edit" ? editSource : undefined,
  );
  return <VuuTypeaheadInput {...props} getSuggestions={getSuggestions} />;
};
