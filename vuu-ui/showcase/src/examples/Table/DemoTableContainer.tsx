import { FlexLayout, StackLayout } from "@salt-ds/core";
import { ContextPanel, type ContextPanelProps } from "@vuu-ui/vuu-shell";
import {
  ColumnSettingsPanel,
  TableSettingsPanel,
} from "@vuu-ui/vuu-table-extras";
import {
  ContextPanelProvider,
  type ShowContextPanel,
} from "@vuu-ui/vuu-ui-controls";
import {
  type LayoutJSON,
  registerComponent,
  VuuShellLocation,
} from "@vuu-ui/vuu-utils";
import { type ReactNode, useCallback, useState } from "react";

// Inline, as the component gallery used by the Playwright tests does not
// apply the css files of examples.
const css = `
  .DemoTableContainer-main {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    position: relative;
  }
  .DemoTableContainer-main > *:not(.vuuTableFooter) {
    flex: 1 1 auto;
  }
`;

if (
  typeof ColumnSettingsPanel !== "function" ||
  typeof TableSettingsPanel !== "function"
) {
  console.warn("unable to load all required components");
} else {
  registerComponent("ColumnSettings", ColumnSettingsPanel, "view");
}

export const DemoTableContainer = ({
  children,
  height = "100vh",
}: {
  children: ReactNode;
  height?: string | number;
}) => {
  const [contextPanelProps, setContextPanelProps] =
    useState<ContextPanelProps>();

  const showContextPanel = useCallback<ShowContextPanel>(
    (component, title, props) => {
      const content =
        typeof component === "string"
          ? ({ type: component, props } as LayoutJSON)
          : component;
      setContextPanelProps({ content, expanded: true, title });
    },
    [],
  );

  const hideContextPanel = useCallback(() => {
    setContextPanelProps(undefined);
  }, []);

  return (
    <ContextPanelProvider
      hideContextPanel={hideContextPanel}
      showContextPanel={showContextPanel}
    >
      <style>{css}</style>
      <FlexLayout gap={0} style={{ height, width: "100vw" }}>
        <StackLayout className="DemoTableContainer-main" gap={0}>
          {children}
        </StackLayout>
        <ContextPanel
          {...contextPanelProps}
          id={VuuShellLocation.ContextPanel}
          overlay
        />
      </FlexLayout>
    </ContextPanelProvider>
  );
};
