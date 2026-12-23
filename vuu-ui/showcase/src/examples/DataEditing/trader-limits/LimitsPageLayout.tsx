import { Text } from "@salt-ds/core";
import {
  ContextPanel,
  type ContextPanelProps,
  ContextPanelProvider,
  type ShowContextPanel,
} from "@vuu-ui/core";
import { VuuShellLocation } from "@vuu-ui/vuu-utils";
import {
  isValidElement,
  type ReactNode,
  useCallback,
  useState,
} from "react";

import "./TraderLimits.css";

export interface LimitsPageLayoutProps {
  children: ReactNode;
  /** Shown at the end of the page header, after the Limits heading. */
  headerEnd?: ReactNode;
}

/**
 * The page around the limits table: a header, and a context panel beside the
 * table, where the column picker opens.
 */
export const LimitsPageLayout = ({
  children,
  headerEnd,
}: LimitsPageLayoutProps) => {
  const [contextPanelProps, setContextPanelProps] = useState<
    ContextPanelProps | undefined
  >(undefined);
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
      <div className="TraderLimits">
        <div className="TraderLimits-main">
          <div className="TraderLimits-header">
            <Text styleAs="h2">Limits</Text>
            {headerEnd}
          </div>
          {children}
        </div>
        <ContextPanel
          {...contextPanelProps}
          id={VuuShellLocation.ContextPanel}
        />
      </div>
    </ContextPanelProvider>
  );
};
