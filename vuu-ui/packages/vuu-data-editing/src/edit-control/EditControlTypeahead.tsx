import {
  VuuTypeaheadInput,
  type VuuTypeaheadInputProps,
} from "@vuu-ui/vuu-ui-controls";
import { useTypeaheadSuggestions } from "@vuu-ui/vuu-utils";

export type EditControlTypeaheadProps = Omit<
  VuuTypeaheadInputProps,
  "getSuggestions"
>;

/**
 * A typeahead whose suggestions come from the Vuu server, through the data
 * source of the enclosing DataSourceProvider.
 */
export const EditControlTypeahead = (props: EditControlTypeaheadProps) => {
  const getSuggestions = useTypeaheadSuggestions();
  return <VuuTypeaheadInput {...props} getSuggestions={getSuggestions} />;
};
