import { Text } from "@salt-ds/core";
import {
  ContextPanel,
  type ContextPanelProps,
  ContextPanelProvider,
  type ShowContextPanel,
} from "@vuu-ui/core";
import { VuuShellLocation } from "@vuu-ui/vuu-utils";
import {
  createContext,
  isValidElement,
  type ReactNode,
  useCallback,
  useContext,
  useState,
} from "react";

import "./TraderLimits.css";

export interface LimitsPageLayoutProps {
  children: ReactNode;
  /** Shown at the end of the page header, after the Limits heading. */
  headerEnd?: ReactNode;
}

const ContextPanelTitleContext = createContext<ReactNode>(undefined);

/** The title of the content the context panel shows, if it is open. */
export const useContextPanelTitle = () => useContext(ContextPanelTitleContext);

/**
 * The page around the limits table: a header, and a context panel beside the
 * table, where the column picker, and on some pages the filters, open.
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
      <ContextPanelTitleContext.Provider value={contextPanelProps?.title}>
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
      </ContextPanelTitleContext.Provider>
    </ContextPanelProvider>
  );
};
