import {
  ContextPanelProvider as CoreContextPanelProvider,
  type ContextPanelProviderProps,
  type ResolveContextPanelComponent,
  type ShowContextPanel,
  useContextPanelAvailable,
} from "@vuu-ui/core";
import {
  isUnconfiguredProperty,
  layoutFromJson,
  useLayoutOperation,
} from "@vuu-ui/vuu-layout";
import type { LayoutJSON } from "@vuu-ui/vuu-utils";
import { useCallback } from "react";

const resolveRegisteredComponent: ResolveContextPanelComponent = (
  type,
  props,
) => layoutFromJson({ type, props } as LayoutJSON, "");

/**
 * The ContextPanelProvider of @vuu-ui/core, for components that may be used
 * in a vuu-layout: without an implementation, own or inherited, content is
 * shown in the context panel of the layout, if it has one.
 */
export const ContextPanelProvider = ({
  showContextPanel,
  ...props
}: Omit<ContextPanelProviderProps, "resolveComponent">) => {
  const isContextPanelAvailable = useContextPanelAvailable();
  const { showComponentInContextPanel } = useLayoutOperation();

  const showInLayout = useCallback<ShowContextPanel>(
    (component, title, componentProps) =>
      showComponentInContextPanel(
        typeof component === "string"
          ? ({ type: component, props: componentProps } as LayoutJSON)
          : component,
        title,
      ),
    [showComponentInContextPanel],
  );

  const hasLayoutPanel =
    !isContextPanelAvailable &&
    !isUnconfiguredProperty(showComponentInContextPanel);
  const implementation =
    showContextPanel ?? (hasLayoutPanel ? showInLayout : undefined);

  return (
    <CoreContextPanelProvider
      {...props}
      resolveComponent={
        implementation || isContextPanelAvailable
          ? undefined
          : resolveRegisteredComponent
      }
      showContextPanel={implementation}
    />
  );
};
