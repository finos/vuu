import { FlexLayout, StackLayout } from "@salt-ds/core";
import {
  ContextPanel,
  type ContextPanelProps,
  ContextPanelProvider,
  type ShowContextPanel,
} from "@vuu-ui/core";
import { VuuShellLocation } from "@vuu-ui/vuu-utils";
import { isValidElement, type ReactNode, useCallback, useState } from "react";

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

export const DemoTableContainer = ({
  children,
  height = "100vh",
}: {
  children: ReactNode;
  height?: string | number;
}) => {
  const [contextPanelProps, setContextPanelProps] =
    useState<ContextPanelProps>();

  const showContextPanel = useCallback<ShowContextPanel>((content, title) => {
    if (isValidElement(content)) {
      setContextPanelProps({ content, expanded: true, title });
    }
  }, []);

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
