import { useViewContext } from "@vuu-ui/vuu-layout";
import { type FeatureImporter, importFeatureByUrl } from "@vuu-ui/vuu-utils";
import {
  type ComponentPersistentStateV1,
  WorkspacePersistentStateProvider,
  WorkspacePersistentStateStore,
} from "@vuu-ui/workspace";
import { type ComponentType, useMemo } from "react";

const STATE_KEY = "component-state";

interface HostedFeatureProps {
  componentId?: string;
  title?: string;
}

/**
 * Hosts a feature written for a @vuu-ui/workspace panel in a View: the feature
 * state is saved with the View, under the View id.
 */
const withViewState = (Feature: ComponentType<HostedFeatureProps>) => {
  const FeatureWithViewState = (props: object) => {
    const { id, load, save, title } = useViewContext();

    const store = useMemo(() => {
      const state = id && load?.<ComponentPersistentStateV1>(STATE_KEY);
      const store = new WorkspacePersistentStateStore(
        state ? { [id]: state } : {},
      );
      // Subscribed here as a feature may save state in its first effects,
      // which run before the effects of this component.
      store.subscribe(() => id && save?.(store.get(id), STATE_KEY));
      return store;
    }, [id, load, save]);

    return (
      <WorkspacePersistentStateProvider store={store}>
        <Feature {...props} componentId={id} title={title} />
      </WorkspacePersistentStateProvider>
    );
  };
  return FeatureWithViewState;
};

export const importFeatureWithViewState: FeatureImporter = async (url) => {
  const { default: Feature } = await importFeatureByUrl(url);
  return { default: withViewState(Feature) };
};
